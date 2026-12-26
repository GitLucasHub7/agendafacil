(() => {
  // Remove the fragment before loading any SDK. Keep credentials in this closure only.
  const [slug,bookingId,token,extra] = location.hash.slice(1).split('.');
  history.replaceState(null,'',location.pathname);
  document.addEventListener('DOMContentLoaded',()=>{
    const el=id=>document.getElementById(id);
    const invalid='Link inválido ou expirado. Abra o link completo que você salvou.';
    if (extra !== undefined || !slug || ![bookingId,token].every(v=>/^[a-f0-9]{64}$/.test(v))) {
      el('state').textContent=invalid;
      return;
    }
    let invoke, busy=false;
    async function run(action) {
      if (busy) return;
      busy=true;
      for (const key of ['confirm','cancel','contact','retry']) el(key).hidden=true;
      el('state').textContent=action==='cancel'?'Cancelando…':'Consultando…';
      try {
        if (!invoke) {
          const cfg=window.FIREBASE_CONFIG;
          const demo=cfg.projectId.startsWith('demo-');
          const local=['localhost','127.0.0.1'].includes(location.hostname);
          if (demo!==local) throw Error();
          if (!firebase.apps.length) {
            firebase.initializeApp(cfg);
            if (!demo && window.APPCHECK_SITE_KEY) {
              const key=window.APPCHECK_SITE_KEY;
              firebase.appCheck().activate(window.APPCHECK_PROVIDER==='enterprise'
                ? new firebase.appCheck.ReCaptchaEnterpriseProvider(key) : key,true);
            }
          }
          const functions=firebase.functions();
          if (demo) functions.useEmulator('127.0.0.1',5001);
          invoke=functions.httpsCallable('customerBooking');
        }
        const {data:v}=await invoke({slug,bookingId,token,action});
        el('business').textContent=v.business;
        el('service').textContent=[v.service,v.professional].filter(Boolean).join(' · ');
        el('when').textContent=v.date.split('-').reverse().join('/')+' às '+v.time+' (Brasília)';
        if (v.status==='cancelled') {
          el('state').textContent='Reserva cancelada. Não é preciso fazer mais nada.';
        } else if (v.canCancel) {
          el('state').textContent='Reserva confirmada. Cancele até '+new Date(v.deadline).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo',dateStyle:'short',timeStyle:'short'})+' (Brasília).';
          el('cancel').hidden=false;
        } else {
          el('state').textContent='Reserva confirmada. '+(v.reason==='late'?'O prazo para cancelar online terminou.':'Cancelamento online indisponível.')+' Fale com o estabelecimento.';
          if (/^55\d{10,11}$/.test(v.whatsapp)) {
            el('contact').href='https://wa.me/'+v.whatsapp;
            el('contact').hidden=false;
          }
        }
      } catch(err) {
        const gone=err.code==='functions/not-found';
        el('state').textContent=gone?invalid:'Não foi possível confirmar a situação agora. Consulte novamente.';
        el('retry').hidden=gone;
      } finally { busy=false; }
    }
    el('cancel').onclick=()=>{ el('cancel').hidden=true; el('confirm').hidden=false; el('keep').focus(); };
    el('keep').onclick=()=>{ el('confirm').hidden=true; el('cancel').hidden=false; el('cancel').focus(); };
    el('confirm').onsubmit=e=>{e.preventDefault();run('cancel');};
    el('retry').onclick=()=>run('view');
    run('view');
  });
})();
