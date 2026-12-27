(() => {
  // Remove the fragment before loading any SDK. Keep credentials in this closure only.
  const [slug,bookingId,token,extra] = location.hash.slice(1).split('.');
  history.replaceState(null,'',location.pathname);
  document.addEventListener('DOMContentLoaded',()=>{
    const el=id=>document.getElementById(id);
    const invalid='Link inválido ou expirado.';
    function explainLink() {
      el('state').textContent=invalid;
      el('link-help').hidden=false;
    }
    if (extra !== undefined || !slug || ![bookingId,token].every(v=>/^[a-f0-9]{64}$/.test(v))) {
      explainLink();
      return;
    }
    const page=el('site-preview');
    const formatDeadline=new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',dateStyle:'short',timeStyle:'short'});
    const formatDay=new Intl.DateTimeFormat('pt-BR',{timeZone:'UTC',weekday:'long',day:'numeric',month:'long',year:'numeric'});
    const formatMonth=new Intl.DateTimeFormat('pt-BR',{timeZone:'UTC',month:'short'});
    function theme(colors) {
      const {safeColor,applyBookingContrast}=window.AgendaFacilRender;
      page.style.setProperty('--site-bg',safeColor(colors?.background,'#f5f8f4'));
      page.style.setProperty('--primary',safeColor(colors?.primary,'#205c42'));
      applyBookingContrast(page);
    }
    function render(v) {
      theme(v.theme);
      el('business').textContent=v.business || 'AgendaFácil';
      el('initial').textContent=Array.from(el('business').textContent.trim())[0] || 'a';
      const date=new Date(v.date+'T00:00:00Z');
      el('month').textContent=formatMonth.format(date).replace('.','');
      el('day').textContent=String(date.getUTCDate()).padStart(2,'0');
      el('when').textContent=formatDay.format(date);
      el('time').textContent=v.time;
      el('service').textContent=v.service;
      el('staff').hidden=!v.professional;
      el('professional').textContent=v.professional || '';
      el('details').hidden=false;
      el('details').classList.toggle('cancelled',v.status==='cancelled');
      el('policy').hidden=false;
      if (v.status==='cancelled') {
        el('state').textContent='Reserva cancelada';
        el('policy').textContent='Nenhuma outra ação é necessária. Para outro horário, faça uma nova reserva.';
      } else if (v.status==='confirmed') {
        el('state').textContent='Reserva confirmada';
        if (v.canCancel===true && Number.isFinite(v.deadline)) {
          el('policy').textContent='Você pode cancelar online até '+formatDeadline.format(v.deadline).replace(', ', ' às ')+' (horário de Brasília).';
          el('cancel').hidden=false;
        } else {
          el('policy').textContent=(v.reason==='late'?'O prazo para cancelar online terminou.':'O cancelamento online está desativado.')+' Para pedir uma alteração, fale com o estabelecimento.';
          if (/^55\d{10,11}$/.test(v.whatsapp)) {
            el('contact').href='https://wa.me/'+v.whatsapp;
            el('contact').hidden=false;
          }
        }
      } else throw Error();
    }
    let invoke, busy=false;
    async function run(action) {
      if (busy) return;
      busy=true;
      const returnFocus=!!invoke || !el('retry').hidden;
      for (const key of ['confirm','cancel','contact','retry','details','policy']) el(key).hidden=true;
      el('contact').removeAttribute('href');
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
        render(v);
      } catch(err) {
        const gone=err.code==='functions/not-found';
        el('details').hidden=el('policy').hidden=el('cancel').hidden=true;
        el('business').textContent='AgendaFácil';
        el('initial').textContent='a';
        page.removeAttribute('style');
        page.classList.remove('strong-contrast');
        if (gone) explainLink();
        else el('state').textContent=action==='cancel'
          ?'Não foi possível verificar o cancelamento. Consulte novamente para saber se a reserva continua ativa.'
          :'Não foi possível consultar sua reserva agora. Tente novamente.';
        el('retry').hidden=gone;
      } finally {
        busy=false;
        if (returnFocus) el('state').focus();
      }
    }
    el('cancel').onclick=()=>{
      el('cancel').hidden=el('policy').hidden=true;
      el('confirm').hidden=false;
      el('keep').focus();
    };
    el('keep').onclick=()=>{
      el('confirm').hidden=true;
      el('cancel').hidden=el('policy').hidden=false;
      el('cancel').focus();
    };
    el('confirm').onkeydown=e=>{if(e.key==='Escape') el('keep').click();};
    el('confirm').onsubmit=e=>{
      e.preventDefault();
      if (!el('confirm').hidden) run('cancel');
    };
    el('retry').onclick=()=>run('view');
    run('view');
  });
})();
