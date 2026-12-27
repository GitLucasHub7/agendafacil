// Painel do cliente: sites do usuário + estado REAL da assinatura de cada um (vindo do servidor).
// O navegador só apresenta o estado e chama as Functions; nunca confirma pagamento nem publica nada.
(async function () {
  const $ = (s) => document.querySelector(s);
  const R = window.AgendaFacilRender;
  const list = $("#site-list");
  const CHECKOUT_URL = /^https:\/\/([a-z0-9-]+\.)*mercadopago\.com(\.[a-z]{2})?\//i;
  let sites = [];
  let subs = new Map();
  const loaded = { sites: false, subs: false };
  const spark = AF.mode === "spark";
  let canPublishTest = false;
  const testActionsInFlight = new Set();
  const paymentChecks = new Map();
  let checkoutSite = null;
  const lookupError = 'Não foi possível consultar o pagamento. Se já pagou, não pague de novo. Tente atualizar em instantes.';

  function pendingMessage(mode, hint) {
    if (hint === 'rejected') return mode === 'manual'
      ? 'Tentativa recusada. Confira os dados no Mercado Pago antes de escolher outra forma de pagamento.'
      : 'Tentativa recusada. Confira o cartão e as próximas tentativas no Mercado Pago antes de assinar novamente.';
    if (hint === 'boleto') return 'Boleto aguardando compensação. Se já pagou, aguarde a confirmação. Não pague novamente.';
    if (hint === 'pix') return 'Pix aguardando confirmação. Se já transferiu, não faça outro Pix.';
    if (hint === 'card') return 'Cartão em análise. Aguarde a confirmação antes de tentar de novo.';
    if (mode === 'manual') return 'Um mês sem renovação automática. Se pagou por boleto, aguarde a compensação. Se já pagou, não pague novamente.';
    if (mode === 'recurring') return 'Assinatura com cartão. Aguardando a confirmação do primeiro pagamento. Não assine de novo se já confirmou.';
    return 'Aguardando confirmação do Mercado Pago. Se já pagou, não pague novamente.';
  }

  async function refreshPayment(id) {
    if (paymentChecks.get(id)?.busy) return;
    const check = { busy: true, text: 'Consultando o pagamento…' };
    paymentChecks.set(id, check);
    const update = () => {
      const box = document.getElementById('payment-check-' + id);
      if (!box) return;
      box.textContent = check.text;
      box.classList.toggle('error', !!check.error);
      box.closest('.site-card').querySelector('.refresh-payment').disabled = check.busy;
    };
    update();
    try {
      const { data } = await AF.functions.httpsCallable('syncSubscription')({ siteId: id });
      if (!data?.status) throw Error();
      check.error = data.paymentHint === 'rejected';
      check.text = data.status === 'pending'
        ? pendingMessage(subs.get(data.subscriptionId)?.billingMode, data.paymentHint)
        : data.status === 'active' ? 'Pagamento confirmado. Atualizando o site…' : 'Confira a situação atual do site no painel.';
    } catch (err) {
      check.error = true;
      check.text = err.code === 'functions/resource-exhausted'
        ? 'Aguarde alguns segundos antes de atualizar novamente. Se já pagou, não pague de novo.' : lookupError;
    } finally {
      check.busy = false;
      update();
    }
  }

  function say(text) {
    const el = $("#panel-message");
    el.textContent = text;
    el.hidden = !text;
    if (text) el.scrollIntoView?.({block:'nearest'});
  }

  function el(tag, props, children) {
    const node = document.createElement(tag);
    if (props) for (const [k, v] of Object.entries(props)) {
      if (k === "text") node.textContent = v;
      else if (k === "class") node.className = v;
      else node.setAttribute(k, v);
    }
    for (const child of children || []) node.append(child);
    return node;
  }

  const dateOf = (ms) => (typeof ms === "number" ? new Date(ms).toLocaleDateString("pt-BR") : "—");
  const REASONS = {
    manual_expired: 'fim do período pago; renove para voltar ao ar',
    grace_expired: "falta de pagamento (a carência de 7 dias terminou)",
    payment_failed: "falta de pagamento (o Mercado Pago encerrou as tentativas)",
    refund: "estorno do pagamento",
    chargeback: "contestação do pagamento",
  };

  // Estado exibido = o que o servidor gravou (site + assinatura). Nada é inferido no navegador.
  function describe(site, sub) {
    const now = Date.now();
    const status = sub ? sub.status : "none";
    if (!sub || status === "none") return { label: "Rascunho", css: "", note: spark ? "Rascunho salvo na sua conta. Publicar exige Cloud Functions (plano Blaze)." : "Ainda sem assinatura.", kind: "draft" };
    if (status === "pending") return { label: "Aguardando pagamento", css: "pending", note: pendingMessage(sub.billingMode), kind: "pending" };
    if (status === 'active' && sub.billingMode === 'manual') return { label: 'Período pago', css: 'published', note: 'Pago até ' + dateOf(sub.currentPeriodEnd) + '. Sem renovação automática. Após o vencimento, pague um novo período pelo painel.', kind: 'manual_active' };
    if (status === "active") return { label: "Assinatura ativa", css: "published", note: `Paga até ${dateOf(sub.currentPeriodEnd)}. Próxima cobrança: ${dateOf(sub.nextPaymentDate || sub.currentPeriodEnd)}. Renovação automática pelo Mercado Pago.`, kind: "active" };
    if (status === "past_due") return { label: "Pagamento em atraso", css: "pending", note: `O Mercado Pago está tentando cobrar de novo. Seu site continua no ar até ${dateOf(sub.accessUntil)}; depois disso é suspenso.`, kind: "past_due" };
    if (status === "suspended") return { label: "Suspenso", css: "", note: `Motivo: ${REASONS[sub.statusReason] || "pagamento"}. Seus dados estão guardados; o site volta ao ar quando o pagamento for confirmado.`, kind: "suspended" };
    if (status === "cancelled") {
      const still = typeof sub.accessUntil === "number" && sub.accessUntil > now && site.published;
      return { label: still ? "Cancelada (no ar até o fim do período)" : "Cancelada", css: "", note: still ? `Seu site continua no ar até ${dateOf(sub.accessUntil)}.` : "Seus dados estão guardados. Você pode assinar de novo quando quiser.", kind: still ? "cancelled_active" : "cancelled" };
    }
    return { label: status, css: "", note: "", kind: "other" };
  }

  function decide(dialog, choice, fallback) {
    if (!dialog.showModal) return Promise.resolve(fallback());
    return new Promise(resolve=>{
      dialog.returnValue='';
      dialog.addEventListener('close',()=>resolve(dialog.returnValue===choice),{once:true});
      dialog.showModal();
    });
  }
  const cancelling = new Set();
  async function call(name, data, okMessage) {
    try {
      const result = await AF.functions.httpsCallable(name)(data);
      if (okMessage) say(okMessage);
      return result.data;
    } catch (err) {
      console.error(err);
      say(err && err.message && err.code !== "functions/internal" ? err.message : "Não foi possível concluir agora. Tente de novo em instantes.");
      return null;
    }
  }

  async function subscribe(siteId) {
    AF.navigate('pagamento.html?site=' + encodeURIComponent(siteId));
  }

  function button(text, handler, secondary) {
    const b = el("button", { class: "btn" + (secondary ? " secondary" : ""), type: "button", text });
    b.addEventListener("click", handler);
    return b;
  }

  const setupCache = new Map();
  function onboarding(id, publicUrl, paid, confirmed) {
    const section = el('details',{class:'site-next-step','aria-label':'Preparar seu atendimento'});
    const title = el('summary',{text:'Conferindo a agenda…'});
    const steps = el('ul',{class:'setup-list','aria-live':'polite'});
    const hint = el('p',{text:'Para abrir a agenda, ative Receber agendamentos online e salve.'});
    const link = el('a',{class:'btn secondary',href:'agenda.html?site='+encodeURIComponent(id)+'#configuracoes',text:'Configurar agenda'});
    const key = 'af-share:'+publicUrl;
    const check = el('input',{type:'checkbox'});
    try { check.checked = localStorage.getItem(key)==='yes'; } catch {}
    check.onchange=()=>{try {localStorage.setItem(key,check.checked?'yes':'no');}catch{}};
    const shared = el('label',{class:'share-check'},[check,el('span',{text:'Já divulguei o link (lembrete neste aparelho)'})]);
    function row(yes,text) {
      steps.append(el('li',{class:yes?'ready':'todo',text:(yes?'✓ ':'Pendente · ')+text}));
    }
    const refresh=button('Atualizar situação',()=>load(true),true);
    async function load(force=false) {
      let priority=2;
      refresh.disabled=true;
      steps.replaceChildren();
      row(true,'Site publicado');
      if (paid) row(true,'Pagamento confirmado');
      try {
        if(force || !setupCache.has(id)) setupCache.set(id, AF.functions.httpsCallable('manageBookings')({action:'setupStatus',siteId:id}));
        const {data}=await setupCache.get(id);
        if(typeof data?.enabled!=='boolean') throw Error();
        row(data.services,'Serviços cadastrados');
        row(data.days,'Dias de atendimento definidos');
        row(data.contact,'Telefone de contato');
        row(data.enabled,'Reservas ativadas');
        const ready=data.enabled && data.services && data.days && data.contact;
        if (ready) priority=0;
        else if (!data.enabled) priority=1;
        section.open=!ready;
        title.textContent=ready?'Sua agenda está aberta':'Seu site está no ar. Confira a agenda.';
        hint.textContent=ready?'Confira os horários no site antes de divulgar o link.':'Revise os itens pendentes, ative Receber agendamentos online e salve.';
      } catch {
        setupCache.delete(id);
        section.open=true;
        title.textContent='Confira a configuração da agenda';
        hint.textContent='Não foi possível conferir a agenda. Veja Receber agendamentos online em Configurar agenda.';
      } finally {
        refresh.disabled=false;
        if (list.contains(section)) {
          section.closest('.site-card').dataset.priority = priority;
          orderCards();
        }
      }
    }
    section.append(title,steps,hint);
    if (!confirmed) section.append(link);
    section.append(refresh,shared);
    load();
    return section;
  }

  function primaryActions(id) {
    const primary = el("div", { class: "site-actions site-primary" });
    if (!spark) primary.append(el("a", { class: "btn", href: "agenda.html?site=" + encodeURIComponent(id), text: "Ver reservas" }));
    return primary;
  }

  function card(id, site) {
    if (site.testPublication) return testCard(id, site);
    const sub = site.subscriptionId ? subs.get(site.subscriptionId) : null;
    const info = describe(site, sub);
    const primary = primaryActions(id);
    const actions = el("div", { class: "site-actions" });
    const tools = el('div', {class:'site-actions site-tools'});
    const edit = () => el("a", { class: "btn secondary", href: `editor.html?site=${encodeURIComponent(id)}`, text: "Continuar editando" });

    const confirmed = site.published && typeof site.publishedSlug === 'string' &&
      ['active', 'manual_active'].includes(info.kind) && (checkoutSite === id || paymentChecks.has(id));
    let publicUrl = null;
    if (site.published && typeof site.publishedSlug === "string") {
      const path = `/s/${encodeURIComponent(site.publishedSlug)}`;
      publicUrl = `${location.origin}${path}`;
      tools.append(button("Copiar link", async () => {
        try { await navigator.clipboard.writeText(publicUrl); say("Link copiado."); } catch { say(publicUrl); }
      }, true));
      primary.append(el("a", { class: "btn secondary", href: `editor.html?site=${encodeURIComponent(id)}`, text: site.publishedHash && site.publishedHash !== site.contentHash ? "Editar site (há alterações não publicadas)" : "Editar site" }));
      primary.append(el("a", { class: "btn secondary", href: path, target: "_blank", rel: "noopener", text: "Abrir site" }));
    }
    if (info.kind === "draft") {
      if (!publicUrl) primary.append(edit());
      if (canPublishTest && !site.published && !site.subscriptionId && !site.slugClaim && site.paymentStatus === "unpaid") {
        const start = button("Publicar site de teste", () => runTestAction(id, "publish", start), true);
        start.disabled = testActionsInFlight.has(id);
        actions.append(start);
      }
      tools.append(button("Excluir rascunho", () => removeDraft(id, site), true));
    } else if (spark) {
      // Sem Cloud Functions não há como assinar, sincronizar ou cancelar: só mostramos o que funciona.
      if (!site.published) primary.append(edit());
    } else {
    if (info.kind === "pending") {
      actions.append(button('Escolher pagamento', () => subscribe(id)));
      const refresh = button("Já paguei — atualizar", () => refreshPayment(id), true);
      refresh.classList.add('refresh-payment');
      refresh.disabled = !!paymentChecks.get(id)?.busy;
      actions.prepend(refresh);
      if (!publicUrl) primary.append(edit());
    }
    const recurring = sub?.billingMode !== 'manual';
    const stillAuthorized = recurring && sub?.mpStatus==='authorized' && !sub.requestedCancel;
    if (recurring && (['active','past_due'].includes(info.kind) || stillAuthorized)) {
      const manage = el('div', {class:'site-management'});
      if (info.kind==='suspended') {
        manage.append(el('p',{text:'O site está suspenso, mas ainda há uma autorização de renovação. Confira antes de assinar novamente.'}));
      }
      const stop=button('Cancelar assinatura',async()=>{
        if (cancelling.has(id)) return;
        const until=info.kind==='active' && sub.currentPeriodEnd
          ? 'Seu site continua no ar até '+dateOf(sub.currentPeriodEnd)+'.'
          : 'Confira o acesso no painel após o cancelamento.';
        $('#stop-site').textContent=site.name;
        $('#stop-until').textContent=until;
        if (!await decide($('#stop-dialog'),'stop',()=>window.confirm('Cancelar a assinatura de '+site.name+'? O site continua no ar até o fim do período já pago.'))) return;
        cancelling.add(id);stop.disabled=true;
        try {
          const result=await call('cancelSubscription',{siteId:id});
          if (result) say(result.status==='cancelled' ? 'Renovação cancelada. '+(result.published && result.accessUntil?'Acesso até '+dateOf(result.accessUntil)+'.':'Confira a situação do site abaixo.') : 'Cancelamento ainda não confirmado. Confira o status antes de tentar novamente.');
        } finally { cancelling.delete(id); stop.disabled=false; }
      },true);
      stop.disabled=cancelling.has(id);
      manage.append(stop);
      tools.append(manage);
    }
    if (sub && info.kind!=='draft') {
      tools.append(el('a',{class:'btn secondary',href:'chamados.html?novo=1&reembolso='+encodeURIComponent(id),text:'Solicitar reembolso'}));
    }
    if (info.kind === "suspended") {
      actions.append(button("Atualizar status", async () => { await call("syncSubscription", { siteId: id }, "Status atualizado."); }));
      if (!stillAuthorized) actions.append(button("Assinar de novo", () => subscribe(id), true));
      if (!publicUrl) primary.append(edit());
    }
    if (info.kind === "cancelled" || info.kind === "cancelled_active") {
      actions.append(button("Assinar de novo", () => subscribe(id)));
      if (!site.published) primary.append(edit());
    }
    }

    const check = paymentChecks.get(id);
    return el("article", { class: "site-card", id: 'site-card-' + id }, [
      el("span", { class: `badge ${info.css}`, text: info.label }),
      el("h2", { text: typeof site.name === "string" && site.name ? site.name : "Sem nome" }),
      ...(confirmed ? [el('section',{class:'payment-confirmed'},[
        el('strong',{role:'status',text:'Pagamento confirmado! Seu site está no ar.'}),
        el('p',{text:'Confira seus horários e ative as reservas se a agenda ainda estiver fechada.'}),
        el('a',{class:'btn',href:'agenda.html?site='+encodeURIComponent(id)+'#configuracoes',text:'Configurar minha agenda'})
      ])] : []),
      el('small',{class:'site-segment',text:R.getSegment(site).label.toLocaleLowerCase('pt-BR')}),
      primary,
      ...(!publicUrl ? [el('small',{text:'Ainda não publicado. Sugestão de endereço /s/'+R.slugify(site.name)})] : []),
      info.kind === 'pending'
        ? el('p', { id:'payment-check-' + id, class:'auth-message payment-feedback' + (check?.error ? ' error' : ''), role:'status', text:check?.text || info.note })
        : el("small", { text: info.note }),
      ...(publicUrl && !spark ? [onboarding(id, publicUrl, ['active','manual_active','cancelled_active'].includes(info.kind), confirmed)] : []),
      actions,
      el('details',{class:'site-options',...(info.kind==='suspended' && tools.querySelector('.site-management') ? {open:''} : {})},[
        el('summary',{text:sub && info.kind!=='draft' && !spark ? 'Configurações e pagamentos' : 'Configurações do site'}),
        ...(publicUrl ? [el('a',{class:'site-url',href:publicUrl,target:'_blank',rel:'noopener',text:publicUrl})] : []),
        el("small", { text: `Atualizado: ${site.updatedAt && site.updatedAt.toDate ? site.updatedAt.toDate().toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : "—"}` }),
        tools,
      ]),
    ]);
  }

  async function runTestAction(siteId, action, control) {
    if (testActionsInFlight.has(siteId)) return;
    const notice = action === "publish"
      ? "Publicar este rascunho por 7 dias sem cobrança? Quem tiver o link pode abrir. Use somente dados fictícios."
      : "Tirar este site de teste do ar agora? O histórico será mantido.";
    if (!window.confirm(notice)) return;
    testActionsInFlight.add(siteId);
    control.disabled = true;
    try {
      await call("manageTestPublication", { siteId, action },
        action === "publish" ? "Site de teste publicado por 7 dias, sem cobrança." : "Site de teste retirado do ar.");
    } finally {
      testActionsInFlight.delete(siteId);
      control.disabled = false;
    }
  }

  function testCard(id, site) {
    const test = site.testPublication;
    const active = !test.ended && site.published && test.expiresAtMs > Date.now();
    const expiry = new Date(test.expiresAtMs).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" });
    const primary = primaryActions(id);
    const actions = el("div", { class: "site-actions" });
    if (active) {
      const link = "/s/" + encodeURIComponent(test.slug);
      actions.append(button("Copiar link de teste", async () => {
        const url = location.origin + link;
        try { await navigator.clipboard.writeText(url); say("Link de teste copiado."); } catch { say(url); }
      }, true));
      primary.append(el("a", { class: "btn secondary", href: "editor.html?site=" + encodeURIComponent(id), text: "Editar site de teste" }));
      primary.append(el("a", { class: "btn secondary", href: link, target: "_blank", rel: "noopener", text: "Abrir site de teste" }));
    }
    if (canPublishTest && active) {
      const stop = button("Encerrar teste", () => runTestAction(id, "stop", stop), true);
      stop.disabled = testActionsInFlight.has(id);
      actions.append(stop);
    }
    return el("article", { class: "site-card" }, [
      el("span", { class: "badge" + (active ? " published" : ""), text: active ? "Site de teste · sem cobrança" : "Teste encerrado" }),
      el("h2", { text: site.name || "Sem nome" }),
      primary,
      el("small", { text: active ? "Disponível até " + expiry + " (Brasília). Quem tiver o link pode abrir. Use só dados fictícios." : "Fora do ar. O histórico é mantido. Para testar novamente, crie outro rascunho." }),
      ...(active ? [el('details',{class:'site-options'},[el('summary',{text:'Configurações do teste'}),actions])] : []),
    ]);
  }

  async function removeDraft(id, site) {
    if (!window.confirm(`Excluir o rascunho "${site.name}"? Essa ação não pode ser desfeita.`)) return;
    try {
      await window.AgendaFacilStore.deleteDraft({ db: AF.db, siteId: id });
      say("Rascunho excluído.");
    } catch (err) {
      console.error(err);
      say(err && err.code === "permission-denied" ? "Este site não pode ser excluído aqui (está publicado ou tem assinatura)." : "Não foi possível excluir o rascunho agora.");
    }
  }

  // Plano Spark: sem Functions, a exclusão da conta é feita aqui, pelo próprio usuário (apaga os rascunhos e a conta).
  async function deleteAccountDirect(typed, user) {
    if (typed !== "EXCLUIR") return say("Digite EXCLUIR para confirmar a exclusão da conta.");
    if (sites.some((s) => s.data.published || s.data.subscriptionId)) return say("Há site publicado ou com assinatura. Encerre-os antes (exige o plano Blaze).");
    try {
      for (const s of sites) await window.AgendaFacilStore.deleteDraft({ db: AF.db, siteId: s.id });
      await user.delete();
      AF.go("login.html");
    } catch (err) {
      console.error(err);
      say(err && err.code === "auth/requires-recent-login" ? "Por segurança, saia, entre novamente e tente excluir a conta de novo." : "Não foi possível excluir a conta agora. Seus rascunhos podem já ter sido apagados; tente de novo.");
    }
  }

  let teamsPending = !spark;
  function arrangeTeams() {
    const section = $('#my-teams');
    const onlyStaff = loaded.sites && !sites.length && !!section.querySelector('a');
    $('#plan-notice').hidden = onlyStaff || (!sites.length && (teamsPending || !loaded.sites));
    $('#empty-state').hidden = teamsPending || !loaded.sites || !!sites.length || onlyStaff;
    const top = $('.panel-top');
    top.querySelector('h2').hidden = onlyStaff;
    top.classList.toggle('staff-secondary', onlyStaff);
    $('#new-site').textContent = onlyStaff ? 'Criar meu próprio site' : '+ Novo site';
    if (onlyStaff) top.before(section);
    else $('#empty-state').after(section);
  }

  // Reuse the setup checks already made by each card. Keep checkout feedback first.
  function orderCards() {
    const rank = item => checkoutSite && item.id === 'site-card-' + checkoutSite ? -1 : Number(item.dataset.priority);
    const ordered = Array.from(list.children).sort((a,b) =>
      rank(a) - rank(b) || Number(a.dataset.recency) - Number(b.dataset.recency));
    const focused = document.activeElement;
    ordered.forEach((item,i) => {
      if (list.children[i] !== item) list.insertBefore(item,list.children[i]);
    });
    if (list.contains(focused) && document.activeElement !== focused) focused.focus({preventScroll:true});
  }

  function render() {
    if (!(loaded.sites && loaded.subs)) return;
    $("#loading-state").hidden = true;
    list.replaceChildren();
    const sorted = [...sites].sort((a, b) =>
      (b.data.updatedAt?.toMillis?.() || 0) - (a.data.updatedAt?.toMillis?.() || 0));
    sorted.forEach(({id,data},i) => {
      const item = card(id,data);
      const draft = !data.published && !data.testPublication && !data.subscriptionId &&
        (!data.subscriptionStatus || data.subscriptionStatus === 'none');
      item.dataset.priority = data.published && !data.testPublication ? 1 : draft ? 3 : 2;
      item.dataset.recency = i;
      list.append(item);
    });
    orderCards();
    arrangeTeams();
  }

  if (!AF.ready) {
    $("#loading-state").hidden = true;
    say("O Firebase não iniciou: " + (AF.initError || "confira public/firebase-config.js") + ".");
    return;
  }

  const user = await AF.requireUser(); // sem sessão, redireciona para o login
  $("#user-email").textContent = user.email || "";
  const firstName = user.displayName?.trim().split(/\s+/)[0];
  if (firstName) $('#welcome-title').textContent = 'Olá, ' + firstName + '!';
  const supportLink = $('#support-link');
  if (!spark && supportLink) {
    let last = 0, updates = [];
    function showReplies() {
      const unread = updates.some(({id,at}) => {
        try { return Number(localStorage.getItem('af-read:'+user.uid+':'+id)) < at; }
        catch { return true; }
      });
      supportLink.classList.toggle('unread',unread);
      supportLink.textContent = unread ? 'Nova resposta do suporte · Acompanhar solicitações' : 'Acompanhar solicitações';
      $('#quick-help').textContent = unread ? 'Ajuda · Nova resposta' : 'Ajuda';
    }
    async function checkReplies() {
      if (document.hidden || Date.now() - last < 30000) return;
      last = Date.now();
      try {
        const {data} = await AF.functions.httpsCallable('manageSupport')({action:'updates'});
        updates = data.updates || [];
        showReplies();
      } catch { /* O acesso aos chamados continua disponível mesmo sem o aviso. */ }
    }
    checkReplies();
    document.addEventListener('visibilitychange',checkReplies);
    window.addEventListener('pageshow',checkReplies);
    window.addEventListener('storage',e=>{
      if (e.key?.startsWith('af-read:'+user.uid+':')) showReplies();
    });
  }
  $("#logout-button").addEventListener("click", () => AF.signOut());

  async function loadTestPermission() {
    if (spark || !user.emailVerified) return;
    try {
      const { data } = await AF.functions.httpsCallable("manageTestPublication")({ action: "status" });
      if (data?.allowed === true) { canPublishTest = true; render(); }
    } catch { /* Opcional: não interfere no painel nem no pagamento normais. */ }
  }
  void loadTestPermission();
  function updateVerifyBanner() {
    $("#verify-banner").hidden = user.emailVerified;
    $("#verify-email").textContent = user.email || "";
  }
  updateVerifyBanner();
  $("#resend-verification").addEventListener("click", async () => {
    try {
      await user.sendEmailVerification();
      say("E-mail de confirmação reenviado. Confira a caixa de entrada e o spam.");
    } catch (err) {
      say(AF.mapAuthError(err));
    }
  });
  $("#check-verification").addEventListener("click", async () => {
    try {
      await user.reload();
      await user.getIdToken(true); // atualiza o claim email_verified usado pelas Cloud Functions
      updateVerifyBanner();
      void loadTestPermission();
      say(user.emailVerified ? "E-mail confirmado!" : "Ainda não confirmado. Clique no link do e-mail e tente de novo.");
    } catch (err) {
      say(AF.mapAuthError(err));
    }
  });

  const onError = (err) => {
    console.error(err);
    $("#loading-state").hidden = true;
    say("Não foi possível carregar seus sites agora. Tente recarregar a página.");
  };
  if (!spark) {
    AF.functions.httpsCallable('manageBookings')({ action: 'myTeams' }).then(result => {
      const teams = result.data.teams || [];
      $('#my-teams').hidden = !teams.length;
      for (const team of teams) {
        const card = el('article', { class: 'team-link-card' });
        card.append(el('h3', { text: team.name }));
        if (team.professionalName) card.append(el('p', { text: 'Profissional: ' + team.professionalName }));
        card.append(el('a', { class: 'btn', href: 'agenda.html?site=' + encodeURIComponent(team.siteId),
          text: 'Ver minhas reservas', 'aria-label': 'Ver minhas reservas em ' + team.name }));
        $('#my-team-links').append(card);
      }
    }).catch(() => {
      $('#my-teams').hidden = false;
      $('#my-team-links').textContent = 'Não foi possível carregar suas equipes. Recarregue a página para tentar novamente.';
    }).finally(() => {
      teamsPending = false;
      arrangeTeams();
    });
  }
  // Consultas restritas ao dono (as regras do Firestore exigem ownerUid == uid).
  AF.db.collection("sites").where("ownerUid", "==", user.uid).onSnapshot((snap) => { sites = snap.docs.map((d) => ({ id: d.id, data: d.data() })); loaded.sites = true; render(); }, onError);
  AF.db.collection("subscriptions").where("ownerUid", "==", user.uid).onSnapshot((snap) => { subs = new Map(snap.docs.map((d) => [d.id, d.data()])); loaded.subs = true; render(); }, onError);

  // Exclusão de conta: confirmação digitada + login recente (validados também no servidor).
  $('#remove-dialog form').addEventListener('submit',event=>{
    if (event.submitter?.value === 'remove' && $('#remove-text').value !== 'EXCLUIR') {
      event.preventDefault();
      $('#remove-error').hidden=false;
      $('#remove-text').focus();
    }
  });
  $("#delete-account").addEventListener("click", async () => {
    const modal=$('#remove-dialog');
    $('#remove-error').hidden=true;
    $('#remove-text').value='';
    const typed=modal.showModal ? (await decide(modal,'remove') ? $('#remove-text').value : null)
      : window.prompt('Para excluir sua conta e todos os seus sites, digite EXCLUIR:');
    if (typed === null) return;
    if (spark) return deleteAccountDirect(typed, user);
    $('#delete-account').disabled=true;
    const data = await call("deleteAccount", { confirm: typed });
    if (!data?.deleted) $('#delete-account').disabled=false;
    if (data && data.deleted) {
      await AF.auth.signOut().catch(() => {});
      AF.go("login.html");
    }
  });

  // Volta do checkout do Mercado Pago: consulta o estado atual (o webhook pode demorar alguns instantes).
  const params = new URLSearchParams(location.search);
  if (!spark && params.get("assinatura") === "retorno") {
    history.replaceState(null, "", "painel.html");
    let recent;
    try {
      recent = sessionStorage.getItem('af-checkout-site');
      sessionStorage.removeItem('af-checkout-site');
    } catch {}
    say('Consultando a situação do pagamento…');
    try {
      const snap = await AF.db.collection("sites").where("ownerUid", "==", user.uid).get();
      // O identificador local só direciona a interface. A confirmação vem dos dados do dono.
      const target = snap.docs.find(d => d.id === recent);
      const pending = (target ? [target] : snap.docs).filter(d => d.data().subscriptionStatus === 'pending');
      checkoutSite = target?.id || (pending.length === 1 ? pending[0].id : null);
      render();
      say('');
      for (const d of pending) await refreshPayment(d.id);
      if (checkoutSite) document.getElementById('site-card-' + checkoutSite)?.scrollIntoView?.({block:'start'});
      else if (!pending.length) say('Confira o status do seu site abaixo. Se já pagou, não pague novamente.');
    } catch {
      say(lookupError);
    }
  }
})().catch(err => {
  console.error('Falha ao iniciar o painel:', err);
  const loading = document.getElementById('loading-state');
  if (loading) loading.hidden = true;
  const message = document.getElementById('panel-message');
  if (message) {
    message.textContent = 'Não foi possível abrir o painel. Recarregue a página para tentar novamente.';
    message.hidden = false;
  }
});
