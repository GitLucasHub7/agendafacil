const test=require('node:test');
const assert=require('node:assert/strict');
const {makeSupport}=require('../../functions/lib/support');
const {makeBookings}=require('../../functions/lib/bookings');
const {createFakeDb}=require('../helpers/fakeFirestore');
const user=(uid,support=false)=>({uid,token:{email_verified:true,support}});
test('respostas privadas, ordenadas, idempotentes e sem identidade forjada',async()=>{
 const db=createFakeDb(),call=makeSupport({db});
 const run=(auth,data)=>call({auth,data});
 const a=user('a'),b=user('b'),staff=user('s',true);
 const {id}=await run(a,{action:'create',requestKey:'a'.repeat(36),message:'Dúvida de exemplo',category:'technical'});
 const answer={action:'reply',id,requestKey:'b'.repeat(36),message:'Mensagem do atendimento'};
 await assert.rejects(run(b,answer),e=>e.code==='not-found');
 await assert.rejects(run(a,{...answer,message:' '}),e=>e.code==='invalid-argument');
 await assert.rejects(run(a,{...answer,message:'x'.repeat(1501)}),e=>e.code==='invalid-argument');
 await Promise.all([run(staff,answer),run(staff,answer)]);
 await assert.rejects(run(staff,{...answer,message:'diferente'}),e=>e.code==='already-exists');
 await run(staff,{action:'status',status:'resolved',id});
 await run(a,{...answer,from:'support',message:'Obrigado!'});
 const [ticket]=(await run(a,{action:'list'})).tickets;
 assert.deepEqual(ticket.replies.map(r=>r.from),['support','customer']);
 assert.equal(ticket.replies[0].key,undefined);
 assert.equal(ticket.status,'open');
 assert.equal((await run(b,{action:'list'})).tickets.length,0);
});
test('preparação da agenda só para titular, inclusive sem configuração',async()=>{
 const db=createFakeDb(),siteId='site1234567890';
 db.seed('sites/'+siteId,{ownerUid:'a',name:'Teste',published:true});
 const run=uid=>makeBookings({db}).manage({auth:user(uid),data:{siteId,action:'setupStatus'}});
 assert.deepEqual(await run('a'),{services:false,days:false,enabled:false,contact:false});
 db.seed('bookingSettings/'+siteId,{contactPhone:'fake',services:[{}],days:[1],enabled:true});
 assert.deepEqual(await run('a'),{services:true,days:true,enabled:true,contact:true});
 await assert.rejects(run('b'));
});
test('painel de atendimento exibe texto literal e envia uma resposta ao protocolo certo',async t=>{
 const {loadPage}=require('../helpers/browser');
 const replies=[];
 const ticket={id:'a'.repeat(64),message:'Dúvida do cliente',protocol:'AF-EXEMPLO',status:'open',category:'technical',createdAtMs:1,replies};
 const p=await loadPage('chamados.html',{scripts:['firebase-config.js','auth-shared.js','chamados.js'],
  config:{apiKey:'chave-de-teste-valida-123',projectId:'demo-agendafacil',authDomain:'x',appId:'y'},
  state:{user:{uid:'test',emailVerified:true},callables:{manageSupport:b=>{
   if(b.action==='list')return {staff:true,tickets:[ticket]};
   assert.equal(b.action,'reply');assert.equal(b.id,ticket.id);
   replies.push({from:'support',message:b.message,at:2});return {ok:true};
  }}}});
 t.after(()=>p.w.close());await p.tick(40);
 const field=p.doc.querySelector('article textarea');
 assert.ok(field);field.value='<b>Resposta</b>';
 p.doc.querySelector('article form button').click();await p.tick(40);
 assert.equal(p.doc.querySelector('.support-answer p').textContent,'<b>Resposta</b>');
 assert.equal(p.doc.querySelector('.support-answer b'),null);
 assert.equal(replies.length,1);
});
