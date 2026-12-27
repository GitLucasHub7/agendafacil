const crypto = require('node:crypto');
const { HttpsError } = require('firebase-functions/v2/https');
const { isValidSlug } = require('./slug');
const isColor = v => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
const HOURS = [1, 2, 6, 12, 24, 48];
const sha = value => crypto.createHash('sha256').update(value).digest('hex');
const valid = s => typeof s === 'string' && /^[a-f0-9]{64}$/.test(s);
const deny = () => { throw new HttpsError('not-found', 'Link inválido ou expirado.'); };

function policy(settings) {
  return { onlineCancellation: settings.onlineCancellation === true,
    cancellationHours: HOURS.includes(settings.cancellationHours) ? settings.cancellationHours : 24 };
}

// The browser keeps the random secret. Creation receives only its SHA-256 digest.
function binding(id, digest) {
  if (!valid(digest)) throw new HttpsError('invalid-argument', 'Link de gestão inválido.');
  return sha(id + ':' + digest);
}
async function release(tx, ref, dayRef, value, id, at, by) {
  if (value.status === 'cancelled') return;
  if (value.status !== 'confirmed') throw new HttpsError('failed-precondition', 'Reserva indisponível.');
  const day = await tx.get(dayRef);
  const occupied = { ...(day.data()?.occupied || {}) };
  for (const cell of value.cells || []) if (occupied[cell] === id) delete occupied[cell];
  tx.update(ref, { status:'cancelled', cancelledAtMs:at, cancelledBy:by });
  if (day.exists) tx.update(dayRef, { occupied });
}

function customerAccess({db, now, dayRef, settingsRef, publicSiteIsCurrent}) {
  return async request => {
    const { action, bookingId:id, slug, token } = request.data || {};
    const ip = request.rawRequest?.ip;
    if (!ip || !valid(id) || !valid(token) || typeof slug !== 'string' || slug.length > 100 ||
        !['view','cancel'].includes(action)) deny();
    // Separate commit so rejected links also count. Reuse the booking limit collection.
    const bucket = Math.floor(now()/3600000);
    const limit = db.collection('bookingLimits').doc(sha('manage:'+ip+':'+bucket));
    await db.runTransaction(async tx => {
      const count = (await tx.get(limit)).data()?.count || 0;
      if (count >= 60) throw new HttpsError('resource-exhausted','Muitas tentativas. Tente novamente mais tarde.');
      tx.set(limit,{count:count+1,expiresAt:new Date((bucket+2)*3600000)});
    });
    return db.runTransaction(async tx => {
      const ref = db.collection('bookings').doc(id);
      const v = (await tx.get(ref)).data();
      if (!v || !valid(v.managementHash) || v.slug !== slug ||
          !crypto.timingSafeEqual(Buffer.from(v.managementHash,'hex'),Buffer.from(binding(id,sha(token)),'hex'))) deny();
      const site = (await tx.get(db.collection('sites').doc(v.siteId))).data();
      const cfg = (await tx.get(settingsRef(v.siteId))).data();
      if (!site || site.ownerUid !== v.ownerUid || !cfg || cfg.ownerUid !== v.ownerUid) deny();
      const at = now();
      const start = Date.parse(v.date+'T'+v.time+':00-03:00');
      if (!Number.isFinite(start) || at > start+2*86400000) deny();
      const result = { date:v.date, time:v.time, service:v.service, professional:v.professionalName || '',
        business:site.name, status:v.status, canCancel:false };
      // Use só a paleta publicada, nunca o rascunho ou outro negócio que reutilizou o endereço.
      if (isValidSlug(slug)) {
        const pub = (await tx.get(db.collection('publicSites').doc(slug))).data();
        if (publicSiteIsCurrent(pub, at) && pub.siteId === v.siteId && isColor(pub.primary) && isColor(pub.background)) {
          result.theme = { primary: pub.primary, background: pub.background };
        }
      }
      if (v.status === 'cancelled') return result;
      if (v.status !== 'confirmed') deny();
      const deadline = start - (v.cancellationHours || 24)*3600000;
      if (!v.onlineCancellation || !policy(cfg).onlineCancellation || at > deadline) {
        result.reason = !v.onlineCancellation || !cfg.onlineCancellation ? 'disabled' : 'late';
        if (cfg.whatsappEnabled === true && /^55\d{10,11}$/.test(cfg.contactPhone)) result.whatsapp = cfg.contactPhone;
        return result;
      }
      if (action === 'cancel') {
        await release(tx,ref,dayRef(v.siteId,v.date),v,id,at,'customer');
        return {...result,status:'cancelled'};
      }
      return {...result,canCancel:true,deadline};
    });
  };
}
module.exports = { HOURS, policy, binding, release, customerAccess };
