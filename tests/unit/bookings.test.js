const test = require('node:test');
const assert = require('node:assert/strict');
const { makeBookings, validateSettings, bookingDate } = require('../../functions/lib/bookings');
const { createFakeDb } = require('../helpers/fakeFirestore');
const siteId = 'site1234567890';
const now = () => Date.parse('2026-11-19T08:00:00-03:00');
function setup() {
  const db = createFakeDb();
  db.seed('sites/' + siteId, { ownerUid: 'alice', name: 'Negócio', published: true, start: '09:00', end: '12:00' });
  db.seed('publicSites/negocio', { siteId, start: '09:00', end: '12:00' });
  db.seed('bookingSettings/' + siteId, validateSettings({ enabled: true, days: [4, 5], blockedDates: [], services: [{ name: 'Corte', duration: 45, priceCents: 4000 }] }));
  return { db, ...makeBookings({ db, now }) };
}
const request = (extra = {}) => ({ rawRequest: { ip: '192.0.2.1' }, data: { slug: 'negocio', date: '2026-11-19', time: '09:00', serviceId: 'service1', name: 'Cliente Teste', phone: '11999999999', consent: true, requestKey: 'a'.repeat(32), ...extra } });
test('reservas concorrentes e sobrepostas: somente uma vence; disponibilidade nunca expõe dados pessoais', async () => {
  const w = setup();
  const results = await Promise.allSettled([w.create(request()), w.create(request({ time: '09:15', requestKey: 'b'.repeat(32) }))]);
  assert.equal(results.filter(r => r.status === 'fulfilled').length, 1);
  assert.equal(results.find(r => r.status === 'rejected').reason.code, 'already-exists');
  const availability = await w.availability({ data: { slug: 'negocio', date: '2026-11-19', serviceId: 'service1' } });
  assert.equal(availability.slots.includes('09:30'), false);
  assert.equal(availability.slots.includes('09:45'), true);
  assert.doesNotMatch(JSON.stringify(availability), /Cliente|11999999999|ownerUid|bookingId/);
});
test('repetição de solicitação é idempotente; reutilização com outros dados é rejeitada', async () => {
  const w = setup(); const a = await w.create(request());
  assert.deepEqual(await w.create(request()), a);
  assert.equal([...w.db._store.keys()].filter(k => k.startsWith('bookings/')).length, 1);
  await assert.rejects(w.create(request({ name: 'Outro Cliente' })), e => e.code === 'already-exists');
});
test('somente o dono lista e cancela; cancelamento libera todos os blocos sem reativar reserva antiga', async () => {
  const w = setup(); const r = await w.create(request());
  await assert.rejects(w.manage({ auth: { uid: 'bob' }, data: { siteId, action: 'list' } }), e => e.code === 'not-found');
  await assert.rejects(w.manage({ data: { siteId, action: 'cancel', bookingId: r.bookingId } }), e => e.code === 'unauthenticated');
  await w.manage({ auth: { uid: 'alice' }, data: { siteId, action: 'cancel', bookingId: r.bookingId } });
  assert.equal((await w.create(request())).status, 'cancelled');
  const second = await w.create(request({ requestKey: 'c'.repeat(32) }));
  await w.manage({ auth: { uid: 'alice' }, data: { siteId, action: 'cancel', bookingId: r.bookingId } });
  assert.equal(w.db._store.get(`bookingDays/${siteId}_2026-11-19`).occupied['540'], second.bookingId);
});
test('agenda fechada, datas bloqueadas, passado e site não publicado não recebem reservas', async () => {
  const w = setup();
  await assert.rejects(w.create(request({ date: '2026-11-18' })), e => e.code === 'invalid-argument');
  assert.throws(() => bookingDate('2026-02-30', now()));
  await w.manage({ auth: { uid: 'alice' }, data: { siteId, action: 'saveSettings', settings: { enabled: true, contactPhone: "11900000000", days: [4], blockedDates: ['2026-11-19'], services: [{ name: 'Corte', duration: 30, priceCents: 3000 }] } } });
  await assert.rejects(w.create(request()), e => e.code === 'already-exists');
  await w.db.collection('publicSites').doc('negocio').delete();
  await assert.rejects(w.availability({ data: { slug: 'negocio' } }), e => e.code === 'not-found');
});
test('limite por contato impede spam e não é consumido por repetição idempotente', async () => {
  const w = setup();
  for (const [i, time] of ['09:00', '09:45', '10:30'].entries()) await w.create(request({ time, requestKey: String(i).repeat(32) }));
  await assert.rejects(w.create(request({ time: '11:15', requestKey: 'd'.repeat(32) })), e => e.code === 'resource-exhausted');
});
test('validação rejeita durações inválidas, preços adulterados e nomes com controle', () => {
  const b = { enabled: true, days: [4], services: [{ name: 'Corte', duration: 30, priceCents: 3000 }] };
  assert.throws(() => validateSettings({ ...b, services: [{ ...b.services[0], duration: 0 }] }));
  assert.throws(() => validateSettings({ ...b, services: [{ ...b.services[0], priceCents: -1 }] }));
  assert.throws(() => validateSettings({ ...b, days: [8] }));
});

