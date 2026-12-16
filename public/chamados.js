(async function () {
  const root = document.getElementById('support-app');
  if (!AF.ready || AF.mode !== 'blaze') { root.textContent = 'Atendimento indisponível neste ambiente.'; return; }
  try {
    await AF.requireUser();
    const call = async data => (await AF.functions.httpsCallable('manageSupport')(data)).data;
    const form = document.getElementById('ticket-form'), message = document.getElementById('ticket-status');
    let key = crypto.randomUUID(), busy = false;
    const labels = { open:'Aberto', in_progress:'Em atendimento', resolved:'Resolvido' };
    let cursor = null;
    const refresh = document.getElementById('refresh-tickets');
    const stamp = ms => new Date(ms).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'});
    const categories={billing:'Pagamento ou cancelamento',technical:'Problema no site',privacy:'Privacidade',other:'Outro'};
    refresh.onclick=async()=>{
      refresh.disabled=true;
      try { await list(); message.textContent='Chamados atualizados.'; }
      catch { message.textContent='Não foi possível atualizar os chamados.'; }
      finally { refresh.disabled=false; }
    };
    function discussion(ticket) {
      const thread=document.createElement('div');
      function line(author,body,at,staff) {
        const block=document.createElement('div'),who=document.createElement('strong'),copy=document.createElement('p');
        block.className=staff?'answer support-answer':'answer';
        who.textContent=author+' · '+stamp(at);
        copy.textContent=body; block.append(who,copy); thread.append(block);
      }
      for(const r of ticket.replies || []) {
        line(r.from==='support'?'Suporte':'Cliente',r.message,r.at,r.from==='support');
      }
      const reply=document.createElement('form'),field=document.createElement('textarea'),send=document.createElement('button'),notice=document.createElement('p');
      field.rows=3;field.required=true;field.maxLength=1500;
      field.setAttribute('aria-label','Responder ao chamado '+ticket.protocol);
      field.placeholder='Escreva sua resposta sem dados sensíveis';
      send.type='submit';send.textContent='Enviar resposta';
      notice.setAttribute('role','status');
      let requestKey=crypto.randomUUID();
      reply.onsubmit=async event=>{
        event.preventDefault();
        if(send.disabled || !field.value.trim()) return;
        send.disabled=true;field.disabled=true;
        const body=field.value.trim();
        try {
          await call({action:'reply',id:ticket.id,message:body,requestKey});
          field.value=''; requestKey=crypto.randomUUID();
          notice.textContent='Resposta enviada.';
          try { await list(); } catch { notice.textContent='Resposta enviada. Atualize os chamados para vê-la.'; }
        } catch(err) {
          notice.textContent=err.code==='functions/resource-exhausted'?err.message:'Não foi possível confirmar a resposta. Atualize antes de reenviar.';
        } finally {send.disabled=false;field.disabled=false;}
      };
      reply.append(field,send,notice);thread.append(reply);
      return thread;
    }
    const more = document.getElementById('more-tickets');
    more.onclick=async()=>{ more.disabled=true; try { await list(true); } catch { message.textContent='Não foi possível carregar mais chamados.'; } finally { more.disabled=false; } };
    async function list(append = false) {
      const data = await call({ action:'list', ...(append && cursor ? {cursor} : {}) });
      cursor=data.cursor; more.hidden=!cursor;
      const target = document.getElementById('ticket-list'); if(!append) target.replaceChildren();
      for (const ticket of data.tickets) {
        const item = document.createElement('article'), title = document.createElement('h3'), text = document.createElement('p');
        title.textContent = ticket.protocol + ' — ' + labels[ticket.status]; text.textContent = ticket.message;
        const meta=document.createElement('small');
        meta.textContent=(categories[ticket.category] || 'Atendimento')+' · '+stamp(ticket.createdAtMs);
        item.append(title,meta,text,discussion(ticket));
        if (data.staff) {
          const select = document.createElement('select');
          for (const [value,label] of Object.entries(labels)) { const option = document.createElement('option'); option.value=value; option.textContent=label; select.append(option); }
          select.value=ticket.status; select.setAttribute('aria-label','Status do chamado '+ticket.protocol);
          select.onchange=async()=>{ try { await call({action:'status',id:ticket.id,status:select.value}); await list(); } catch { message.textContent='Não foi possível atualizar o status.'; } };
          item.append(select);
        }
        target.append(item);
      }
      if (!append && !data.tickets.length) target.textContent='Você ainda não tem chamados.';
    }
    form.hidden=false;
    refresh.hidden=false;
    form.onsubmit=async event=>{
      event.preventDefault(); if(busy) return; busy=true; form.querySelector('button').disabled=true;
      try { const result=await call({action:'create',requestKey:key,category:form.elements.category.value,message:form.elements.message.value});
        message.textContent='Recebemos seu pedido. Protocolo '+result.protocol+'. Status: '+labels[result.status];
        key=crypto.randomUUID(); form.reset(); await list();
      } catch(err) { message.textContent=err.code==='functions/internal'?'Não foi possível registrar. Tente novamente.':err.message; }
      finally { busy=false; form.querySelector('button').disabled=false; }
    };
    try { await list(); } catch { message.textContent='Não foi possível carregar os chamados. Tente atualizar.'; }
  } catch { root.textContent='Entre na sua conta para acompanhar chamados. O e-mail de suporte continua disponível.'; }
})();
