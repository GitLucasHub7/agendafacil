(async function () {
  const $ = id => document.getElementById(id);
  const root = $('support-app'), form = $('ticket-form'), notice = $('notice');
  const list = $('ticket-list'), more = $('more-tickets'), refresh = $('refresh-tickets');
  if (!AF.ready || AF.mode !== 'blaze') { root.textContent = 'Atendimento indisponível neste ambiente.'; return; }
  let user;
  try { user = await AF.requireUser(); }
  catch { root.textContent = 'Entre na sua conta para acompanhar chamados.'; return; }
  const call = async data => (await AF.functions.httpsCallable('manageSupport')(data)).data;
  const labels = { open:'Aberto', in_progress:'Em atendimento', resolved:'Resolvido' };
  const categories = {billing:'Pagamento ou cancelamento',technical:'Problema no site',privacy:'Privacidade',other:'Outro'};
  const stamp = ms => ms ? new Date(ms).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'}) : '';
  const drafts = new Map(), read = new Map(), cards = new Map();
  let key = crypto.randomUUID(), cursor, receipt, loading = 0, busy = false, lastFetch = 0;
  function node(tag, text, cls) {
    const el = document.createElement(tag);
    if (text) el.textContent = text;
    if (cls) el.className = cls;
    return el;
  }
  function tab(create) {
    $('compose').hidden = !create;
    $('history').hidden = create;
    $('inbox').setAttribute('aria-pressed',String(!create));
    $('new-ticket').setAttribute('aria-pressed',String(create));
    if (create) $('receipt').hidden = true;
  }
  function showTab(create) {
    tab(create);
    history.replaceState(null,'',create?'chamados.html?novo=1':'chamados.html');
  }
  $('new-ticket').onclick = () => { showTab(true); notice.textContent=''; };
  $('inbox').onclick = () => { showTab(false); update(); };
  tab(new URLSearchParams(location.search).get('novo')==='1');

  function discussion(ticket,staff) {
    const thread=node('div');
    const latest=ticket.replies?.at(-1);
    const storageKey='af-read:'+user.uid+':'+ticket.id;
    let seen=read.get(ticket.id) || 0;
    try { seen=Math.max(seen,Number(localStorage.getItem(storageKey)) || 0); } catch {}
    const incoming=staff?'customer':'support';
    if (latest?.from===incoming && latest.at>seen) {
      const badge=node('button','Nova resposta · Marcar como lida','unread');
      badge.onclick=()=>{
        read.set(ticket.id,latest.at);
        try { localStorage.setItem(storageKey,String(latest.at)); } catch {}
        badge.remove();
      };
      thread.append(badge);
    }
    function line(from, text, time, initial=false) {
      const own=from!==incoming;
      const block=node('div','', (initial?'question ':'answer ')+(from==='support'?'support-answer ':'')+(own?'own':''));
      block.append(node('strong',(own?'Você':staff?'Cliente':'Suporte')+' · '+stamp(time)),node('p',text));
      thread.append(block);
    }
    line('customer',ticket.message,ticket.createdAtMs,true);
    for (const r of ticket.replies || []) line(r.from,r.message,r.at);
    const draft=drafts.get(ticket.id) || {body:'',key:crypto.randomUUID()};
    drafts.set(ticket.id,draft);
    const reply=node('form'), field=node('textarea'), send=node('button','Enviar resposta'), feedback=node('p');
    field.dataset.ticket=ticket.id;
    field.rows=3; field.required=true; field.maxLength=1500; field.value=draft.body;
    field.setAttribute('aria-label','Responder ao chamado '+ticket.protocol);
    field.placeholder='Escreva sem incluir dados sensíveis';
    field.oninput=()=>{draft.body=field.value;};
    feedback.setAttribute('role','status');
    if (ticket.status==='resolved' && !staff) reply.append(node('small','Ao responder, você reabre este chamado.'));
    reply.onsubmit=async event=>{
      event.preventDefault();
      if (busy || !field.value.trim()) return;
      draft.body=field.value;
      busy=field.disabled=send.disabled=true;
      try {
        await call({action:'reply',id:ticket.id,message:draft.body.trim(),requestKey:draft.key});
        field.value=draft.body='';
        draft.key=crypto.randomUUID();
        if (await update(false,'Resposta enviada.')) focusTicket(ticket.id);
        else feedback.textContent='Resposta enviada. Atualize para ver a conversa.';
      } catch(err) {
        feedback.textContent=['functions/resource-exhausted','functions/failed-precondition','functions/already-exists'].includes(err.code)
          ? err.message : 'Não foi possível confirmar o envio. Atualize antes de reenviar. Seu texto está nesta aba.';
      } finally {busy=field.disabled=send.disabled=false;}
    };
    reply.append(field,send,feedback);
    thread.append(reply);
    return thread;
  }

  function card(ticket, staff) {
    const item=node('article'), title=node('h3',ticket.protocol+' ');
    item.tabIndex=-1;
    title.append(node('span','— '+labels[ticket.status],ticket.status));
    item.append(title,node('small',categories[ticket.category] || 'Atendimento'),discussion(ticket,staff));
    if (staff) {
      const select=node('select'), label=node('label','Status do atendimento');
      for (const [value,text] of Object.entries(labels)) select.add(new Option(text,value));
      select.value=ticket.status;
      select.setAttribute('aria-label','Status do chamado '+ticket.protocol);
      select.onchange=async()=>{
        if (busy) { select.value=ticket.status; return; }
        busy=select.disabled=true;
        try {
          await call({action:'status',id:ticket.id,status:select.value});
          await update(false,'Status atualizado.');
        } catch {
          select.value=ticket.status;
          notice.textContent='Não foi possível atualizar o status.';
          notice.scrollIntoView?.({block:'nearest'});
        } finally {busy=select.disabled=false;}
      };
      label.append(select); item.append(label);
    }
    cards.set(ticket.id,item);
    return item;
  }
  function focusTicket(id) {
    const item=cards.get(id);
    item?.focus({preventScroll:true});
    item?.scrollIntoView?.({block:'start'});
  }
  async function update(append=false, success='') {
    const turn=++loading;
    lastFetch=Date.now();
    refresh.disabled=more.disabled=true;
    try {
      const data=await call({action:'list',recent:true,...(append && cursor ? {cursor} : {})});
      if (turn!==loading) return false;
      for (const field of list.querySelectorAll('article textarea')) {
        const draft=drafts.get(field.dataset.ticket);
        if (draft) draft.body=field.value;
      }
      const active=document.activeElement;
      const focusLabel=active?.tagName==='TEXTAREA' && list.contains(active) && active.getAttribute('aria-label');
      const start=active?.selectionStart, end=active?.selectionEnd;
      cursor=data.cursor;
      more.hidden=!cursor;
      if (!append) { cards.clear(); list.replaceChildren(); }
      for (const ticket of data.tickets) if (!cards.has(ticket.id)) list.append(card(ticket,data.staff));
      if (!cards.size) {
        const empty=node('div','','ticket-empty');
        empty.append(node('strong',data.staff?'Fila de atendimento vazia':'Você ainda não tem chamados.'),
          node('p',data.staff?'Novas solicitações aparecerão aqui.':'Toque em “Solicitar ajuda” para falar com a equipe. Seu protocolo aparecerá aqui.'));
        list.replaceChildren(empty);
      }
      $('count').textContent=data.staff?'Fila de atendimento':'Últimas conversas';
      $('inbox').textContent=data.staff?'Atendimentos':'Acompanhar solicitações';
      notice.textContent=success;
      if (focusLabel) {
        const field=[...list.querySelectorAll('textarea')].find(f=>f.getAttribute('aria-label')===focusLabel);
        field?.focus({preventScroll:true});
        field?.setSelectionRange(start,end);
      }
      return true;
    } catch {
      if(turn===loading) notice.textContent='Não foi possível carregar os chamados. Toque em Atualizar para tentar de novo.';
      return false;
    } finally { if(turn===loading) refresh.disabled=more.disabled=false; }
  }
  more.onclick=()=>{if(!busy) update(true);};
  refresh.onclick=()=>{if(!busy) update(false,'Chamados atualizados.');};
  function resume() {
    if (!document.hidden && !busy && !refresh.disabled && !$('history').hidden && Date.now()-lastFetch>1500) update();
  }
  document.addEventListener('visibilitychange',resume);
  window.addEventListener('focus',resume);
  window.addEventListener('pageshow',resume);
  $('copy-code').onclick=async()=>{
    try { await navigator.clipboard.writeText(receipt.protocol); $('copy-code').textContent='Protocolo copiado'; }
    catch { notice.textContent='Selecione o protocolo acima e copie manualmente.'; }
  };
  $('follow').onclick=async()=>{
    tab(false);
    if (!cards.has(receipt.id)) await update();
    if (cards.has(receipt.id)) { $('receipt').hidden=true; focusTicket(receipt.id); }
  };
  const refund=$('refund-fields'), site=$('refund-site');
  const requested=new URLSearchParams(location.search).get('reembolso');
  if (requested) {
    form.elements.category.value='billing';
    refund.hidden=refund.disabled=false;
    form.elements.message.maxLength=1700;
    AF.db.collection('sites').where('ownerUid','==',user.uid).get().then(snap=>{
      for (const doc of snap.docs) site.add(new Option(doc.data().name || 'Meu site',doc.id));
      site.value=requested;
    }).catch(()=>{ notice.textContent='Não foi possível listar seus sites. Recarregue ou use o e-mail da central de ajuda.'; });
  }
  form.elements.category.onchange=()=>{
    refund.hidden=refund.disabled=!requested || form.elements.category.value!=='billing';
  };
  form.hidden=refresh.hidden=false;
  form.onsubmit=async event=>{
    event.preventDefault();
    if (busy) return;
    const data={action:'create',requestKey:key,category:form.elements.category.value,message:form.elements.message.value};
    if (!refund.hidden) {
      if (!site.value) return;
      data.message=['Pedido de reembolso',site.selectedOptions[0].textContent+' ('+site.value+')',$('refund-reason').value,data.message].join('\n');
    }
    busy=true;
    for (const el of form.elements) el.disabled=true;
    try {
      receipt=await call(data);
      key=crypto.randomUUID();
      form.reset();
      refund.hidden=true;
      showTab(false);
      $('ticket-status').replaceChildren('Pedido registrado!',node('span',receipt.protocol));
      $('copy-code').textContent='Copiar protocolo';
      $('receipt').hidden=false;
      $('receipt').scrollIntoView?.({block:'nearest'});
      await update();
    } catch(err) {
      notice.textContent=['functions/invalid-argument','functions/failed-precondition','functions/resource-exhausted','functions/already-exists'].includes(err.code)
        ? err.message : 'Não foi possível confirmar o envio. Consulte o histórico de solicitações antes de tentar novamente.';
      notice.scrollIntoView?.({block:'nearest'});
    } finally {
      busy=false;
      for (const el of form.elements) el.disabled=false;
      refund.disabled=refund.hidden;
    }
  };
  await update();
})();