test('contato público é normalizado, exigido ao abrir e preservado com agenda fechada', async () => {
  const w = setup();
  const settings = { enabled: true, days: [4], services: [{ name: 'Corte', duration: 30, priceCents: 3000 }] };
  const save = s => w.manage({ auth: { uid: 'alice' }, data: { siteId, action: 'saveSettings', settings: s } });
  await assert.rejects(save(settings), e => e.code === 'invalid-argument');
  for (const contactPhone of ['javascript:alert(1)', '123', 11900000000, null]) {
    assert.throws(() => validateSettings({ ...settings, contactPhone }));
  }
  await save({ ...settings, contactPhone: '(11) 90000-0000' });
  assert.equal((await w.availability({ data: { slug: 'negocio' } })).contactPhone, '5511900000000');
  await save({ ...settings, enabled: false, contactPhone: '+55 (11) 90000-0000' });
  const closed = await w.availability({ data: { slug: 'negocio' } });
  assert.equal(closed.enabled, false);
  assert.equal(closed.contactPhone, '5511900000000');
});

test('intervalo configurável filtra início, protege duração e mantém reservas anteriores', async () => {
  const w = setup();
  const original = await w.create(request({time: '09:15'}));
  const settings = w.db._store.get('bookingSettings/' + siteId);
  const save = slotInterval => w.manage({auth:{uid:'alice'},data:{siteId,action:'saveSettings',settings:{...settings,contactPhone:'11999999999',slotInterval}}});
  const available = () => w.availability({data:{slug:'negocio',date:'2026-11-19',serviceId:'service1'}});
  await save(60);
  assert.deepEqual((await available()).slots, ['10:00','11:00']);
  assert.equal(w.db._store.get('bookings/' + original.bookingId).status,'confirmed');
  await assert.rejects(w.create(request({time:'10:15',requestKey:'b'.repeat(32)})),e=>e.code==='already-exists');
  await save(30);
  assert.deepEqual((await available()).slots, ['10:00','10:30','11:00']);
  await save(15);
  assert.ok((await available()).slots.includes('10:15'));
  await assert.rejects(save(0),e=>e.code==='invalid-argument');
  await assert.rejects(save('30'),e=>e.code==='invalid-argument');
  await save(60);
  await w.manage({auth:{uid:'alice'},data:{siteId,action:'saveSettings',settings:{...settings,contactPhone:'11999999999'}}});
  assert.equal(w.db._store.get('bookingSettings/' + siteId).slotInterval,60,'cliente antigo não apaga intervalo salvo');
});

test('listagem aceita registro legado sem horário ao lado de uma reserva completa', async () => {
  const w = setup();
  const first = await w.create(request());
  const second = await w.create(request({ time: '10:00', requestKey: 'b'.repeat(32) }));
  const record = w.db._store.get('bookings/' + second.bookingId);
  delete record.time;
  delete record.professionalName;
  w.db.seed('bookings/' + second.bookingId, record);
  const result = await w.manage({auth:{uid:'alice'}, data:{siteId,action:'list',date:'2026-11-19'}});
  assert.deepEqual(result.bookings.map(b => b.id), [first.bookingId, second.bookingId]);
});
