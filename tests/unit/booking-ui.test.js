const test = require('node:test');
const assert = require('node:assert/strict');
const { loadPage } = require('../helpers/browser');

async function setup(t, createBooking, slots = () => ['09:00', '10:00']) {
  const page = await loadPage('site.html', {
    url: 'https://example.com/s/salao', scripts: ['render-shared.js', 'booking.js'],
    state: { callables: {
      getBookingAvailability: async data => data.date ? { slots: slots() } : {
        enabled: true, today: '2026-11-28', lastDate: '2026-12-28',
        services: [{ id: 'corte', name: 'Corte', duration: 30, priceCents: 3000 }]
      }, createBooking
    } }
  });
  t.after(() => page.w.close());
  await page.w.initBooking({ name: 'Salão de teste' });
  for (const [id, value] of [['booking-time', '09:00'], ['booking-name', 'Cliente de teste'], ['booking-phone', '11999999999']]) page.doc.getElementById(id).value = value;
  page.doc.getElementById('booking-consent').checked = true;
  page.submit = () => page.doc.getElementById('booking-form').dispatchEvent(new page.w.Event('submit', { bubbles: true, cancelable: true }));
  return page;
}

test('reserva bloqueia envio simultâneo e copia somente a confirmação recebida', async t => {
  let complete;
  const page = await setup(t, () => new Promise(resolve => { complete = resolve; }));
  page.submit(); page.submit();
  assert.equal(page.calls.callable.filter(([name]) => name === 'createBooking').length, 1);
  complete({ status: 'confirmed', date: '2026-11-28', time: '09:00', code: 'ABC123' });
  await page.tick();
  const copy = [...page.doc.querySelectorAll('button')].find(b => b.textContent === 'Copiar confirmação');
  assert.ok(copy);
  copy.click(); await page.tick();
  assert.match(page.clipboard[0], /ABC123/);
  assert.match(page.clipboard[0], /28\/11\/2026 às 09:00/);
  page.submit();
  assert.equal(page.calls.callable.filter(([name]) => name === 'createBooking').length, 1);
});

test('horário ocupado atualiza opções e preserva dados do cliente', async t => {
  let conflict = false;
  const page = await setup(t, async () => { conflict = true; throw { code: 'functions/already-exists' }; }, () => conflict ? ['10:00'] : ['09:00', '10:00']);
  page.submit(); await page.tick();
  assert.deepEqual([...page.doc.getElementById('booking-time').options].map(o => o.value), ['', '10:00']);
  assert.equal(page.doc.getElementById('booking-name').value, 'Cliente de teste');
  assert.equal(page.doc.getElementById('booking-fields').disabled, false);
  assert.equal(page.doc.getElementById('booking-submit').disabled, true);
  assert.match(page.doc.getElementById('booking-message').textContent, /Atualizamos/);
});

test('falha de rede permite repetir a mesma reserva sem trocar sua chave', async t => {
  const page = await setup(t, async () => { throw { code: 'functions/unavailable', message: 'Tente novamente' }; });
  page.submit(); await page.tick(); page.submit(); await page.tick();
  const requests = page.calls.callable.filter(([name]) => name === 'createBooking');
  assert.equal(requests.length, 2);
  assert.equal(requests[0][1].requestKey, requests[1][1].requestKey);
});
