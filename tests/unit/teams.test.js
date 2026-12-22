const test = require('node:test');
const assert = require('node:assert/strict');
const { makeBookings, validateSettings } = require('../../functions/lib/bookings');
const { createFakeDb } = require('../helpers/fakeFirestore');
const { memberId } = require('../../functions/lib/teams');
const siteId = 'site1234567890';
const now = () => Date.parse('2026-11-19T08:00:00-03:00');
function setup() {
  const db = createFakeDb();
  db.seed('sites/' + siteId, { ownerUid: 'alice', name: 'Negócio', published: true, start: '09:00', end: '12:00' });
  db.seed('publicSites/negocio', { siteId, start: '09:00', end: '12:00' });
  db.seed('bookingSettings/' + siteId, { ...validateSettings({ enabled: true, contactPhone: '11999999999', days: [4, 5], services: [{ name: 'Corte', duration: 30, priceCents: 4000 }] }), ownerUid: 'alice' });
  let lookups = 0;
  const api = makeBookings({ db, now, getUserByEmail: async email => { lookups++; return { uid: email.split('@')[0], email, emailVerified: !email.startsWith('unverified'), disabled: email.startsWith('disabled') }; } });
  const manage = (uid, action, data = {}, verified = true) => api.manage({ auth: { uid, token: { email_verified: verified } }, data: { siteId, action, date: '2026-11-19', ...data } });
  const create = (professionalId, key = 'a', extra = {}) => api.create({ rawRequest: { ip: '192.0.2.1' }, data: { slug: 'negocio', date: '2026-11-19', time: '09:00', serviceId: 'service1', name: 'Cliente', phone: '11988888888', consent: true, requestKey: key.repeat(32), ...(professionalId === undefined ? {} : { professionalId }), ...extra } });
  const add = async name => { await manage('alice', 'addProfessional', { name }); return db._store.get('bookingSettings/' + siteId).professionals.at(-1).id; };
  return { db, ...api, manage, create, add, lookups: () => lookups };
}
test('profissionais distintos atendem em paralelo; o mesmo profissional não recebe sobreposição', async () => {
  const w = setup(); const a = await w.add('Ana'); const b = await w.add('Bruna');
  const results = await Promise.allSettled([w.create(a), w.create(a, 'b'), w.create(b, 'c')]);
  assert.equal(results.filter(r => r.status === 'fulfilled').length, 2);
  assert.equal(results.find(r => r.status === 'rejected').reason.code, 'already-exists');
  const available = await w.availability({ data: { slug: 'negocio', date: '2026-11-19', serviceId: 'service1', professionalId: a } });
  assert.equal(available.slots.includes('09:00'), false);
  assert.equal(available.slots.includes('09:30'), true);
  assert.doesNotMatch(JSON.stringify(available), /ownerUid|email|Cliente|119888/);
});
test('agenda individual rejeita profissional inventado; equipe exige profissional ativo', async () => {
  const w = setup(); await assert.rejects(w.create('inventado'), e => e.code === 'invalid-argument');
  const id = await w.add('Ana');
  await assert.rejects(w.create(), e => e.code === 'invalid-argument');
  await w.manage('alice', 'updateProfessional', { professionalId: id, name: 'Ana', active: false });
  await assert.rejects(w.create(id), e => e.code === 'invalid-argument');
});
test('reservas antigas bloqueiam todos os profissionais, e salvar serviços preserva equipe', async () => {
  const w = setup(); await w.create(); const id = await w.add('Ana');
  await assert.rejects(w.create(id, 'b'), e => e.code === 'already-exists');
  const config = w.db._store.get('bookingSettings/' + siteId);
  await w.manage('alice', 'saveSettings', { settings: { ...config, professionals: [] } });
  assert.equal(w.db._store.get('bookingSettings/' + siteId).professionals[0].id, id);
});
test('acesso individual limita leitura e cancelamento; revogação bloqueia imediatamente', async () => {
  const w = setup(); const a = await w.add('Ana'); const b = await w.add('Bruna');
  const first = await w.create(a); const second = await w.create(b, 'b');
  await w.manage('alice', 'grantMember', { professionalId: a, email: 'ana@example.com' });
  const list = await w.manage('ana', 'list');
  assert.equal(list.role, 'staff'); assert.equal(list.bookings.length, 1); assert.equal(list.bookings[0].id, first.bookingId);
  assert.deepEqual(list.members, []);
  assert.equal(Object.hasOwn(list.settings, 'ownerUid'), false);
  assert.equal(list.settings.enabled, true);
  assert.ok(Array.isArray(list.settings.services));
  assert.equal((await w.manage('ana', 'myTeams')).teams.length, 1);
  await assert.rejects(w.manage('ana', 'cancel', { bookingId: second.bookingId }), e => e.code === 'not-found');
  await assert.rejects(w.manage('ana', 'saveSettings', { settings: {} }), e => e.code === 'permission-denied');
  await assert.rejects(w.manage('ana', 'grantMember', { email: 'other@example.com' }), e => e.code === 'permission-denied');
  assert.equal(w.lookups(), 1);
  await w.manage('ana', 'cancel', { bookingId: first.bookingId });
  await w.manage('alice', 'revokeMember', { professionalId: a });
  await assert.rejects(w.manage('ana', 'list'), e => e.code === 'not-found');
  await assert.rejects(w.manage('ana', 'cancel', { bookingId: first.bookingId }), e => e.code === 'not-found');
  assert.deepEqual((await w.manage('ana', 'myTeams')).teams, []);
});
test('contas não verificadas, desativadas e vínculos de outro dono são recusados', async () => {
  const w = setup(); const id = await w.add('Ana');
  for (const email of ['unverified@example.com', 'disabled@example.com']) await assert.rejects(w.manage('alice', 'grantMember', { professionalId: id, email }), e => e.code === 'failed-precondition');
  await w.manage('alice', 'grantMember', { professionalId: id, email: 'ana@example.com' });
  await assert.rejects(w.manage('ana', 'list', {}, false), e => e.code === 'not-found');
  await w.db.collection('teamMembers').doc(memberId(siteId, 'ana')).update({ ownerUid: 'mallory' });
  await assert.rejects(w.manage('ana', 'list'), e => e.code === 'not-found');
});
test('troca de funcionário revoga vínculo anterior; pausar preserva histórico e bloqueia acesso', async () => {
  const w = setup(); const id = await w.add('Ana'); await w.create(id);
  await w.manage('alice', 'grantMember', { professionalId: id, email: 'ana@example.com' });
  await assert.rejects(w.manage('alice', 'grantMember', { professionalId: id, email: 'nova@example.com' }), { code: 'aborted' });
  assert.equal((await w.manage('ana', 'checkAccess')).professionalId, id);
  await w.manage('alice', 'grantMember', { professionalId: id, email: 'nova@example.com', replaceEmail: 'ana@example.com' });
  await assert.rejects(w.manage('alice', 'revokeMember', { professionalId: id, expectedEmail: 'ana@example.com' }), { code: 'aborted' });
  await assert.rejects(w.manage('ana', 'checkAccess'), { code: 'not-found' });
  await assert.rejects(w.manage('ana', 'list'), e => e.code === 'not-found');
  assert.equal((await w.manage('nova', 'list')).bookings.length, 1);
  await w.manage('alice', 'updateProfessional', { professionalId: id, name: 'Ana', active: false });
  await assert.rejects(w.manage('nova', 'list'), e => e.code === 'not-found');
  assert.equal((await w.manage('alice', 'list')).bookings.length, 1);
});

