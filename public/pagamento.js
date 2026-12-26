(async function () {
  const $ = s => document.querySelector(s);
  function say(text, anchor, reveal = true) {
    const message = $('#payment-message');
    if (anchor) anchor.before(message);
    message.textContent = text;
    if (reveal) message.scrollIntoView?.({ block: 'nearest' });
  }
  const siteId = new URLSearchParams(location.search).get('site');
  if (!siteId || !/^[A-Za-z0-9_-]{6,128}$/.test(siteId)) { $('#payment-site').textContent = 'Selecione um site em Meus sites.'; return; }
  if (!AF.ready || AF.mode !== 'blaze') { $('#payment-site').textContent = 'Pagamento indisponível neste ambiente.'; return; }
  try {
    const user = await AF.requireUser();
    const snap = await AF.db.collection('sites').doc(siteId).get();
    if (!snap.exists || snap.data().ownerUid !== user.uid) throw new Error('Site não encontrado na sua conta.');
    $('#payment-site').textContent = snap.data().name || 'Seu site';
    if (snap.data().testPublication) { say('Sites de teste não têm cobrança. Volte a Meus sites.'); return; }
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

    $('#payment-options').hidden = false;
    let busy = false;
    const buttons = [$('#pay-recurring'), $('#pay-manual')];
    async function pay(billingMode) {
      if (busy) return;
      if (!$('#accept-terms').checked) { $('#accept-terms').focus(); say('Leia e aceite os termos antes de continuar.', $('.consent')); return; }
      busy = true; buttons.forEach(b => { b.disabled = true; }); say('Preparando seu pagamento…', billingMode === 'manual' ? buttons[1] : buttons[0], false);
      try {
        await user.reload(); await user.getIdToken(true);
        if (!user.emailVerified) throw new Error('Confirme seu e-mail antes de pagar. Você pode reenviar a confirmação em Meus sites.');
        const result = (await AF.functions.httpsCallable('createSubscription')({ siteId, billingMode, acceptance: { accepted: true, version: $('#accept-terms').dataset.version } })).data;
        if (result.processing) { say('Estamos confirmando a criação do checkout. Aguarde alguns instantes antes de tentar novamente.'); return; }
        if (!/^https:\/\/([a-z0-9-]+\.)*mercadopago\.com(\.[a-z]{2})?\//i.test(result.initPoint || '')) throw new Error('Não foi possível abrir um endereço de pagamento válido.');
        try { sessionStorage.setItem('af-checkout-site', siteId); } catch {}
        AF.navigate(result.initPoint);
      } catch (err) { say(['functions/internal','functions/unavailable','functions/deadline-exceeded','auth/network-request-failed'].includes(err.code) ? 'Não conseguimos abrir o pagamento. Confira a conexão e consulte Meus sites antes de tentar de novo.' : err.message || 'Não foi possível preparar o pagamento.'); }
      finally { busy = false; buttons.forEach(b => { b.disabled = false; }); }
    }
    $('#pay-recurring').addEventListener('click', () => pay('recurring'));
    $('#pay-manual').addEventListener('click', () => pay('manual'));
  } catch (err) { $('#payment-site').textContent = 'Não foi possível carregar o site.'; say(err.code ? 'Confira sua conexão e tente novamente.' : err.message); }
})();
