const test = require('node:test');
const assert = require('node:assert/strict');
const {loadPage} = require('../helpers/browser');
const {createFakeDb} = require('../helpers/fakeFirestore');
const {makeSupport} = require('../../functions/lib/support');

test('chamados entre duas sessões, encerramento, reabertura e isolamento de terceiros', async t => {
  const handle = makeSupport({db:createFakeDb()});
  async function session(uid, support=false) {
    const auth = {uid,token:{email_verified:true,support}};
    const p = await loadPage('chamados.html', {
      scripts:['firebase-config.js','auth-shared.js','chamados.js'],
      config:{apiKey:'chave-de-teste-valida-123',projectId:'demo-agendafacil',authDomain:'x',appId:'y'},
      state:{user:{uid,emailVerified:true},callables:{manageSupport:data=>handle({auth,data})}}
    });
    t.after(()=>p.w.close());
    await p.tick(40);
    const el = selector=>p.doc.querySelector(selector);
    return {
      el,
      async refresh(){el('#refresh-tickets').click();await p.tick(20);},
      async send(selector, message){
        el(selector+' textarea').value=message;
        el(selector+' button').click();await p.tick(20);
      },
      async resolve(){
        const status=el('article select');
        status.value='resolved';
        status.dispatchEvent(new p.w.Event('change'));
        await p.tick(20);
      }
    };
  }
  const client=await session('client'), operator=await session('operator',true);
  await client.send('#ticket-form','Teste de atendimento');
  const protocol=client.el('article h3').textContent.split(' ')[0];
  assert.match(protocol,/^AF-[A-F0-9]{16}$/);
  assert.equal(client.el('article select'),null);
  await operator.refresh();
  assert.equal(operator.el('article h3').textContent,protocol+' — Aberto');
  await operator.send('article form','Recebido pelo suporte');
  await client.refresh();
  assert.equal(client.el('.support-answer p').textContent,'Recebido pelo suporte');
  assert.equal(client.el('article h3').textContent,protocol+' — Em atendimento');
  await operator.resolve();
  await client.refresh();
  assert.equal(client.el('article h3').textContent,protocol+' — Resolvido');
  await client.send('article form','Retorno do cliente');
  await operator.refresh();
  assert.equal(operator.el('article h3').textContent,protocol+' — Aberto');
  assert.equal(operator.el('.answer:not(.support-answer) p').textContent,'Retorno do cliente');
  const third=await session('other');
  assert.equal(third.el('article'),null);
});
