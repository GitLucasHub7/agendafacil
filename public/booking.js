(function () {
  window.initBooking = async function (site) {
    // As cores do negócio vêm do renderizador. Ajuste só a tinta para manter a leitura.
    const preview = document.getElementById('site-preview');
    function luminance(hex) {
      const [r, g, b] = hex.slice(1).match(/../g).map(pair => {
        const v = parseInt(pair, 16) / 255;
        return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    }
    // 0,179 é o ponto em que preto e branco têm o mesmo contraste.
    const light = luminance(preview.style.getPropertyValue('--site-bg') || '#161514');
    const accent = luminance(preview.style.getPropertyValue('--primary') || '#c89b3c');
    preview.style.setProperty('--on-primary', accent > 0.179 ? '#000' : '#fff');
    if (light > 0.07 && light < 0.45) {
      preview.style.setProperty('--site-text', light > 0.179 ? '#000' : '#fff');
      preview.classList.add('strong-contrast');
    }
    if ((Math.max(light, accent) + 0.05) / (Math.min(light, accent) + 0.05) >= 5) {
      preview.style.setProperty('--accent-text', 'var(--primary)');
    }
    if (light >= 0.45) preview.style.setProperty('--site-text', '#24221e');
    preview.style.colorScheme = light > 0.179 ? 'light' : 'dark';
    const box = document.getElementById('booking-box');
    const message = document.getElementById('booking-message');
    const form = document.getElementById('booking-form');
    const professional = document.getElementById('booking-professional');
    let professionals = [];
    const service = document.getElementById('booking-service');
    const date = document.getElementById('booking-date');
    const dateNote = document.getElementById('booking-date-note');
    const phone = document.getElementById('booking-phone');
    const phoneNote = document.getElementById('booking-phone-note');
    const time = document.getElementById('booking-time');
    const submit = document.getElementById('booking-submit');
    const fields = document.getElementById('booking-fields');
    const slug = window.AgendaFacilRender.parseSlugFromPath(location.pathname);
    const functions = firebase.functions();
    if (['localhost', '127.0.0.1'].includes(location.hostname) && firebase.app().options.projectId.startsWith('demo-')) functions.useEmulator('127.0.0.1', 5001);
    const call = async (name, data) => (await functions.httpsCallable(name)(data)).data;
    const errorText = err => err.code === 'functions/internal' ? 'Não foi possível consultar a agenda. Tente novamente.' : err.message || 'Não foi possível concluir agora.';
    let requestKey = crypto.randomUUID();
    let secret, policy;
    const hex = bytes => Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
    function showPolicy(data) {
      policy = {onlineCancellation:data.onlineCancellation===true,cancellationHours:data.cancellationHours || 24};
      document.getElementById('cancel-policy').textContent=policy.onlineCancellation
        ? 'Cancele pelo link da reserva com pelo menos '+policy.cancellationHours+' h de antecedência. Fora do prazo, fale com o estabelecimento.'
        : 'Para cancelar, fale diretamente com o estabelecimento. Cancelamento online indisponível.';
    }
    let sequence = 0;
    let catalog = [];
    let submitting = false;
    let confirmed = false;
    let businessPhone = '';
    let businessWhatsApp = false;
    const whatsappHref = text => `https://wa.me/${businessPhone}?text=${encodeURIComponent(text)}`;
    function clearTimes(label) { time.replaceChildren(new Option(label, '')); submit.disabled = true; }
    async function loadSlots() {
      const current = ++sequence;
      dateNote.textContent = '';
      clearTimes('Carregando horários…');
      message.textContent = '';
      if (professional.required && !professional.value) { clearTimes('Escolha um profissional'); return; }
      try {
        const data = await call('getBookingAvailability', { slug, date: date.value, serviceId: service.value, ...(professional.value ? { professionalId: professional.value } : {}) });
        if (current !== sequence) return;
        if (data.onlineCancellation !== undefined) showPolicy(data);
        clearTimes(data.slots?.length ? 'Escolha um horário' : 'Nenhum horário disponível');
        for (const value of data.slots || []) time.add(new Option(value, value));
        if (!data.slots?.length) dateNote.textContent = 'Sem horários livres nesta data. Escolha outro dia.';
        return true;
      } catch (err) { if (current === sequence) { clearTimes('Indisponível'); message.textContent = errorText(err); } }
    }
    box.hidden = false;
    function goToForm(target) {
      box.scrollIntoView({ block: 'start' });
      if (!form.hidden) target.focus({ preventScroll: true });
    }
    for (const id of ['hero-cta', 'preview-booking-button']) {
      document.getElementById(id).addEventListener('click', () => goToForm(service));
    }
    document.getElementById('preview-dates').hidden = true;
    // O catálogo público usa exclusivamente os preços e serviços confirmados pelo dono.
    const list = document.getElementById('preview-service-list');
    list.replaceChildren();
    function markSelection() {
      for (const row of list.children) row.setAttribute('aria-pressed', String(row.value === service.value));
    }
    try {
      const data = await call('getBookingAvailability', { slug });
      showPolicy(data);
      if (typeof data.contactPhone === 'string' && /^55\d{10,11}$/.test(data.contactPhone)) {
        businessPhone = data.contactPhone;
        businessWhatsApp = data.whatsappEnabled === true;
        const contact = document.getElementById('business-contact-link');
        contact.href = 'tel:+' + businessPhone;
        contact.textContent = '+' + businessPhone;
        document.getElementById('business-contact').hidden = false;
        if (businessWhatsApp) {
          document.getElementById('business-whatsapp-link').href = whatsappHref('Olá! Vim pelo seu site e gostaria de tirar uma dúvida.');
          document.getElementById('business-whatsapp').hidden = false;
        }
      }
      if (typeof data.publicAddress === 'string' && data.publicAddress.trim() && data.publicAddress.length <= 180) {
        document.getElementById('business-address').textContent = data.publicAddress;
        const map = new URL('https://www.google.com/maps/dir/');
        map.searchParams.set('api', '1');
        map.searchParams.set('destination', data.publicAddress);
        document.getElementById('business-map-link').href = map.href;
        document.getElementById('business-location').hidden = false;
      }
      function unavailable(text) {
        form.hidden = true;
        message.textContent = text;
        document.getElementById('hero-cta').hidden = true;
        document.querySelector('.site-nav-book').textContent = 'Ver agenda';
      }
      if (!data.enabled) return unavailable('O estabelecimento ainda não abriu a agenda online.');
      professionals = data.professionals || [];
      document.getElementById('booking-professional-field').hidden = !data.team;
      professional.required = !!data.team;
      professional.replaceChildren(new Option('Escolha quem vai atender', ''));
      for (const p of professionals) professional.add(new Option(p.name, p.id));
      if (data.team && !professionals.length) return unavailable('Nenhum profissional disponível no momento. Fale com o estabelecimento.');
      catalog = data.services;
      for (const item of catalog) {
        const price = (item.priceCents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
        service.add(new Option(`${item.name} · ${item.duration} min · ${price}`, item.id));
        const row = document.createElement('button');
        row.type = 'button';
        row.className = 'preview-service-row';
        row.value = item.id;
        row.addEventListener('click', () => {
          if (submitting || confirmed) return;
          if (service.value !== item.id) {
            service.value = item.id;
            service.dispatchEvent(new Event('change', { bubbles: true }));
          }
          goToForm(professional.required && !professional.value ? professional : date);
        });
        for (const [tag, text] of [['b', item.name], ['span', item.duration + ' min'], ['small', price]]) { const el = document.createElement(tag); el.textContent = text; row.append(el); }
        list.append(row);
      }
      date.min = data.today; date.max = data.lastDate; date.value = data.today;
      form.hidden = false;
      markSelection();
      list.parentElement.hidden = !catalog.length;
    } catch (err) { message.textContent = errorText(err); return; }
    professional.addEventListener('change', loadSlots);
    date.addEventListener('change', loadSlots);
    service.addEventListener('change', markSelection);
    service.addEventListener('change', loadSlots);
    time.addEventListener('change', () => { submit.disabled = !time.value; });
    form.addEventListener('change', () => { requestKey = crypto.randomUUID(); secret = null; });
    function validatePhone(showError) {
      const value = phone.value.trim();
      const digits = value.replace(/\D/g, '');
      const localNumber = /^[1-9]\d{9,10}$/.test(digits) && !value.startsWith('+');
      const withCountryCode = /^55[1-9]\d{9,10}$/.test(digits);
      const valid = /^\+?[\d ()-]+$/.test(value) && (localNumber || withCountryCode);
      const hint = 'Digite o telefone com DDD. Exemplo: (32) 91234-5678.';
      phone.setCustomValidity(valid ? '' : hint);
      phoneNote.textContent = valid || (!value && !showError) ? '' : hint;
      if (valid || showError) {
        if (valid) phone.removeAttribute('aria-invalid');
        else phone.setAttribute('aria-invalid', 'true');
      }
    }
    phone.addEventListener('input', () => validatePhone(false));
    phone.addEventListener('blur', () => validatePhone(!!phone.value || !!phoneNote.textContent));
    phone.addEventListener('invalid', () => validatePhone(true));
    function showConfirmation(result, chosen, professionalName) {
      const details = document.getElementById('booking-confirmation');
      const parsedDate = typeof result.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(result.date) ? Date.parse(result.date) : NaN;
      const validDate = Number.isFinite(parsedDate) && new Date(parsedDate).toISOString().slice(0, 10) === result.date;
      const validTime = typeof result.time === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(result.time);
      const code = typeof result.code === 'string' && /^[A-Z0-9]{1,24}$/.test(result.code) ? result.code : '';
      const when = validDate && validTime ? `${result.date.split('-').reverse().join('/')} às ${result.time} (horário de Brasília)` : 'Não informado';
      const serviceText = chosen?.name ? chosen.name + (professionalName ? ' · ' + professionalName : '') : 'Não informado';
      document.getElementById('booking-confirmed-service').textContent = serviceText;
      document.getElementById('booking-confirmed-when').textContent = when;
      document.getElementById('booking-confirmed-code').textContent = code || 'Não informado';

      if (businessPhone) {
        const contact = document.getElementById('booking-confirmed-contact');
        if (businessWhatsApp) {
          contact.href = whatsappHref(code
            ? `Olá! Gostaria de falar sobre minha reserva de código ${code}.`
            : 'Olá! Gostaria de falar sobre minha reserva.');
          contact.target = '_blank';
          contact.rel = 'noopener noreferrer';
          contact.textContent = 'Falar pelo WhatsApp';
        } else {
          contact.href = 'tel:+' + businessPhone;
          contact.textContent = 'Ligar para o estabelecimento';
        }
        contact.hidden = false;
        document.getElementById('business-contact').hidden = true;
        document.getElementById('business-whatsapp').hidden = true;
      }

      const confirmation = [
        'Reserva confirmada!', site?.name, `Serviço: ${serviceText}`, `Quando: ${when}`,
        `Código: ${code || 'Não informado'}`
      ].filter(Boolean).join('\n');
      const copyStatus = document.getElementById('booking-copy-status');
      document.getElementById('booking-copy-confirmation').addEventListener('click', async () => {
        try { await navigator.clipboard.writeText(confirmation); copyStatus.textContent = 'Confirmação copiada.'; }
        catch (_) { copyStatus.textContent = 'Não foi possível copiar automaticamente. Selecione e copie os dados acima.'; }
      });
      if (secret && /^[a-f0-9]{64}$/.test(result.bookingId)) {
        const link = location.origin+'/reserva.html#'+[slug,result.bookingId,secret].join('.');
        document.getElementById('private-link').hidden=false;
        document.getElementById('open-reservation').onclick=()=>location.assign(link);
        document.getElementById('copy-reservation').onclick=async()=>{
          try { await navigator.clipboard.writeText(link); copyStatus.textContent='Link privado copiado.'; }
          catch { copyStatus.textContent='Não foi possível copiar. Use Salvar link.'; }
        };
        document.getElementById('save-reservation').onclick=()=>{
          const a=document.createElement('a');
          a.download='minha-reserva.txt';
          a.href=URL.createObjectURL(new Blob([link],{type:'text/plain'}));
          a.click();
          setTimeout(()=>URL.revokeObjectURL(a.href),30000);
        };
      }
      form.hidden = true;
      preview.classList.add('booking-complete');
      details.hidden = false;
      message.textContent = 'Reserva confirmada!';
      message.focus();
    }
    form.addEventListener('submit', async event => {
      event.preventDefault();
      validatePhone(true);
      if (submitting || confirmed || !form.reportValidity() || !time.value) return;
      const chosen = catalog.find(s => s.id === service.value);
      const professionalName = professionals.find(p => p.id === professional.value)?.name;
      submitting = true;
      fields.disabled = true; message.textContent = 'Confirmando sua reserva…';
      try {
        const management = {};
        if (crypto.subtle) {
          secret ||= hex(crypto.getRandomValues(new Uint8Array(32)));
          management.managementHash = hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(secret))));
        }
        const result = await call('createBooking', { ...management, ...policy, slug, date: date.value, time: time.value, serviceId: service.value, ...(professional.value ? { professionalId: professional.value } : {}), name: document.getElementById('booking-name').value, phone: phone.value, consent: document.getElementById('booking-consent').checked, requestKey });
        if (result?.status === 'cancelled') {
          confirmed = true;
          preview.classList.add('booking-complete');
          form.hidden = true;
          message.textContent = 'Esta reserva foi cancelada. Recarregue a página para reservar novamente.';
          message.focus();
          return;
        }
        if (result?.status !== 'confirmed') {
          message.textContent = 'Não recebemos a confirmação. Tente novamente com os mesmos dados.';
          fields.disabled = false;
          return;
        }
        confirmed = true;
        showConfirmation(result, chosen, professionalName);
      } catch (err) {
        if (err.code === 'functions/already-exists') {
          const refreshed = await loadSlots();
          if (refreshed) message.textContent = 'Esse horário não está mais disponível. Atualizamos a lista; escolha outro horário ou dia. Seus dados foram mantidos.';
        } else message.textContent = errorText(err);
        fields.disabled = false;
      } finally { submitting = false; }
    });
    await loadSlots();
  };
})();