test('cancelamento concorrente com revogação revalida o vínculo antes de gravar', async () => {
  const w = setup(); const id = await w.add('Ana'); const booking = await w.create(id);
  await w.manage('alice', 'grantMember', { professionalId: id, email: 'ana@example.com' });
  const original = w.db.runTransaction.bind(w.db); let revoked = false;
  w.db.runTransaction = fn => original(async tx => {
    const value = await fn(tx);
    if (!revoked) { revoked = true; await w.db.collection('teamMembers').doc(memberId(siteId, 'ana')).delete(); }
    return value;
  });
  await assert.rejects(w.manage('ana', 'cancel', { bookingId: booking.bookingId }), e => e.code === 'not-found');
  assert.equal(w.db._store.get('bookings/' + booking.bookingId).status, 'confirmed');
});

test('uma conta não é transferida para outro profissional por engano', async () => {
  const w = setup();
  const a = await w.add('Ana');
  const b = await w.add('Bia');
  await w.manage('alice', 'grantMember', { professionalId: a, email: 'ana@example.com' });
  await assert.rejects(w.manage('alice', 'grantMember', { professionalId: b, email: 'ana@example.com' }), { code: 'failed-precondition' });
  assert.deepEqual(await w.manage('ana', 'checkAccess'), { professionalId: a });
  assert.equal((await w.manage('ana', 'myTeams')).teams[0].professionalName, 'Ana');
  await w.manage('alice', 'revokeMember', { professionalId: a, expectedEmail: 'ana@example.com' });
  await assert.rejects(w.manage('ana', 'checkAccess'), { code: 'not-found' });
});
