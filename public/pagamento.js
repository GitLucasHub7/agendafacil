(async function () {
  const $ = s => document.querySelector(s);
  function say(text, anchor, {reveal = true, kind = 'warning'} = {}) {
    const message = $('#payment-message');
    if (anchor) anchor.before(message);
    message.dataset.kind = kind;
    message.textContent = text;
    if (reveal) message.scrollIntoView?.({ block: 'nearest' });
  }
  function unavailable(text, detail) {
    $('#payment-title').textContent = 'Pagamento indisponível';
    $('#payment-site').textContent = text;
    $('#return-panel').hidden = false;
    if (detail) say(detail);
  }
  const siteId = new URLSearchParams(location.search).get('site');
  if (!siteId || !/^[A-Za-z0-9_-]{6,128}$/.test(siteId)) return unavailable('Selecione um site em Meus sites.');
  if (!AF.ready || AF.mode !== 'blaze') return unavailable('Pagamento indisponível neste ambiente.');
  try {
    const user = await AF.requireUser();
    const snap = await AF.db.collection('sites').doc(siteId).get();
    if (!snap.exists || snap.data().ownerUid !== user.uid) throw new Error('Site não encontrado na sua conta.');
    $('#payment-site').textContent = snap.data().name || 'Seu site';
    if (snap.data().testPublication) {
      $('#payment-title').textContent = 'Site de teste';
      $('#return-panel').hidden = false;
      say('Sites de teste não têm cobrança.', null, {kind:'info'});
      return;
    }
    // Records are owner-readable; the server, never this page, creates acceptance timestamps.
    if (snap.data().subscriptionId) {
      try {
        const subscription = await AF.db.collection('subscriptions').doc(snap.data().subscriptionId).get();
        for (const entry of Object.values(subscription.data()?.contractAcceptances || {})) {
          const p = document.createElement('p'), a = document.createElement('a');
          p.textContent = 'Aceite registrado em ' + new Date(entry.acceptedAtMs).toLocaleString('pt-BR') + ' — ' + (entry.billingMode === 'manual' ? 'Pagamento de um mês' : 'Assinatura recorrente') + '. ';
          if (/^\/legal\/termos-[a-f0-9]{16}\.html$/.test(entry.url)) { a.href=entry.url; a.textContent='Consultar termos aceitos'; p.append(a); }
          $('#contract-history').append(p);
        }
      } catch { $('#contract-history').textContent='Não foi possível consultar o histórico da contratação agora.'; }
    }

    $('#history-details').hidden = !$('#contract-history').textContent;
    $('.payment-price').hidden = false;
    $('#checkout-content').hidden = false;
    $('#payment-options').hidden = false;
    const consent = $('#accept-terms');
    consent.addEventListener('change', () => {
      if (consent.checked && consent.hasAttribute('aria-invalid')) {
        consent.removeAttribute('aria-invalid');
        consent.removeAttribute('aria-describedby');
        say('', null, {reveal:false});
      }
    });
    let busy = false;
    const buttons = [$('#pay-recurring'), $('#pay-manual')];
    async function pay(billingMode) {
      if (busy) return;
      if (!consent.checked) {
        say('Leia e aceite os termos antes de continuar.', $('.consent'));
        consent.setAttribute('aria-invalid', 'true');
        consent.setAttribute('aria-describedby', 'payment-message');
        consent.focus();
        return;
      }
      busy = true; buttons.forEach(b => { b.disabled = true; }); say('Preparando seu pagamento…', billingMode === 'manual' ? buttons[1] : buttons[0], {reveal:false, kind:'info'});
      try {
        await user.reload(); await user.getIdToken(true);
        if (!user.emailVerified) throw new Error('Confirme seu e-mail antes de pagar. Você pode reenviar a confirmação em Meus sites.');
        const result = (await AF.functions.httpsCallable('createSubscription')({ siteId, billingMode, acceptance: { accepted: true, version: $('#accept-terms').dataset.version } })).data;
        if (result.processing) { say('Estamos confirmando a criação do checkout. Aguarde alguns instantes antes de tentar novamente.', null, {kind:'info'}); return; }
        if (!/^https:\/\/([a-z0-9-]+\.)*mercadopago\.com(\.[a-z]{2})?\//i.test(result.initPoint || '')) throw new Error('Não foi possível abrir um endereço de pagamento válido.');
        try { sessionStorage.setItem('af-checkout-site', siteId); } catch {}
        AF.navigate(result.initPoint);
      } catch (err) { say(['functions/internal','functions/unavailable','functions/deadline-exceeded','auth/network-request-failed'].includes(err.code) ? 'Não conseguimos abrir o pagamento. Confira a conexão e consulte Meus sites antes de tentar de novo.' : err.message || 'Não foi possível preparar o pagamento.'); }
      finally { busy = false; buttons.forEach(b => { b.disabled = false; }); }
    }
    $('#pay-recurring').addEventListener('click', () => pay('recurring'));
    $('#pay-manual').addEventListener('click', () => pay('manual'));
  } catch (err) { unavailable('Não foi possível carregar o site.', err.code ? 'Confira sua conexão e tente novamente.' : err.message); }
})();
