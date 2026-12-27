const crypto = require('node:crypto');
const { HttpsError } = require('firebase-functions/v2/https');
const { requireAuth, parseSiteId } = require('./sites');
const { isValidSlug } = require('./slug');
const { makeTeams } = require('./teams');
const { contentHash, pickSiteFields } = require('./validate');
const DAY = 86400000;
const hash = value => crypto.createHash('sha256').update(value).digest('hex');
const fail = (code, message) => { throw new HttpsError(code, message); };
const minutes = time => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
const clock = minute => `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;
const today = now => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(now));
function dateValue(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) fail('invalid-argument', 'Data inválida.');
  const stamp = Date.parse(value + 'T12:00:00Z');
  if (!Number.isFinite(stamp) || new Date(stamp).toISOString().slice(0, 10) !== value) fail('invalid-argument', 'Data inválida.');
  return value;
}
function bookingDate(value, now) {
  dateValue(value);
  const distance = (Date.parse(value) - Date.parse(today(now))) / DAY;
  if (distance < 0 || distance > 60) fail('invalid-argument', 'Escolha uma data entre hoje e os próximos 60 dias.');
  return value;
}
const shopHours = /^([01]\d|2[0-3]):[0-5]\d$/;
const hasUpcomingOverride = (dates, blocked, now) => {
  const first = today(now);
  return dates?.some(item => item.date >= first && !blocked?.includes(item.date)) === true;
};
function normalizeAddress(value) {
  if (typeof value !== 'string' || /[\p{Cc}\p{Cf}]/u.test(value) || value.length > 180) fail('invalid-argument', 'Informe um endereço de até 180 caracteres, em uma linha.');
  const address = value.trim().replace(/ {2,}/g, ' ');
  if (address && address.length < 5) fail('invalid-argument', 'Informe o endereço completo ou deixe em branco.');
  return address;
}
function validateDateOverrides(values) {
  if (!Array.isArray(values) || values.length > 30) fail('invalid-argument', 'Cadastre até 30 datas com horário especial.');
  const seen = new Set();
  return values.map(entry => {
    const date = dateValue(entry?.date);
    if (seen.has(date)) fail('invalid-argument', 'Cada data pode ter apenas um horário especial.');
    seen.add(date);
    if (typeof entry.start !== 'string' || typeof entry.end !== 'string' || !shopHours.test(entry.start) || !shopHours.test(entry.end) || entry.end <= entry.start) {
      fail('invalid-argument', 'Nos horários especiais, o fechamento deve vir depois da abertura.');
    }
    return { date, start: entry.start, end: entry.end };
  }).sort((a, b) => a.date.localeCompare(b.date));
}
const customer = require('./customer-booking');
function validateSettings(input) {
  if (input?.onlineCancellation !== undefined && typeof input.onlineCancellation !== 'boolean') fail('invalid-argument','Política inválida.');
  if (input?.cancellationHours !== undefined && !customer.HOURS.includes(input.cancellationHours)) fail('invalid-argument','Prazo inválido.');
  if (input?.slotInterval !== undefined && ![15, 30, 60].includes(input.slotInterval)) fail('invalid-argument', 'Escolha intervalos de 15 minutos, 30 minutos ou 1 hora.');
  if (input?.contactPhone !== undefined && (typeof input.contactPhone !== 'string' || !/^[+\d ()-]{0,24}$/.test(input.contactPhone))) fail('invalid-argument', 'Informe um telefone público válido.');
  let contactPhone = (input?.contactPhone || '').replace(/\D/g, '');
  if (contactPhone.length === 10 || contactPhone.length === 11) contactPhone = '55' + contactPhone;
  if (contactPhone && !/^55\d{10,11}$/.test(contactPhone)) fail('invalid-argument', 'Informe o telefone do estabelecimento com DDD.');
  if (input?.whatsappEnabled !== undefined && typeof input.whatsappEnabled !== 'boolean') fail('invalid-argument', 'Escolha se deseja mostrar o WhatsApp.');
  if (input?.whatsappEnabled === true && !contactPhone) fail('invalid-argument', 'Cadastre um telefone público com DDD para mostrar o WhatsApp.');
  if (!input || typeof input.enabled !== 'boolean' || !Array.isArray(input.days) || input.days.length > 7 || input.days.some(d => !Number.isInteger(d) || d < 0 || d > 6)) fail('invalid-argument', 'Informe os dias de atendimento.');
  if (!Array.isArray(input.services) || input.services.length < 1 || input.services.length > 12) fail('invalid-argument', 'Cadastre de 1 a 12 serviços.');
  const services = input.services.map((s, i) => {
    if (typeof s.name !== 'string' || s.name.trim().length < 2 || s.name.trim().length > 60 || /[\p{Cc}\p{Cf}]/u.test(s.name)) fail('invalid-argument', 'Nome de serviço inválido.');
    if (!Number.isInteger(s.duration) || s.duration < 15 || s.duration > 240 || s.duration % 15) fail('invalid-argument', 'Duração deve ser múltipla de 15 minutos, até 240 minutos.');
    if (!Number.isInteger(s.priceCents) || s.priceCents < 0 || s.priceCents > 1000000) fail('invalid-argument', 'Preço de serviço inválido.');
    return { id: `service${i + 1}`, name: s.name.trim(), duration: s.duration, priceCents: s.priceCents };
  });
  const days = [...new Set(input.days)];
  const dateOverrides = input.dateOverrides === undefined ? undefined : validateDateOverrides(input.dateOverrides);
  const publicAddress = input.publicAddress === undefined ? undefined : normalizeAddress(input.publicAddress);
  if (input.enabled && !days.length && dateOverrides !== undefined && !dateOverrides.length) fail('invalid-argument', 'Selecione um dia de atendimento ou adicione uma data especial.');
  const blockedDates = input.blockedDates || [];
  if (!Array.isArray(blockedDates) || blockedDates.length > 90) fail('invalid-argument', 'Máximo de 90 datas bloqueadas.');
  blockedDates.forEach(dateValue);
  return { ...(input.onlineCancellation !== undefined && {onlineCancellation:input.onlineCancellation}),
    ...(input.cancellationHours !== undefined && {cancellationHours:input.cancellationHours}), ...(input.slotInterval !== undefined ? { slotInterval: input.slotInterval } : {}), enabled: input.enabled, contactPhone, ...(input.whatsappEnabled !== undefined ? { whatsappEnabled: input.whatsappEnabled } : {}), days, services, blockedDates: [...new Set(blockedDates)],
    ...(dateOverrides !== undefined ? { dateOverrides } : {}), ...(publicAddress !== undefined ? { publicAddress } : {}), timeZone: 'America/Sao_Paulo' };
}
function slotsFor(site, settings, date, serviceId, occupied, now, professionalId = '') {
  if ((professionalId || settings.professionals?.length) && !(settings.professionals || []).some(p => p.id === professionalId && p.active)) fail('invalid-argument', 'Selecione um profissional disponível.');
  const service = settings.services?.find(s => s.id === serviceId);
  if (!service) fail('invalid-argument', 'Selecione um serviço disponível.');
  if (!settings.enabled || settings.blockedDates?.includes(date)) return [];
  const special = settings.dateOverrides?.find(entry => entry.date === date);
  if (!special && !settings.days.includes(new Date(date + 'T12:00:00Z').getUTCDay())) return [];
  const opens = special?.start ?? site.start;
  const closes = special?.end ?? site.end;
  const slots = [];
  const interval = [15, 30, 60].includes(settings.slotInterval) ? settings.slotInterval : 15;
  for (let start = minutes(opens); start + service.duration <= minutes(closes); start += interval) {
    const time = clock(start);
    if (Date.parse(`${date}T${time}:00-03:00`) < now + 60 * 60000) continue;
    let free = true;
    // Stored cells cover 15 minutes, including existing bookings on the old grid.
    for (const [key, value] of Object.entries(occupied)) {
      if (!value) continue;
      const parts = key.split(':');
      if (parts.length > 1 && parts[0] !== professionalId) continue;
      const cellStart = Number(parts[parts.length - 1]);
      if (Number.isFinite(cellStart) && start < cellStart + 15 && start + service.duration > cellStart) free = false;
    }
    if (free) slots.push(time);
  }
  return slots;
}
function publicSiteIsCurrent(data, now) {
  return !!data && (!Object.hasOwn(data, "testExpiresAtMs") ||
    (Number.isSafeInteger(data.testExpiresAtMs) && data.testExpiresAtMs > now));
}


// O editor e a agenda usam os mesmos campos. Só os horários atravessam a fronteira do rascunho.
async function syncHours(tx, db, siteId, site, hours) {
  const { start, end, previous } = hours || {};
  if (typeof start !== 'string' || typeof end !== 'string' || !shopHours.test(start) || !shopHours.test(end) || start >= end) {
    fail('invalid-argument', 'O fechamento deve ser depois da abertura.');
  }
  if (previous?.start !== site.start || previous?.end !== site.end) {
    fail('aborted', 'O horário foi alterado em outra tela. Recarregue a agenda antes de salvar.');
  }
  const patch = { start, end };
  patch.contentHash = contentHash({ ...pickSiteFields(site), start, end });
  if (site.published) {
    const slug = site.testPublication?.slug || site.publishedSlug || site.slug;
    if (!isValidSlug(slug)) fail('failed-precondition', 'Confira o endereço publicado.');
    const ref = db.collection('publicSites').doc(slug);
    const live = (await tx.get(ref)).data();
    if (live?.siteId !== siteId) fail('failed-precondition', 'Não foi possível confirmar o site publicado.');
    patch.publishedHash = contentHash({ ...pickSiteFields(live), start, end });
    tx.update(ref, { start, end });
  }
  tx.update(db.collection('sites').doc(siteId), patch);
}

function makeBookings({ db, getUserByEmail, now = () => Date.now() }) {
  const teams = makeTeams({ db, getUserByEmail, now });
  const settingsRef = id => db.collection('bookingSettings').doc(id);
  const dayRef = (id, date) => db.collection('bookingDays').doc(`${id}_${date}`);
  async function published(slug, tx) {
    if (typeof slug !== 'string' || !isValidSlug(slug)) fail('not-found', 'Site indisponível.');
    const ref = db.collection('publicSites').doc(slug);
    const snap = tx ? await tx.get(ref) : await ref.get();
    if (!snap.exists || !snap.data().siteId || !publicSiteIsCurrent(snap.data(), now())) fail('not-found', 'Site indisponível.');
    return snap.data();
  }
  async function availability(request) {
    const body = request.data || {};
    const site = await published(body.slug);
    const setting = await settingsRef(site.siteId).get();
    if (!publicSiteIsCurrent(site, now())) fail("not-found", "Site indisponível.");
    const config = setting.data() || {};
    const publicContact = { contactPhone: config.contactPhone || '' };
    if (typeof config.publicAddress === 'string' && config.publicAddress) publicContact.publicAddress = config.publicAddress;
    if (config.whatsappEnabled === true && typeof publicContact.contactPhone === 'string' && /^55\d{10,11}$/.test(publicContact.contactPhone)) publicContact.whatsappEnabled = true;
    if (!config.enabled) return { enabled: false, services: [], ...publicContact };
    const result = { professionals: (config.professionals || []).filter(p => p.active).map(p => ({ id: p.id, name: p.name })), team: !!config.professionals?.length, enabled: true, ...customer.policy(config), ...publicContact, services: config.services, timeZone: config.timeZone, today: today(now()), lastDate: today(now() + 60 * DAY) };
    if (body.date && body.serviceId) {
      const date = bookingDate(body.date, now());
      const day = await dayRef(site.siteId, date).get();
      result.slots = slotsFor(site, config, date, body.serviceId, day.data()?.occupied || {}, now(), body.professionalId);
    }
    if (!publicSiteIsCurrent(site, now())) fail("not-found", "Site indisponível.");
    return result;
  }
  async function create(request) {
    const b = request.data || {};
    const date = bookingDate(b.date, now());
    if (typeof b.requestKey !== 'string' || !/^[a-f0-9-]{32,64}$/i.test(b.requestKey)) fail('invalid-argument', 'Reabra o formulário para reservar.');
    if (typeof b.name !== 'string' || b.name.trim().length < 2 || b.name.length > 80 || /[\p{Cc}\p{Cf}]/u.test(b.name)) fail('invalid-argument', 'Informe seu nome.');
    const phone = typeof b.phone === 'string' ? b.phone.replace(/\D/g, '') : '';
    if (!/^\d{10,13}$/.test(phone)) fail('invalid-argument', 'Informe seu telefone com DDD.');
    if (b.consent !== true) fail('invalid-argument', 'Confirme o uso dos dados para este agendamento.');
    const ip = request.rawRequest?.ip;
    if (!ip) fail('failed-precondition', 'Não foi possível validar a origem da reserva.');
    if (b.professionalId !== undefined && (typeof b.professionalId !== 'string' || b.professionalId.length > 40)) fail('invalid-argument', 'Profissional inválido.');
    const fingerprint = hash(JSON.stringify([date, b.time, b.serviceId, b.name.trim(), phone, ...(b.professionalId ? [b.professionalId] : [])]));
    return db.runTransaction(async tx => {
      const site = await published(b.slug, tx);
      const siteSnap = await tx.get(db.collection('sites').doc(site.siteId));
      if (!siteSnap.exists || !siteSnap.data().published) fail('not-found', 'Site indisponível.');
      const ownerUid = siteSnap.data().ownerUid;
      const bookingId = hash(`${site.siteId}:${b.requestKey}`);
      const ref = db.collection('bookings').doc(bookingId);
      const managementHash = b.managementHash === undefined ? null : customer.binding(bookingId,b.managementHash);
      const existing = await tx.get(ref);
      if (!publicSiteIsCurrent(site, now())) fail("not-found", "Site indisponível.");
      if (existing.exists) {
        if (existing.data().managementHash && existing.data().managementHash !== managementHash) fail('already-exists','Solicitação já registrada.');
        if (existing.data().fingerprint !== fingerprint) fail('already-exists', 'Esta solicitação já foi usada para outra reserva.');
        return { bookingId, code: bookingId.slice(0, 10).toUpperCase(), status: existing.data().status, date, time: b.time };
      }
      const setting = await tx.get(settingsRef(site.siteId));
      if (!setting.exists || !setting.data().enabled) fail('failed-precondition', 'A agenda não está aberta.');
      const config = setting.data();
      const policy = customer.policy(config);
      if (managementHash && (policy.onlineCancellation !== b.onlineCancellation || policy.cancellationHours !== b.cancellationHours))
        fail('failed-precondition','A política de cancelamento mudou. Recarregue a página antes de reservar.');
      const day = await tx.get(dayRef(site.siteId, date));
      if ((day.data()?.bookingIds || []).length >= 300) fail('resource-exhausted', 'Este dia atingiu o limite de reservas. Fale com o estabelecimento.');
      const occupied = { ...(day.data()?.occupied || {}) };
      if (!slotsFor(site, config, date, b.serviceId, occupied, now(), b.professionalId).includes(b.time)) fail('already-exists', 'Esse horário não está mais disponível. Escolha outro.');
      const rateRefs = [db.collection('bookingLimits').doc(hash(`ip:${ip}:${Math.floor(now() / 3600000)}`)), db.collection('bookingLimits').doc(hash(`phone:${site.siteId}:${phone}:${today(now())}`))];
      const rates = await Promise.all(rateRefs.map(r => tx.get(r)));
      if (!publicSiteIsCurrent(site, now())) fail("not-found", "Site indisponível.");
      if ((rates[0].data()?.count || 0) >= 10 || (rates[1].data()?.count || 0) >= 3) fail('resource-exhausted', 'Limite de reservas atingido. Fale diretamente com o estabelecimento.');
      const service = config.services.find(s => s.id === b.serviceId);
      const cells = [];
      for (let m = minutes(b.time); m < minutes(b.time) + service.duration; m += 15) { const cell = b.professionalId ? `${b.professionalId}:${m}` : String(m); occupied[cell] = bookingId; cells.push(cell); }
      tx.set(ref, { ...(managementHash && {managementHash,...policy}), siteId: site.siteId, ownerUid, slug: b.slug, date, time: b.time, service: service.name, duration: service.duration, priceCents: service.priceCents, professionalId: b.professionalId || '', professionalName: config.professionals?.find(p => p.id === b.professionalId)?.name || '', name: b.name.trim(), phone, status: 'confirmed', cells, fingerprint, createdAtMs: now(), consentAtMs: now() });
      tx.set(dayRef(site.siteId, date), { siteId: site.siteId, ownerUid, date, occupied, bookingIds: [...new Set([...(day.data()?.bookingIds || []), bookingId])] });
      rates.forEach((s, i) => tx.set(rateRefs[i], { count: (s.data()?.count || 0) + 1, expiresAt: new Date(now() + 2 * DAY) }));
      return { bookingId, code: bookingId.slice(0, 10).toUpperCase(), status: 'confirmed', date, time: b.time };
    });
  }
  async function manage(request) {
    const auth = requireAuth(request);
    const { uid } = auth;
    const b = request.data || {};
    if (b.action === 'myTeams') return teams.myTeams(auth);
    const siteId = parseSiteId(b.siteId);
    const access = await teams.access(siteId, auth);
    const { site } = access;
    if (b.action === 'checkAccess') return { professionalId: access.professionalId || null };
    if (!['list', 'cancel'].includes(b.action) && !access.owner) fail('permission-denied', 'Somente o dono pode configurar a agenda.');
    if (['addProfessional', 'updateProfessional', 'grantMember', 'revokeMember'].includes(b.action)) return teams.manage(siteId, auth, b);
    if (b.action === 'setupStatus') {
      // Only the owner reaches this point. No customer data or reservation reads.
      const cfg = (await settingsRef(siteId).get()).data() || {};
      return { services: Boolean(cfg.services?.length), days: Boolean(cfg.days?.length) || hasUpcomingOverride(cfg.dateOverrides, cfg.blockedDates, now()),
        contact: Boolean(cfg.contactPhone), enabled: cfg.enabled === true };
    }
    if (b.action === 'saveSettings') {
      const config = validateSettings(b.settings);
      if (config.enabled && !config.contactPhone) fail('invalid-argument', 'Cadastre um telefone público para os clientes poderem remarcar ou cancelar.');
      await db.runTransaction(async tx => {
        const a = await teams.access(siteId, auth, tx);
        if (!a.owner) fail('permission-denied', 'Somente o dono pode configurar a agenda.');
        const previous = await tx.get(settingsRef(siteId));
        const old = previous.data() || {};
        const dateOverrides = config.dateOverrides ?? old.dateOverrides ?? [];
        if (config.enabled && !config.days.length && !hasUpcomingOverride(dateOverrides, config.blockedDates, now())) {
          fail('invalid-argument', 'Selecione um dia de atendimento ou uma data especial futura sem bloqueio.');
        }
        const publicAddress = config.publicAddress ?? old.publicAddress ?? '';
        // Older clients omit the preference. Never preserve it without a public phone.
        const whatsappEnabled = Boolean(config.contactPhone) && (config.whatsappEnabled ?? (old.whatsappEnabled === true));
        if (b.hours !== undefined) await syncHours(tx, db, siteId, a.site, b.hours);
        tx.set(settingsRef(siteId), { ...config, ...customer.policy({...old,...config}), publicAddress, dateOverrides, whatsappEnabled, slotInterval: config.slotInterval ?? old.slotInterval ?? 15, professionals: old.professionals || [], ownerUid: uid, updatedAtMs: now() });
      });
      return { saved: true, hoursSaved: b.hours !== undefined };
    }
    if (b.action === 'cancel') {
      if (typeof b.bookingId !== 'string' || !/^[a-f0-9]{64}$/.test(b.bookingId)) fail('invalid-argument', 'Reserva inválida.');
      return db.runTransaction(async tx => {
        const permission = await teams.access(siteId, auth, tx);
        const ref = db.collection('bookings').doc(b.bookingId);
        const booking = await tx.get(ref);
        if (!booking.exists || booking.data().siteId !== siteId || booking.data().ownerUid !== permission.site.ownerUid || (!permission.owner && booking.data().professionalId !== permission.professionalId)) fail('not-found', 'Reserva não encontrada.');
        const value = booking.data();
        await customer.release(tx,ref,dayRef(siteId,value.date),value,b.bookingId,now(),permission.owner?'owner':'staff');
        return { cancelled: true };
      });
    }
    if (b.action !== 'list') fail('invalid-argument', 'Ação inválida.');
    const date = dateValue(b.date || today(now()));
    const [config, day] = await Promise.all([settingsRef(siteId).get(), dayRef(siteId, date).get()]);
    const ids = day.data()?.bookingIds || [];
    const bookings = await Promise.all(ids.map(id => db.collection('bookings').doc(id).get()));
    const members = access.owner ? (await db.collection('teamMembers').where('siteId', '==', siteId).get()).docs.map(s => ({ professionalId: s.data().professionalId, email: s.data().email })) : [];
    // Recheck after reads so a concurrent revocation is not silently ignored.
    const finalAccess = await teams.access(siteId, auth);
    const storedSettings = config.exists ? config.data() : { enabled: false, days: [1, 2, 3, 4, 5, 6], blockedDates: [], services: [{ id: 'service1', name: 'Atendimento', duration: 30, priceCents: 0 }] };
    const settings = {};
    for (const key of ['enabled', 'slotInterval', 'contactPhone', 'days', 'blockedDates', 'services', 'professionals', 'timeZone']) {
      if (storedSettings[key] !== undefined) settings[key] = storedSettings[key];
    }
    if (finalAccess.owner) {
      Object.assign(settings,customer.policy(storedSettings));
      settings.whatsappEnabled = storedSettings.whatsappEnabled === true && typeof storedSettings.contactPhone === 'string' && /^55\d{10,11}$/.test(storedSettings.contactPhone);
      settings.publicAddress = storedSettings.publicAddress || '';
      settings.dateOverrides = storedSettings.dateOverrides || [];
    }
    return { role: finalAccess.owner ? 'owner' : 'staff',
      ...(!finalAccess.owner && { professionalId: finalAccess.professionalId, professionalName: finalAccess.professionalName }), members, siteName: site.name, start: site.start, end: site.end, timeZone: 'America/Sao_Paulo', settings, bookings: bookings.filter(s => s.exists && s.data().ownerUid === site.ownerUid && s.data().siteId === siteId && (finalAccess.owner || s.data().professionalId === finalAccess.professionalId)).map(s => { const v = s.data(); return { id: s.id, name: v.name, phone: v.phone, date: v.date, time: v.time, professionalId: v.professionalId || '', professionalName: v.professionalName || '', service: v.service, duration: v.duration, priceCents: v.priceCents, status: v.status, ...(v.cancelledBy && {cancelledBy:v.cancelledBy,cancelledAtMs:v.cancelledAtMs}) }; }).sort((a, b) => (a.time || '99:99').localeCompare(b.time || '99:99')) };
  }
  return { availability, create, manage, customer: customer.customerAccess({db,now,dayRef,settingsRef,publicSiteIsCurrent}) };
}
module.exports = { makeBookings, validateSettings, slotsFor, bookingDate, today };
