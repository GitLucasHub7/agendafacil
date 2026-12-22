const test = require('node:test');
const assert = require('node:assert/strict');
const { makeBookings } = require('../../functions/lib/bookings');
const { makeSaveSite } = require('../../functions/lib/sites');
const { contentHash, pickSiteFields } = require('../../functions/lib/validate');
const { createFakeDb, FieldValue } = require('../helpers/fakeFirestore');
const siteId = 'site1234567890';
const auth = { uid: 'alice' };
const previous = { start: '09:00', end: '18:00' };
const hours = { start: '10:10', end: '11:40', previous };
const date = '2026-11-19';
const settings = { days: [4], enabled: true, contactPhone: '11900000000', slotInterval: 30,
  services: [{ name: 'Barba', duration: 45, priceCents: 3200 }], blockedDates: [] };
function fixture() {
  const db = createFakeDb();
  const slug = 'barbearia-demo';
  const site = { ...previous, segment: 'barbershop', name: 'Barbearia Demo' };
  db.seed('sites/' + siteId, { ...site, name: 'Novo nome', ownerUid: auth.uid, published: true, slug, publishedSlug: slug });
  db.seed('publicSites/' + slug, { ...site, siteId });
  const { manage, availability } = makeBookings({ db, now: () => Date.parse(date + 'T07:00:00-03:00') });
  return {
    db, saveSite: makeSaveSite({ db, FieldValue }),
    update: (options = {}) => manage({ auth, data: { siteId, action: 'saveSettings', settings, hours, ...options } }),
    slots: async () => (await availability({ data: { slug, date, serviceId: 'service1' } })).slots,
    draft: () => db._store.get('sites/' + siteId), live: () => db._store.get('publicSites/' + slug),
  };
}
test('horários atualizam editor e disponibilidade sem publicar outras alterações', async () => {
  const w = fixture();
  assert.equal((await w.update()).hoursSaved, true);
  assert.equal(w.draft().start, '10:10');
  assert.equal(w.live().end, '11:40');
  assert.equal(w.live().name, 'Barbearia Demo');
  assert.equal(w.draft().name, 'Novo nome');
  assert.equal(w.draft().publishedHash, contentHash(pickSiteFields(w.live())));
  assert.equal(w.draft().contentHash, contentHash(pickSiteFields(w.draft())));
  assert.deepEqual(await w.slots(), ['10:10', '10:40']);
  const special = { ...settings, dateOverrides: [{ date, start: '13:00', end: '13:45' }] };
  await w.update({ hours: undefined, settings: special });
  assert.deepEqual(await w.slots(), ['13:00']);
  await w.update({ hours: undefined, settings: { ...special, blockedDates: [date] } });
  assert.deepEqual(await w.slots(), []);
});
test('editor e agenda desatualizados não sobrescrevem o novo horário', async () => {
  const w = fixture();
  await w.update();
  await assert.rejects(w.update(), { code: 'aborted' });
  await assert.rejects(w.saveSite({ auth, data: { siteId, previousHours: previous, site: { ...pickSiteFields(w.draft()), ...previous } } }), { code: 'aborted' });
  assert.equal(w.draft().start, '10:10');
});
test('horário inválido e endereço de outro dono não gravam nem parte da configuração', async () => {
  const w = fixture();
  await assert.rejects(w.update({ hours: { ...hours, end: '09:00' } }), { code: 'invalid-argument' });
  w.db.seed('publicSites/barbearia-demo', { ...w.live(), siteId: 'outro12345678' });
  await assert.rejects(w.update(), { code: 'failed-precondition' });
  assert.equal(w.db._store.has('bookingSettings/' + siteId), false);
  assert.equal(w.draft().start, previous.start);
  assert.equal(w.live().start, previous.start);
});
