const test = require('node:test');
const assert = require('node:assert/strict');
const { loadPage } = require('../helpers/browser');
const config = { apiKey: 'fake-key-for-ui-tests', projectId: 'demo-ui-only', appId: 'test' };

test('folgas: preserva datas salvas, evita duplicação e salva adições e remoções', async t => {
  const p = await loadPage('agenda.html', { url: 'http://localhost/agenda.html?site=site1234567890', config, scripts: ['firebase-config.js', 'auth-shared.js', 'agenda.js'], state: { user: { uid: 'alice' }, callables: { manageBookings: async b => b.action === 'list' ? { role: 'owner', siteName: 'Negócio', start: '09:00', end: '18:00', settings: { enabled: false, days: [1], blockedDates: ['2026-12-25'], services: [{ name: 'Corte', duration: 30, priceCents: 4000 }] }, bookings: [] } : { saved: true } } } });
  t.after(() => p.w.close()); await p.tick(40);
  assert.match(p.doc.querySelector('#days-off-list').textContent, /25\/12\/2026/);
  const input = p.doc.querySelector('#day-off-date'), add = p.doc.querySelector('#add-day-off');
  add.click(); assert.match(p.doc.querySelector('#day-off-status').textContent, /Escolha uma data/);
  input.value = '2026-12-25'; add.click(); assert.equal(p.doc.querySelectorAll('#days-off-list li').length, 1);
  assert.match(p.doc.querySelector('#day-off-status').textContent, /já está/);
  input.value = '2027-01-01'; input.dispatchEvent(new p.w.KeyboardEvent('keydown', { key: 'Enter', cancelable: true }));
  assert.equal(p.doc.querySelectorAll('#days-off-list li').length, 2);
  assert.equal(p.calls.callable.filter(([, b]) => b.action === 'saveSettings').length, 0);
  p.doc.querySelector('[aria-label="Remover folga de 25/12/2026"]').click();
  p.doc.querySelector('#settings-form').dispatchEvent(new p.w.Event('submit', { cancelable: true })); await p.tick();
  const saved = p.calls.callable.find(([, b]) => b.action === 'saveSettings');
  assert.deepEqual(Array.from(saved[1].settings.blockedDates), ['2027-01-01']);
  p.doc.querySelector('#days-off-list button').click(); assert.equal(p.doc.querySelector('#days-off-empty').hidden, false);
});

test('painel do funcionário oculta gestão da equipe e configurações', async t => {
  const p = await loadPage('agenda.html', { url: 'http://localhost/agenda.html?site=site1234567890', config, scripts: ['firebase-config.js', 'auth-shared.js', 'agenda.js'], state: { user: { uid: 'ana' }, callables: { manageBookings: async () => ({ role: 'staff', siteName: 'Negócio', start: '09:00', end: '18:00', settings: { enabled: true, days: [1], blockedDates: [], services: [] }, bookings: [] }) } } });
  t.after(() => p.w.close()); await p.tick(40);
  assert.equal(p.doc.querySelector('#equipe').hidden, true);
  assert.equal(p.doc.querySelector('#configuracoes').hidden, true);
  assert.equal(p.doc.querySelector('#reservas').hidden, false);
});

test('equipe exige escolha de profissional e envia a escolha na reserva', async t => {
  const p = await loadPage('site.html', { url: 'https://example.test/s/negocio', scripts: ['render-shared.js', 'booking.js'], state: { callables: {
    getBookingAvailability: async b => b.date ? { slots: ['10:00'] } : { enabled: true, team: true, professionals: [{ id: 'ana', name: 'Ana' }], today: '2026-11-20', lastDate: '2026-12-20', services: [{ id: 'service1', name: 'Corte', duration: 30, priceCents: 4500 }] },
    createBooking: async b => ({ status: 'confirmed', code: 'ABC123', date: b.date, time: b.time })
  } } });
  t.after(() => p.w.close());
  await p.w.initBooking({ name: 'Negócio' });
  assert.equal(p.doc.querySelector('#booking-professional-field').hidden, false);
  assert.equal(p.doc.querySelector('#booking-submit').disabled, true);
  const select = p.doc.querySelector('#booking-professional'); select.value = 'ana'; select.dispatchEvent(new p.w.Event('change', { bubbles: true })); await p.tick();
  p.doc.querySelector('#booking-time').value = '10:00';
  p.doc.querySelector('#booking-name').value = 'Cliente'; p.doc.querySelector('#booking-phone').value = '11999999999'; p.doc.querySelector('#booking-consent').checked = true;
  p.doc.querySelector('#booking-form').dispatchEvent(new p.w.Event('submit', { cancelable: true })); await p.tick();
  assert.equal(p.calls.callable.find(([name]) => name === 'createBooking')[1].professionalId, 'ana');
  assert.match(p.doc.querySelector('#booking-confirmed-service').textContent, /Ana/);
});

