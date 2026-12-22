(async function () {
  const $ = selector => document.querySelector(selector);
  const siteId = new URLSearchParams(location.search).get('site');
  const message = $('#agenda-message');
  const services = $('#services-editor');
  const date = $('#agenda-date');
  let loadedSettings = false;
  let sequence = 0;
  let blockedDates = [];
  let dateOverrides = [];
  function renderSpecialHours() {
    const list = $('#special-hours-list');
    list.replaceChildren();
    for (const item of [...dateOverrides].sort((a, b) => a.date.localeCompare(b.date))) {
      const label = item.date.split('-').reverse().join('/');
      const row = node('li');
      const disabledDate = blockedDates.includes(item.date);
      row.append(node('span', label + ' · ' + item.start + ' às ' + item.end + (disabledDate ? ' (folga: não recebe reservas)' : '')));
      const adjust = node('button', 'Editar');
      adjust.type = 'button'; adjust.className = 'subtle-button';
      adjust.setAttribute('aria-label', 'Editar horário de ' + label);
      adjust.addEventListener('click', () => {
        $('#special-date').value = item.date; $('#special-start').value = item.start; $('#special-end').value = item.end;
        $('#add-special-hours').textContent = 'Atualizar horário';
        $('#special-start').focus();
      });
      const remove = node('button', 'Remover');
      remove.type = 'button'; remove.className = 'subtle-button';
      remove.setAttribute('aria-label', 'Remover horário de ' + label);
      remove.addEventListener('click', () => {
        dateOverrides = dateOverrides.filter(entry => entry.date !== item.date);
        renderSpecialHours();
        $('#special-hours-status').textContent = 'Horário removido da lista. Clique em Salvar alterações.';
        $('#special-date').focus();
      });
      const buttons = node('span'); buttons.className = 'special-hours-actions';
      buttons.append(adjust, remove); row.append(buttons); list.append(row);
    }
  }
  function addSpecialHours() {
    const targetDate = $('#special-date'), status = $('#special-hours-status');
    const value = targetDate.value, start = $('#special-start').value, end = $('#special-end').value;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value < agendaDay.format(new Date())) {
      status.textContent = 'Escolha hoje ou uma data futura.'; targetDate.focus(); return;
    }
    if (!validTime(start) || !validTime(end) || end <= start) {
      status.textContent = 'Preencha a abertura e um fechamento posterior.'; $('#special-start').focus(); return;
    }
    const existing = dateOverrides.some(item => item.date === value);
    if (!existing && dateOverrides.length >= 30) { status.textContent = 'Máximo de 30 datas. Remova uma antes de adicionar.'; return; }
    dateOverrides = [...dateOverrides.filter(item => item.date !== value), { date: value, start, end }];
    renderSpecialHours();
    status.textContent = blockedDates.includes(value) ? 'A data está marcada como folga. Remova a folga para liberar reservas.' : 'Horário incluído. Clique em Salvar alterações.';
    targetDate.value = ''; $('#special-start').value = ''; $('#special-end').value = '';
    $('#add-special-hours').textContent = 'Adicionar horário'; targetDate.focus();
  }
  $('#add-special-hours').addEventListener('click', addSpecialHours);
  for (const id of ['#special-date', '#special-start', '#special-end']) $(id).addEventListener('keydown', event => {
    if (event.key === 'Enter') { event.preventDefault(); addSpecialHours(); }
  });
  function renderDaysOff() {
    const list = $('#days-off-list'); list.replaceChildren();
    $('#days-off-empty').hidden = blockedDates.length > 0;
    for (const value of [...blockedDates].sort()) {
      const label = value.split('-').reverse().join('/');
      const row = node('li'); row.append(node('span', label));
      const remove = node('button', 'Remover'); remove.type = 'button'; remove.className = 'subtle-button';
      remove.setAttribute('aria-label', 'Remover folga de ' + label);
      remove.addEventListener('click', () => {
        blockedDates = blockedDates.filter(date => date !== value); renderDaysOff(); renderSpecialHours();
        $('#day-off-status').textContent = 'Dia removido da lista. Clique em Salvar alterações para confirmar.';
        $('#day-off-date').focus();
      });
      row.append(remove); list.append(row);
    }
  }
  function addDayOff() {
    const input = $('#day-off-date'); const status = $('#day-off-status'); const value = input.value;
    if (!input.reportValidity() || !/^\d{4}-\d{2}-\d{2}$/.test(value)) { status.textContent = 'Escolha uma data no calendário antes de adicionar.'; input.focus(); return; }
    if (blockedDates.includes(value)) { status.textContent = 'Esse dia já está na lista de folgas.'; return; }
    if (blockedDates.length >= 90) { status.textContent = 'Você pode cadastrar até 90 datas. Remova uma data antiga para adicionar outra.'; return; }
    blockedDates.push(value); renderDaysOff(); renderSpecialHours(); input.value = '';
    status.textContent = 'Dia adicionado à lista. Clique em Salvar alterações para confirmar.'; input.focus();
  }
  $('#add-day-off').addEventListener('click', addDayOff);
  $('#day-off-date').addEventListener('keydown', event => { if (event.key === 'Enter') { event.preventDefault(); addDayOff(); } });
  const money = cents => (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  function updateState(enabled) { const badge = $('#agenda-state'); badge.dataset.open = String(enabled); badge.textContent = enabled ? 'Agenda aberta' : 'Agenda pausada'; }
  function node(tag, text) { const el = document.createElement(tag); if (text !== undefined) el.textContent = text; return el; }
  function showError(err) { message.textContent = err.code === 'functions/internal' ? 'Não foi possível concluir. Tente novamente.' : err.message || 'Não foi possível concluir.'; }
  async function call(action, data = {}) { return (await AF.functions.httpsCallable('manageBookings')({ siteId, action, ...data })).data; }
  function serviceRow(service = { name: '', duration: 30, priceCents: 0 }) {
    const row = node('div'); row.className = 'service-row';
    for (const [field, label, type, value] of [['name', 'Nome', 'text', service.name], ['duration', 'Minutos', 'number', service.duration], ['price', 'Preço (R$)', 'number', (service.priceCents / 100).toFixed(2)]]) {
      const wrapper = node('label', label); const input = node('input'); input.type = type; input.dataset.field = field; input.value = value; input.required = true;
      if (field === 'name') { input.minLength = 2; input.maxLength = 60; }
      else { input.min = field === 'duration' ? '15' : '0'; input.max = field === 'duration' ? '240' : '10000'; input.step = field === 'duration' ? '15' : '0.01'; }
      wrapper.append(input); row.append(wrapper);
    }
    const remove = node('button', 'Remover'); remove.type = 'button'; remove.className = 'secondary'; remove.addEventListener('click', () => row.remove()); row.append(remove); services.append(row);
  }
  for (const [i, label] of ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].entries()) {
    const wrapper = node('label'); const input = node('input'); input.type = 'checkbox'; input.value = i; wrapper.append(input, document.createTextNode(label)); $('#weekday-options').append(wrapper);
  }
  const agendaDay = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit'
  });
  const agendaClock = new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
  });
  const validTime = value => typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
  const list = $('#appointments');
  const count = $('#booking-count');
  let nextTimer;

  function markNext() {
    clearTimeout(nextTimer);
    const now = new Date();
    const clock = agendaClock.format(now);
    let nextFound = false;
    const candidates = list.querySelectorAll('.next-appointment');
    for (const badge of candidates) {
      const next = !nextFound && date.value === agendaDay.format(now) && badge.dataset.time > clock;
      badge.hidden = !next;
      badge.closest('article').classList.toggle('is-next', next);
      if (next) nextFound = true;
    }
    if (candidates.length) nextTimer = setTimeout(markNext, 60000 - (now.getTime() % 60000));
  }

  function appointmentCard(booking) {
    const card = node('article'); card.className = 'appointment';
    const hasTime = validTime(booking.time);
    const hour = node(hasTime ? 'time' : 'span', hasTime ? booking.time : 'Sem horário');
    hour.className = 'appointment-hour';
    if (hasTime) hour.dateTime = booking.time;
    const details = node('div');
    if (booking.status === 'confirmed' && hasTime) {
      const badge = node('span', 'Próxima reserva');
      badge.className = 'next-appointment'; badge.dataset.time = booking.time; badge.hidden = true;
      details.append(badge);
    }
    if (booking.name) details.append(node('h3', booking.name));
    if (booking.service) details.append(node('p', booking.service));
    if (booking.professionalName) details.append(node('p', 'Profissional: ' + booking.professionalName));
    const extras = [];
    if (Number.isFinite(booking.duration)) extras.push(booking.duration + ' min');
    if (Number.isFinite(booking.priceCents)) extras.push(money(booking.priceCents));
    if (booking.phone) extras.push(booking.phone);
    if (extras.length) details.append(node('p', extras.join(' · ')));
    if (booking.status === 'confirmed' || booking.status === 'cancelled') {
      details.append(node('p', booking.status === 'confirmed' ? 'Confirmada' : 'Cancelada'));
    }
    card.append(hour, details);
    if (booking.status === 'confirmed' && booking.id) {
      const cancel = node('button', 'Cancelar reserva'); cancel.type = 'button'; cancel.className = 'secondary';
      const description = [booking.name, hasTime ? booking.time : '', booking.professionalName].filter(Boolean).join(' · ');
      if (description) cancel.setAttribute('aria-label', 'Cancelar reserva: ' + description);
      cancel.addEventListener('click', async () => {
        if (!confirm('Cancelar esta reserva' + (description ? ' (' + description + ')' : '') + '? Avise o cliente diretamente; não enviamos mensagem automática.')) return;
        cancel.disabled = true;
        try { await call('cancel', { bookingId: booking.id }); await load(); }
        catch (err) {
          if (['functions/not-found', 'functions/permission-denied', 'functions/unauthenticated'].includes(err.code)) await load();
          else { showError(err); cancel.disabled = false; }
        }
      });
      details.append(cancel);
    }
    return card;
  }

  async function load() {
    const current = ++sequence; message.textContent = 'Carregando agenda…';
    clearTimeout(nextTimer);
    list.replaceChildren(); count.textContent = '—';
    if (!date.value) {
      list.removeAttribute('aria-busy');
      message.textContent = 'Escolha uma data para consultar as reservas.';
      return;
    }
    list.setAttribute('aria-busy', 'true');
    try {
      const data = await call('list', { date: date.value });
      if (current !== sequence) return;
      $('#business-name').textContent = data.siteName;
      document.querySelectorAll('[data-owner-only]').forEach(el => { el.hidden = data.role === 'staff'; });
      renderTeam(data);
      updateState(data.settings.enabled);
      $('#business-hours').textContent = `Horário de atendimento: ${data.start}–${data.end}. Para mudar, edite o site. Há antecedência mínima de uma hora e reservas até 60 dias à frente.`;
      if (!loadedSettings) {
        $('#booking-enabled').checked = data.settings.enabled;
        $('#slot-interval').value = String(data.settings.slotInterval || 15);
        $('#contact-phone').value = data.settings.contactPhone || '';
        $('#whatsapp-enabled').checked = data.settings.whatsappEnabled === true;
        $('#weekday-options').querySelectorAll('input').forEach(input => { input.checked = data.settings.days.includes(Number(input.value)); });
        $('#public-address').value = data.settings.publicAddress || '';
        blockedDates = [...data.settings.blockedDates]; renderDaysOff();
        dateOverrides = [...(data.settings.dateOverrides || [])]; renderSpecialHours();
        services.replaceChildren(); data.settings.services.forEach(serviceRow); loadedSettings = true;
      }
      const activeCount = data.bookings.filter(b => b.status === 'confirmed').length;
      count.textContent = activeCount + (activeCount === 1 ? ' confirmada' : ' confirmadas');
      if (!data.bookings.length) {
        const empty = node('div'); empty.className = 'empty-reservations';
        const icon = node('span', '▦'); icon.className = 'empty-icon'; icon.setAttribute('aria-hidden', 'true');
        empty.append(icon, node('h3', 'Seu dia está livre por aqui'), node('p', 'Nenhuma reserva nesta data. Quando um cliente agendar, os detalhes aparecem aqui.'));
        list.append(empty);
      }
      // Ordenação estável: empates preservam as duas reservas; horários ausentes ficam no fim.
      const sortTime = booking => validTime(booking.time) ? booking.time : '99:99';
      const ordered = [...data.bookings].sort((a, b) => sortTime(a).localeCompare(sortTime(b)));
      list.append(...ordered.map(appointmentCard));
      markNext();
      message.textContent = '';
    } catch (err) {
      if (current === sequence) {
        list.replaceChildren(node('p', 'Não foi possível carregar as reservas. Use Atualizar para tentar novamente.'));
        count.textContent = '—'; showError(err);
      }
    } finally {
      if (current === sequence) list.removeAttribute('aria-busy');
    }
  }
  function renderTeam(data) {
    const list = $('#team-list'); list.replaceChildren();
    if (data.role === 'staff') return;
    const professionals = data.settings.professionals || [];
    if (!professionals.length) list.append(node('p', 'Ainda não há profissionais cadastrados. A agenda funciona com um atendimento de cada vez.'));
    for (const p of professionals) {
      const card = node('article'); card.className = 'team-card';
      card.append(node('h3', p.name), node('p', p.active ? 'Recebendo reservas' : 'Pausado'));
      const membership = (data.members || []).find(m => m.professionalId === p.id);
      card.append(node('p', membership ? 'Acesso: ' + membership.email : 'Sem acesso individual'));
      function action(label, handler) { const button = node('button', label); button.type = 'button'; button.className = 'subtle-button'; button.addEventListener('click', async () => { button.disabled = true; try { if (await handler() !== false) await load(); } catch (err) { showError(err); } finally { button.disabled = false; } }); card.append(button); }
      action(p.active ? 'Pausar profissional' : 'Reativar', () => call('updateProfessional', { professionalId: p.id, name: p.name, active: !p.active }));
      action('Renomear', async () => { const name = prompt('Nome público do profissional:', p.name); if (name === null) return false; await call('updateProfessional', { professionalId: p.id, name, active: p.active }); });
      if (p.active) {
        const label = node('label', 'E-mail da conta do funcionário'); const email = node('input'); email.type = 'email'; email.maxLength = 254; email.placeholder = 'nome@exemplo.com'; label.append(email); card.append(label);
        action('Liberar acesso', async () => { if (!email.value || !email.reportValidity()) return false; await call('grantMember', { professionalId: p.id, email: email.value }); });
      }
      if (membership) action('Remover acesso', async () => { if (!confirm('Remover o acesso desta conta? As reservas serão preservadas.')) return false; await call('revokeMember', { professionalId: p.id }); });
      list.append(card);
    }
  }
  $('#professional-form').addEventListener('submit', async event => {
    event.preventDefault(); const button = event.submitter || $('#professional-form button'); button.disabled = true;
    try { await call('addProfessional', { name: $('#professional-name').value }); $('#professional-name').value = ''; await load(); } catch (err) { showError(err); } finally { button.disabled = false; }
  });
  if (!siteId || !/^[A-Za-z0-9]{10,40}$/.test(siteId)) { message.textContent = 'Abra a agenda pelo painel de sites.'; return; }
  await AF.requireUser();
  date.value = agendaDay.format(new Date());
  $('#special-date').min = date.value;
  document.addEventListener('visibilitychange', () => { if (!document.hidden) load(); });
  let requestedDate = date.value;
  function dateChanged() {
    if (date.value === requestedDate) return;
    requestedDate = date.value;
    load();
  }
  date.addEventListener('input', dateChanged);
  date.addEventListener('change', dateChanged);
  $('#refresh-bookings').addEventListener('click', load);
  $('#add-service').addEventListener('click', () => { if (services.children.length >= 12) { message.textContent = 'Máximo de 12 serviços.'; return; } serviceRow(); });
  $('#settings-form').addEventListener('submit', async event => {
    event.preventDefault();
    if ($('#special-date').value || $('#special-start').value || $('#special-end').value) {
      const status = $('#special-hours-status');
      status.textContent = 'Adicione ou atualize a data especial antes de salvar. Para descartar, limpe os três campos.';
      $('#add-special-hours').focus();
      return;
    }
    const button = $('#save-settings'); button.disabled = true;
    try {
      const items = [...services.children].map(row => ({ name: row.querySelector('[data-field=name]').value, duration: Number(row.querySelector('[data-field=duration]').value), priceCents: Math.round(Number(row.querySelector('[data-field=price]').value) * 100) }));
      await call('saveSettings', { settings: { slotInterval: Number($('#slot-interval').value), enabled: $('#booking-enabled').checked, contactPhone: $('#contact-phone').value, whatsappEnabled: $('#whatsapp-enabled').checked, publicAddress: $('#public-address').value, dateOverrides, days: [...$('#weekday-options').querySelectorAll('input:checked')].map(input => Number(input.value)), blockedDates: [...blockedDates].sort(), services: items } });
      $('#day-off-status').textContent = 'Dias de folga salvos.';
      $('#special-hours-status').textContent = 'Horários especiais salvos.';
      updateState($('#booking-enabled').checked);
      message.textContent = 'Configurações salvas. A agenda ficará disponível no site publicado.';
    } catch (err) { showError(err); } finally { button.disabled = false; }
  });
  await load();
})();
