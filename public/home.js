// Demonstração local. Não usa autenticação, dados pessoais, Firestore ou pagamentos.
(() => {
  const examples = [
    ['Salão de beleza','Studio Aurora','SA','#744738','#f6e8dc',['Corte e finalização',45,65],['Design de sobrancelhas',30,35]],
    ['Barbearia','Barbearia Central','BC','#173e33','#e3efcb',['Corte clássico',30,40],['Barba',15,30]],
    ['Manicure','Estúdio Rosa','ER','#782f46','#fbe1e5',['Manicure',45,35],['Pé e mão',90,65]],
    ['Estética','Espaço Brisa','EB','#335d60','#deeff0',['Limpeza de pele',60,110],['Massagem facial',30,60]],
    ['Tatuagem','Traço Livre','TL','#382d49','#eee7fb',['Desenho personalizado',60,100],['Sessão pequena',90,200]],
    ['Outros serviços','Ateliê Luz','AL','#705223','#f7edca',['Retrato individual',45,120],['Ensaio em dupla',60,170]]
  ];
  const gallery = document.querySelector('#model-list');
  const dialog = document.querySelector('#try');
  const panel = document.querySelector('#try-panel');
  const elem = (tag,text,css='') => {
    const node=document.createElement(tag);
    node.textContent=text; node.className=css; return node;
  };
  const action = (text,fn,css='option') => {
    const button=elem('button',text,css);
    button.type='button'; button.onclick=fn; return button;
  };
  function theme(node,m) {
    node.style.setProperty('--tone',m[3]); node.style.setProperty('--wash',m[4]);
  }
  function preview(model, chosenService) {
    theme(dialog,model);
    let service, date, time;
    const days = Array.from({length:3},(_,i)=>{
      const day = new Date();
      day.setDate(day.getDate()+i+1);
      return day.toLocaleDateString('pt-BR',{weekday:'short',day:'2-digit',month:'short'});
    });
    function stage(title,back) {
      const heading=elem('h2',title);
      heading.id='try-name'; heading.tabIndex=-1;
      panel.replaceChildren(elem('p',model[1],'eyebrow'),heading);
      if(back)panel.append(action('← Voltar',back,'back'));
      heading.focus(); dialog.scrollTop=0;
    }
    function services() {
      stage('Escolha o serviço');
      panel.append(elem('p','Valores ilustrativos. Nenhum dado pessoal é necessário.'));
      for(const item of model.slice(5)) {
        const b=action(item[0],()=>{service=item;dates();});
        b.append(elem('small',item[1]+' min · R$ '+item[2]+' →'));
        panel.append(b);
      }
    }
    function dates(){
      stage('Qual é o melhor dia?',services);
      panel.append(elem('p',service[0]+' · '+service[1]+' min'));
      for(const day of days)panel.append(action(day,()=>{date=day;hours();}));
    }
    function hours(){
      stage('Escolha o horário',dates);
      panel.append(elem('p',date+' · Horário de Brasília'));
      const slots=elem('div','','try-slots');
      for(const h of ['09:00','10:30','13:00','14:30','16:00']){
        slots.append(action(h,()=>{time=h;review();}));
      }
      panel.append(slots);
    }
    function summary(){
      panel.append(elem('strong',service[0]+' · R$ '+service[2]),elem('p',date+' às '+time+' · '+service[1]+' min'));
    }
    function review(){
      stage('Confira a simulação',hours);summary();
      panel.append(elem('p','Usaremos um cliente fictício. Não há cobrança nem reserva real.'),action('Confirmar simulação',done,'button'));
    }
    function done(){
      stage('Simulação concluída');summary();
      const link=elem('a','Criar meu site','button');link.href='login.html?cadastro=1&next=editor.html';
      panel.append(elem('p','Em uma agenda aberta, o profissional veria a reserva no painel. Aqui, nenhum horário foi ocupado.'),link,action('Testar novamente',services,'back'));
    }
    dialog.showModal();
    if (chosenService) {
      service = chosenService;
      dates();
    } else services();
  }
  document.querySelector('#close-try').onclick=()=>dialog.close();
  for(const link of document.querySelectorAll('[data-preview]')){
    link.setAttribute('aria-haspopup','dialog');
    link.onclick = e => {
      e.preventDefault();
      const model = examples[0];
      const service = model.slice(5)[link.dataset.service];
      preview(model, service);
    };
  }
  for(const m of examples){
    const card=action('',()=>preview(m),'model');
    card.setAttribute('aria-haspopup','dialog');
    theme(card,m);
    card.append(elem('span',m[2],'monogram'),elem('small',m[0]),elem('strong',m[1]),elem('span',m[5][0]+' · '+m[5][1]+' min'),elem('b','Testar agenda →'));
    gallery.append(card);
  }
})();