test('carregamento e mensagem de site inexistente desaparecem quando ocultados', async t => {
  const p = await loadPage('site.html', { scripts: [] });
  t.after(() => p.w.close());
  const loading = p.doc.querySelector('#site-loading');
  assert.equal(p.w.getComputedStyle(loading).display, 'grid');
  loading.hidden = true;
  assert.equal(p.w.getComputedStyle(loading).display, 'none');
  assert.equal(p.w.getComputedStyle(p.doc.querySelector('#site-not-found')).display, 'none');
});
test('visitante escolhe serviço e horário; confirmação não envia preço nem publica site', async () => {
  const p = await loadPage('site.html', { url: 'https://example.test/s/negocio', scripts: ['render-shared.js', 'booking.js'], state: { callables: {
    getBookingAvailability: async b => b.date ? { slots: ['10:00'] } : { enabled: true, today: '2026-11-20', lastDate: '2026-12-20', services: [{ id: 'service1', name: '<Corte>', duration: 30, priceCents: 4500 }] },
    createBooking: async b => ({ status: 'confirmed', code: 'ABC123', date: b.date, time: b.time })
  } } });
  await p.w.initBooking({ name: 'Negócio' });
  assert.equal(p.doc.querySelector('#booking-form').hidden, false);
  assert.equal(p.doc.querySelector('#preview-service-list b').textContent, '<Corte>');
  p.doc.querySelector('#booking-time').value = '10:00';
  p.doc.querySelector('#booking-name').value = 'Cliente';
  p.doc.querySelector('#booking-phone').value = '11999999999';
  p.doc.querySelector('#booking-consent').checked = true;
  p.doc.querySelector('#booking-form').dispatchEvent(new p.w.Event('submit', { cancelable: true }));
  await p.tick();
  const call = p.calls.callable.find(([name]) => name === 'createBooking');
  assert.ok(call);
  assert.equal(call[1].priceCents, undefined);
  assert.equal(call[1].published, undefined);
  assert.match(p.doc.querySelector('#booking-message').textContent, /Reserva confirmada/);
  assert.equal(p.doc.querySelector('#booking-form').hidden, true);
  p.w.close();
});
test('agenda desativada remove catálogo fictício e não oferece reserva', async () => {
  const p = await loadPage('site.html', { url: 'https://example.test/s/negocio', scripts: ['render-shared.js', 'booking.js'], state: { callables: { getBookingAvailability: async () => ({ enabled: false }) } } });
  await p.w.initBooking({ name: 'Negócio' });
  assert.equal(p.doc.querySelector('#booking-form').hidden, true);
  assert.equal(p.doc.querySelector('#preview-service-list').children.length, 0);
  assert.equal(p.doc.querySelector('#hero-cta').hidden, true);
  assert.equal(p.doc.querySelector('.preview-services').hidden, true);
  assert.match(p.doc.querySelector('#booking-message').textContent, /ainda não abriu/);
  p.w.close();
});
test('dono configura serviços e abre agenda pelo painel autenticado', async () => {
  const p = await loadPage('agenda.html', { url: 'http://localhost/agenda.html?site=site1234567890', config, scripts: ['firebase-config.js', 'auth-shared.js', 'agenda.js'], state: { user: { uid: 'alice', email: 'alice@example.test' }, callables: { manageBookings: async b => b.action === 'list' ? { siteName: 'Negócio', start: '09:00', end: '18:00', settings: { enabled: false, days: [1], blockedDates: [], services: [{ name: 'Corte', duration: 30, priceCents: 4000 }] }, bookings: [] } : { saved: true } } } });
  await p.tick(40);
  assert.equal(p.doc.querySelectorAll('.service-row').length, 1);
  p.doc.querySelector('#booking-enabled').checked = true;
  p.doc.querySelector('#contact-phone').value = '(11) 90000-0000';
  p.doc.querySelector('#settings-form').dispatchEvent(new p.w.Event('submit', { cancelable: true }));
  await p.tick();
  const save = p.calls.callable.find(([, b]) => b.action === 'saveSettings');
  assert.equal(save[1].settings.enabled, true);
  assert.equal(save[1].settings.contactPhone, '(11) 90000-0000');
  assert.equal(save[1].settings.services[0].priceCents, 4000);
  assert.match(p.doc.querySelector('#agenda-message').textContent, /salvas/);
  p.w.close();
});

