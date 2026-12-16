const test = require('node:test');
const assert = require('node:assert/strict');
const { makeSupport } = require('../../functions/lib/support');
const { requireAcceptance, TERMS } = require('../../functions/lib/contract');
const { slotsFor } = require('../../functions/lib/bookings');
const { createFakeDb } = require('../helpers/fakeFirestore');
const auth = {uid:'alice',token:{email_verified:true}};
test('support retries are idempotent, private and only authorized staff updates status',async()=>{
 const db=createFakeDb(), call=makeSupport({db});
 const request={auth,data:{action:'create',requestKey:'a'.repeat(32),category:'technical',message:'Preciso de ajuda com o site.'}};
 const [a,b]=await Promise.all([call(request),call(request)]); assert.equal(a.id,b.id);
 assert.equal((await call({auth,data:{action:'list'}})).tickets.length,1);
 assert.equal((await call({auth:{uid:'bob'},data:{action:'list'}})).tickets.length,0);
 await assert.rejects(call({auth,data:{action:'status',id:a.id,status:'resolved'}}),e=>e.code==='permission-denied');
 await call({auth:{uid:'support',token:{support:true}},data:{action:'status',id:a.id,status:'resolved'}});
 assert.equal((await call({auth,data:{action:'list'}})).tickets[0].status,'resolved');
 await assert.rejects(call({...request,data:{...request.data,message:'Outra mensagem diferente.'}}),e=>e.code==='already-exists');
});
test('terms require explicit current acceptance; snapshot matches hash',()=>{
 assert.throws(()=>requireAcceptance({data:{}}));
 assert.throws(()=>requireAcceptance({data:{acceptance:{accepted:true,version:'old'}}}));
 requireAcceptance({data:{acceptance:{accepted:true,version:TERMS.version}}});
 const bytes=require('node:fs').readFileSync(require('node:path').join(__dirname,'../../public',TERMS.url));
 assert.equal(require('node:crypto').createHash('sha256').update(bytes).digest('hex'),TERMS.sha256);
});
test('minute-exact opening respects closing, interval and legacy bookings',()=>{
 const site={start:'09:07',end:'11:02'}, settings={enabled:true,days:[4],blockedDates:[],slotInterval:30,services:[{id:'s',duration:30}]};
 const now=Date.parse('2026-11-19T07:00:00-03:00');
 assert.deepEqual(slotsFor(site,settings,'2026-11-19','s',{},now),['09:07','09:37','10:07']);
 assert.deepEqual(slotsFor(site,settings,'2026-11-19','s',{'540':'legacy','555':'legacy'},now),['09:37','10:07']);
 assert.deepEqual(slotsFor({...site,end:'09:30'},settings,'2026-11-19','s',{},now),[]);
});
test('contract acceptance is attached once to the same subscription on repeated clicks',async()=>{
 const { world, authFor }=require('../helpers/world');
 const w=world(), siteId=await w.newSite('alice','Aceite teste');
 const request={auth:authFor('alice'),data:{siteId,acceptance:{accepted:true,version:TERMS.version}}};
 const a=await w.create(request), b=await w.create(request);
 assert.equal(a.subscriptionId,b.subscriptionId);
 const records=Object.values(w.sub(a.subscriptionId).contractAcceptances);
 assert.equal(records.length,1); assert.equal(records[0].ownerUid,'alice'); assert.equal(records[0].priceCents,2190); assert.equal(records[0].siteId,siteId); assert.equal(records[0].acceptedAt.__serverTimestamp,true);
});
test('legacy checkout gets an acceptance only when actually accepted now, never backdated',async()=>{
 const {world,authFor}=require('../helpers/world');const w=world(),siteId=await w.newSite('alice','Contrato antigo');
 const previous=await w.subscribe('alice',siteId);assert.equal(w.sub(previous.subscriptionId).contractAcceptances,undefined);
 w.clock.advance(10000);const acceptedAt=w.clock.now();
 await w.create({auth:authFor('alice'),data:{siteId,acceptance:{accepted:true,version:TERMS.version}}});
 assert.equal(Object.values(w.sub(previous.subscriptionId).contractAcceptances)[0].acceptedAtMs,acceptedAt);
 w.clock.advance(10000);await w.create({auth:authFor('alice'),data:{siteId,acceptance:{accepted:true,version:TERMS.version}}});
 assert.equal(Object.values(w.sub(previous.subscriptionId).contractAcceptances)[0].acceptedAtMs,acceptedAt);
});
test('saved opening and closing reach published agenda unchanged after publishing',async()=>{
 const {world,authFor,baseSite}=require('../helpers/world');const w=world();
 const saved=await w.save({auth:authFor('alice'),data:{site:{...baseSite,name:'Horas exatas',start:'09:07',end:'17:43'}}});
 const sub=await w.subscribe('alice',saved.siteId);await w.pay(sub.preId);
 assert.equal(w.pub('horas-exatas').start,'09:07');assert.equal(w.pub('horas-exatas').end,'17:43');
 await assert.rejects(w.save({auth:authFor('alice'),data:{siteId:saved.siteId,site:{...baseSite,name:'Horas exatas',start:'18:00',end:'17:43'}}}),e=>e.code==='invalid-argument');
});
test('support pagination does not expose another owner and daily limit rejects the sixth new ticket',async()=>{
 const db=createFakeDb(),call=makeSupport({db,now:()=>100000000});
 for(let i=0;i<55;i++) db.seed('supportTickets/'+i.toString(16).padStart(64,'0'),{ownerUid:'alice',protocol:'AF-'+i,status:'open',message:'Mensagem de teste',createdAtMs:100000000});
 db.seed('supportTickets/'+'f'.repeat(64),{ownerUid:'bob',createdAtMs:100000001});
 const first=await call({auth,data:{action:'list'}}),second=await call({auth,data:{action:'list',cursor:first.cursor}});
 assert.equal(first.tickets.length,50);assert.equal(second.tickets.length,5);assert.equal(new Set([...first.tickets,...second.tickets].map(t=>t.id)).size,55);
 for(let i=0;i<5;i++) await call({auth,data:{action:'create',category:'technical',message:'Pedido de teste suficiente',requestKey:String(i).repeat(32)}});
 await assert.rejects(call({auth,data:{action:'create',category:'technical',message:'Pedido de teste suficiente',requestKey:'9'.repeat(32)}}),e=>e.code==='resource-exhausted');
});
test('support page submits once, shows protocol and renders messages as text',async()=>{
 const {loadPage}=require('../helpers/browser');let created=0;
 const page=await loadPage('chamados.html',{url:'http://localhost/chamados.html',scripts:['firebase-config.js','auth-shared.js','chamados.js'],config:{apiKey:'chave-de-teste-valida-123',projectId:'demo-agendafacil',authDomain:'x',appId:'y'},state:{user:{uid:'u1',email:'teste@example.test',emailVerified:true},callables:{manageSupport:async data=>{
   if(data.action==='list') return {staff:false,cursor:null,tickets:created?[{id:'a'.repeat(64),protocol:'AF-TEST',message:'<img src=x onerror=alert(1)>',status:'open'}]:[]};
   created++;return {id:'a'.repeat(64),protocol:'AF-TEST',status:'open'};
 }}}});
 await page.tick(50);const form=page.doc.querySelector('#ticket-form');assert.equal(form.hidden,false);
 form.elements.message.value='Preciso de ajuda no meu site';form.dispatchEvent(new page.w.Event('submit',{cancelable:true}));form.dispatchEvent(new page.w.Event('submit',{cancelable:true}));await page.tick(50);
 assert.equal(created,1);assert.match(page.doc.querySelector('#ticket-status').textContent,/AF-TEST/);assert.equal(page.doc.querySelector('#ticket-list img'),null);page.w.close();
});
