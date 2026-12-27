const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const {makeBookings,validateSettings} = require('../../functions/lib/bookings');
const {createFakeDb} = require('../helpers/fakeFirestore');
const siteId='demo0123456789', slug='estudio', date='2030-01-03';
const rawRequest={ip:'192.0.2.33'};
const auth={uid:'owner'};
const cfg={enabled:true,contactPhone:'11900000000',whatsappEnabled:true,days:[4],
  services:[{name:'Corte',duration:45,priceCents:3000}],onlineCancellation:true,cancellationHours:2};
async function setup(){
  const db=createFakeDb();
  let time=Date.parse(date+'T08:00:00-03:00');
  const api=makeBookings({db,now:()=>time});
  const site={siteId,ownerUid:auth.uid,name:'Estúdio',start:'09:00',end:'19:00',published:true};
  db.seed('sites/'+siteId,site);db.seed('publicSites/'+slug,site);
  const owner=(action,params={})=>api.manage({auth,data:{action,siteId,date,...params}});
  await owner('saveSettings',{settings:cfg});
  const settings=db._store.get('bookingSettings/'+siteId);
  db.seed('bookingSettings/'+siteId,{...settings,professionals:['a','b'].map(id=>({id,active:true,name:id}))});
  const book=async (professionalId='a')=>{
    const token=crypto.randomBytes(32).toString('hex');
    const req={rawRequest,data:{slug,date,professionalId,time:'10:00',serviceId:'service1',requestKey:crypto.randomUUID(),
      consent:true,name:'Fictício',phone:'11911111111',onlineCancellation:true,cancellationHours:2,
      managementHash:crypto.createHash('sha256').update(token).digest('hex')}};
    const {bookingId}=await api.create(req);
    const act=(patch={})=>api.customer({rawRequest,data:{action:'cancel',slug,bookingId,token,...patch}});
    return {bookingId,token,act,req};
  };
  const free=async professionalId=>(await api.availability({data:{slug,date,serviceId:'service1',professionalId}})).slots.includes('10:00');
  return {api,book,db,owner,free,advance:ms=>time+=ms};
}
test('limite exato, simultaneidade, histórico e isolamento de profissionais e nova reserva',async()=>{
  const w=await setup(),a=await w.book(),b=await w.book('b');
  assert.equal(await w.free('a'),false);
  assert.equal((await a.act({action:'view'})).canCancel,true);
  for(const result of await Promise.all([a.act(),a.act()]))assert.equal(result.status,'cancelled');
  assert.equal(await w.free('a'),true);assert.equal(await w.free('b'),false);
  const first=(await w.owner('list')).bookings.find(v=>v.id===a.bookingId);
  assert.equal(first.cancelledBy,'customer');assert.ok(first.cancelledAtMs);
  const newer=await w.book();w.advance(100);
  await a.act();await w.owner('cancel',{bookingId:a.bookingId});
  assert.equal(await w.free('a'),false);
  assert.equal((await newer.act({action:'view'})).status,'confirmed');
  assert.equal((await w.owner('list')).bookings.find(v=>v.id===first.id).cancelledAtMs,first.cancelledAtMs);
  assert.equal((await b.act()).reason,'late');
});
test('prazo vencido e função desativada não cancelam, contato é opcional',async()=>{
  const w=await setup(),a=await w.book();
  w.advance(1);
  assert.equal((await a.act()).reason,'late');
  assert.ok((await a.act()).whatsapp);
  await w.owner('saveSettings',{settings:{...cfg,onlineCancellation:false,whatsappEnabled:false}});
  assert.equal((await a.act()).reason,'disabled');assert.equal((await a.act()).whatsapp,undefined);
  assert.equal(await w.free('a'),false);
  await w.owner('cancel',{bookingId:a.bookingId});
  assert.equal((await a.act()).status,'cancelled');
  assert.equal((await w.owner('list')).bookings[0].cancelledBy,'owner');
});
test('credencial privada, sem acesso por código, outro site, hash ou link cruzado',async()=>{
  const w=await setup(),a=await w.book(),b=await w.book('b');
  for(const patch of [{token:undefined},{token:a.bookingId},{token:a.req.data.managementHash},{token:b.token},{slug:'outro'},{bookingId:b.bookingId}])
    await assert.rejects(a.act(patch),e=>e.code==='not-found');
  assert.equal(await w.free('a'),false);
  assert.equal(JSON.stringify([...w.db._store.values()]).includes(a.token),false);
  assert.doesNotMatch(JSON.stringify(await w.owner('list')), /managementHash/);
  assert.doesNotMatch(JSON.stringify(await a.act({action:'view'})),/Fictício|11911111111|ownerUid|managementHash/);
  w.advance(3*86400000);await assert.rejects(a.act(),e=>e.code==='not-found');
});
test('limite de tentativas inclui credenciais inválidas',async()=>{
  const w=await setup(),a=await w.book();
  for(let i=0;i<60;i++)await assert.rejects(a.act({token:'0'.repeat(64)}),e=>e.code==='not-found');
  await assert.rejects(a.act(),e=>e.code==='resource-exhausted');
});
test('prazos permitidos, padrão fechado e política alterada antes da confirmação',async()=>{
  for(const h of [1,2,6,12,24,48])assert.equal(validateSettings({...cfg,cancellationHours:h}).cancellationHours,h);
  assert.throws(()=>validateSettings({...cfg,cancellationHours:3}));
  const w=await setup();
  await w.owner('saveSettings',{settings:{...cfg,onlineCancellation:false}});
  await assert.rejects(w.book(),e=>e.code==='failed-precondition');
  const c=w.db._store.get('bookingSettings/'+siteId);delete c.onlineCancellation;
  w.db.seed('bookingSettings/'+siteId,c);
  assert.equal((await w.api.availability({data:{slug}})).onlineCancellation,false);
});

test('gestão usa apenas as duas cores públicas do próprio site, inclusive após cancelar', async () => {
  const w = await setup();
  const a = await w.book();
  const theme = {primary:'#efbc74', background:'#141518'};
  w.db.seed('publicSites/'+slug, {...w.db._store.get('publicSites/'+slug), ...theme, privateNote:'não exibir'});
  const view = await a.act({action:'view'});
  assert.deepEqual(view.theme, theme);
  assert.doesNotMatch(JSON.stringify(view), /privateNote|não exibir/);
  assert.deepEqual((await a.act()).theme, theme);
  assert.equal(await w.free('a'), true);
});

test('link ainda funciona sem tema quando a página sai do ar, muda de dono ou tem cor inválida', async () => {
  const w = await setup();
  const a = await w.book();
  const theme = {primary:'#efbc74', background:'#141518'};
  for (const data of [{...theme, siteId, testExpiresAtMs:1}, {...theme, siteId:'outro'}, {...theme, siteId, primary:'url(qualquer)'}, null]) {
    if (data) w.db.seed('publicSites/'+slug, data);
    else w.db._store.delete('publicSites/'+slug);
    const result = await a.act({action:'view'});
    assert.equal(result.theme, undefined);
    assert.equal(result.canCancel, true);
  }
  assert.equal((await a.act()).status, 'cancelled');
});