test('contato do estabelecimento permanece disponível com agenda fechada e rejeita URL insegura', async () => {
  for (const phone of ['5511900000000', 'javascript:alert(1)']) {
    const p = await loadPage('site.html', { url: 'https://example.test/s/negocio', scripts: ['render-shared.js', 'booking.js'], state: { callables: { getBookingAvailability: async () => ({ enabled: false, contactPhone: phone }) } } });
    await p.w.initBooking({ name: 'Negócio' });
    assert.equal(p.doc.querySelector('#business-contact').hidden, phone.startsWith('javascript'));
    if (phone.startsWith('55')) assert.equal(p.doc.querySelector('#business-contact-link').getAttribute('href'), 'tel:+' + phone);
    p.w.close();
  }
});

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

test('dono carrega e salva intervalo de horários pelo painel', async t => {
  const p = await loadPage('agenda.html', {url:'http://localhost/agenda.html?site=site1234567890',config,scripts:['firebase-config.js','auth-shared.js','agenda.js'],state:{user:{uid:'alice'},callables:{manageBookings:async b=>b.action==='list'?{role:'owner',siteName:'Negócio',start:'09:00',end:'18:00',settings:{enabled:false,slotInterval:30,days:[1],blockedDates:[],services:[{name:'Corte',duration:30,priceCents:4000}]},bookings:[]}:{saved:true}}}});
  t.after(()=>p.w.close()); await p.tick(40);
  const choice=p.doc.querySelector('#slot-interval'); assert.equal(choice.value,'30'); choice.value='60';
  p.doc.querySelector('#settings-form').dispatchEvent(new p.w.Event('submit',{bubbles:true,cancelable:true})); await p.tick();
  assert.equal(p.calls.callable.find(([,b])=>b.action==='saveSettings')[1].settings.slotInterval,60);
});

test('reservas do dia: ordem estável, próximo de hoje, registros incompletos e falha após revogação', async t => {
  let bookings = [
    { time: '14:30', name: '<b>Lia</b>', status: 'confirmed', professionalName: 'Bia', id: 'a' },
    { time: '14:30', name: 'Rui', status: 'confirmed', professionalName: 'Caio', id: 'b' },
    { time: '13:30', name: 'Cancelada', status: 'cancelled' },
    { name: 'Antiga' },
    { time: '11:00', name: 'Anterior', status: 'confirmed' }
  ];
  let failure = false;
  const p = await loadPage('agenda.html', { url: 'http://localhost/agenda.html?site=site1234567890',
    config, scripts: ['firebase-config.js', 'auth-shared.js'], state: { user: { uid: 'alice' },
      callables: { manageBookings: async () => {
        if (failure) throw Error('Acesso revogado');
        return { role: 'owner', settings: { days: [], blockedDates: [], services: [] }, bookings };
      } } } });
  t.after(() => p.w.close());
  const NativeDate = p.w.Date;
  p.w.Date = class extends NativeDate {
    constructor(...args) { super(...(args.length ? args : ['2026-12-20T12:00:00-03:00'])); }
  };
  p.w.eval(require('node:fs').readFileSync(require('node:path').join(__dirname, '../../public/agenda.js'), 'utf8'));
  await p.tick(40);
  const cards = () => [...p.doc.querySelectorAll('.appointment')];
  const refresh = () => p.doc.querySelector('#refresh-bookings').click();
  const date = p.doc.querySelector('#agenda-date');
  assert.deepEqual(cards().map(c => c.querySelector('h3').textContent), ['Anterior','Cancelada','<b>Lia</b>','Rui','Antiga']);
  assert.equal(p.doc.querySelectorAll('.is-next').length, 1);
  assert.match(cards()[2].textContent, /Próxima reserva.*Profissional: Bia/);
  assert.equal(cards()[2].querySelector('b'), null);
  assert.doesNotMatch(cards()[4].textContent, /Profissional|Cancelada|undefined|NaN/);
  date.value = '2026-12-21'; date.dispatchEvent(new p.w.Event('change')); await p.tick();
  assert.equal(p.doc.querySelector('.is-next'), null);
  failure = true; refresh();
  assert.equal(cards().length, 0);
  assert.equal(p.doc.querySelector('#appointments').getAttribute('aria-busy'), 'true');
  await p.tick();
  assert.match(p.doc.querySelector('#appointments').textContent, /Não foi possível/);
  assert.equal(p.doc.querySelector('.empty-reservations'), null);
  failure = false; bookings = []; refresh(); await p.tick();
  assert.ok(p.doc.querySelector('.empty-reservations'));
});

test('aviso de dia lotado acompanha a data e desaparece após nova consulta', async t => {
  let slots = [];
  const p = await setup(t, () => assert.fail('criação inesperada'), () => slots);
  const date = p.doc.querySelector('#booking-date');
  const note = p.doc.getElementById(date.getAttribute('aria-describedby'));
  assert.equal(date.nextElementSibling, note);
  assert.match(note.textContent, /Sem horários livres/);
  slots = ['09:00'];
  date.value = '2026-11-29';
  date.dispatchEvent(new p.w.Event('change'));
  await p.tick();
  assert.equal(note.textContent, '');
  assert.equal(p.doc.querySelector('#booking-time').options.length, 2);
});

test('telefone sem DDD bloqueia a criação; correção aceita fixo, celular e +55', async t => {
  let calls = 0;
  const p = await setup(t, async () => {
    calls++;
    return { status: 'confirmed', code: 'TESTE', date: '2026-11-28', time: '09:00' };
  });
  const phone = p.doc.querySelector('#booking-phone');
  const note = p.doc.getElementById(phone.getAttribute('aria-describedby'));
  for (const value of ['', '91234-5678', 'abc11912345678', '12345678901234']) {
    phone.value = value; phone.dispatchEvent(new p.w.Event('input')); p.submit();
    assert.equal(calls, 0);
    assert.match(note.textContent, /telefone com DDD/);
    assert.equal(phone.getAttribute('aria-invalid'), 'true');
  }
  for (const value of ['(32) 3234-5678', '32912345678', '+55 (32) 91234-5678']) {
    phone.value = value; phone.dispatchEvent(new p.w.Event('input'));
    assert.equal(phone.checkValidity(), true);
    assert.equal(note.textContent, '');
  }
  p.submit(); await p.tick();
  assert.equal(calls, 1);
});

test('agenda móvel: uma folga digitada é incluída ao salvar e mantida depois de falha', async t => {
  const attempts = [];
  const manageBookings = async b => {
    if (b.action === 'list') return {
      role: 'owner', siteName: 'Demo', start: '08:00', end: '18:00', bookings: [],
      settings: { enabled: false, days: [1], blockedDates: [], services: [{ name: 'Corte', duration: 30, priceCents: 2000 }] }
    };
    attempts.push(b);
    if (attempts.length === 1) throw new Error('Falha simulada');
    return { saved: true, hoursSaved: true };
  };
  const p = await loadPage('agenda.html', {
    url: 'http://localhost/agenda.html?site=site1234567890', config,
    scripts: ['firebase-config.js', 'auth-shared.js', 'agenda.js'],
    state: { user: { uid: 'alice' }, callables: { manageBookings } }
  });
  t.after(() => p.w.close());
  await p.tick(40);
  const get = id => p.doc.getElementById(id);
  const submit = async () => {
    get('settings-form').dispatchEvent(new p.w.Event('submit', { cancelable: true }));
    await p.tick();
  };
  get('day-off-date').value = '2030-05-20';
  get('regular-start').value = '08:25';
  get('regular-end').value = '08:00';
  await submit();
  assert.equal(attempts.length, 0);
  assert.equal(get('group-hours').open, true);
  get('regular-end').value = '17:45';
  await submit();
  assert.equal(get('settings-bar').dataset.state, 'error');
  assert.equal(get('save-settings').disabled, false);
  await submit();
  assert.equal(get('settings-bar').dataset.state, 'saved');
  assert.equal(attempts.length, 2);
  for (const attempt of attempts) {
    assert.deepEqual(Array.from(attempt.settings.blockedDates), ['2030-05-20']);
    assert.equal(attempt.hours.start, '08:25');
    assert.equal(attempt.hours.previous.start, '08:00');
  }
});

test('agenda de funcionário limpa reservas em segundo plano e revalida ao voltar', async t => {
  let revoked = false;
  const manageBookings = async () => {
    if (revoked) throw Object.assign(Error('Site não encontrado.'), { code: 'functions/not-found' });
    return { role: 'staff', professionalId: 'p1', professionalName: 'Marina', siteName: 'Barbearia Demo',
      settings: { enabled: true }, bookings: [{ name: 'Cliente fictício', time: '14:00', status: 'confirmed' }] };
  };
  const p = await loadPage('agenda.html', { url: 'http://localhost/agenda.html?site=site1234567890', config,
    scripts: ['firebase-config.js', 'auth-shared.js', 'agenda.js'], state: { user: { uid: 'marina' }, callables: { manageBookings } } });
  t.after(() => p.w.close());
  await p.tick(40);
  const appointment = () => p.doc.querySelector('.appointment');
  const visibility = hidden => {
    Object.defineProperty(p.doc, 'hidden', { configurable: true, value: hidden });
    p.doc.dispatchEvent(new p.w.Event('visibilitychange'));
  };
  assert.ok(appointment());
  visibility(true);
  assert.equal(appointment(), null);
  revoked = true;
  visibility(false);
  await p.tick(40);
  assert.equal(appointment(), null);
  assert.match(p.doc.querySelector('#appointments').textContent, /encerrado ou pausado/);
});

test('catálogo público sincroniza o serviço nos dois sentidos e descarta o horário da escolha anterior', async t => {
  const services = [
    { id:'service1', name:'Corte', duration:45, priceCents:4000 },
    { id:'service2', name:'Barba', duration:30, priceCents:2500 }
  ];
  const p = await loadPage('site.html', { url:'https://example.test/s/negocio', scripts:['render-shared.js','booking.js'],
    state:{ callables:{ getBookingAvailability: async b => b.date
      ? { slots:[b.serviceId === 'service1' ? '09:00' : '11:00'] }
      : { enabled:true, today:'2026-11-19', lastDate:'2026-12-19', services } } }
  });
  t.after(() => p.w.close());
  const get = id => p.doc.getElementById(id);
  get('booking-box').scrollIntoView = () => {};
  await p.w.initBooking({});
  const [first, second] = get('preview-service-list').children;
  assert.match(second.textContent, /30 min/);
  assert.match(second.textContent, /25,00/);
  get('booking-time').value = '09:00';
  get('booking-time').dispatchEvent(new p.w.Event('change'));
  second.click();
  await p.tick();
  assert.equal(get('booking-service').value, 'service2');
  assert.equal(get('booking-time').value, '');
  assert.equal(get('booking-time').options[1].value, '11:00');
  assert.equal(get('booking-submit').disabled, true);
  assert.equal(second.getAttribute('aria-pressed'), 'true');
  get('booking-service').value = 'service1';
  get('booking-service').dispatchEvent(new p.w.Event('change', { bubbles:true }));
  await p.tick();
  assert.equal(first.getAttribute('aria-pressed'), 'true');
  assert.equal(second.getAttribute('aria-pressed'), 'false');
  assert.equal(p.calls.callable.every(([name]) => name === 'getBookingAvailability'), true);
});

test('página pública mantém as cores e contrasta o texto do botão com a cor escolhida', async t => {
  for (const [background,primary,ink] of [['#152220','#efc380','#000'],['#fff2f7','#752147','#fff'],['#777777','#ffff00','#000']]) {
    const p = await loadPage('site.html', { url:'https://example.test/s/negocio', scripts:['render-shared.js','booking.js'],
      state:{ callables:{ getBookingAvailability: async () => ({enabled:false}) } } });
    t.after(() => p.w.close());
    const root = p.doc.getElementById('site-preview');
    const site = { background, primary };
    p.w.AgendaFacilRender.renderSiteInto(root, site);
    await p.w.initBooking(site);
    assert.equal(root.style.getPropertyValue('--site-bg'), background);
    assert.equal(root.style.getPropertyValue('--primary'), primary);
    assert.equal(root.style.getPropertyValue('--on-primary'), ink);
  }
});
