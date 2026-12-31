// Transações REAIS no emulador Firestore; Mercado Pago continua inteiramente simulado.
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { createRequire } = require("node:module");
const path = require("node:path");
const { generateKeyPairSync } = require("node:crypto");
const fnRequire = createRequire(path.join(__dirname, "../../functions/package.json"));
const { initializeApp, cert, deleteApp } = fnRequire("firebase-admin/app");
const { getFirestore, FieldValue } = fnRequire("firebase-admin/firestore");
const { createFakeGateway } = require("../helpers/fakeMercadoPago");
const { authFor, baseSite } = require("../helpers/world");
const { makeSaveSite } = require("../../functions/lib/sites");
const { makeEngine, makeCreateSubscription, makeWebhook } = require("../../functions/lib/subscriptions");
const { signForTest } = require("../../functions/lib/webhook-signature");
const { CREATION_LOCK_MS } = require("../../functions/lib/plan");
let app, db;
before(async () => {
  const address = process.env.FIRESTORE_EMULATOR_HOST;
  assert.match(address || "", /^127\.0\.0\.1:\d+$/, "Este teste só pode acessar o emulador local.");
  const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  app = initializeApp({ projectId: "demo-agendafacil", credential: cert({ projectId: "demo-agendafacil", clientEmail: "offline@demo-agendafacil.iam.gserviceaccount.com", privateKey: privateKey.export({ type: "pkcs8", format: "pem" }) }) }, "payment-tests");
  db = getFirestore(app);
});
after(async () => { if (db) await db.terminate(); if (app) await deleteApp(app); });

test('Firestore real: reservas simultâneas não sobrepõem; cancelamento libera horário; outro dono é bloqueado', async () => {
  const { makeBookings } = require('../../functions/lib/bookings');
  const siteId = 'bookingemulator123';
  const site = { siteId, ownerUid: 'booking-owner', name: 'Teste Agenda', published: true, start: '09:00', end: '18:00' };
  await db.collection('sites').doc(siteId).set(site);
  await db.collection('publicSites').doc('booking-emulator').set(site);
  const b = makeBookings({ db, now: () => Date.parse('2026-11-19T08:00:00-03:00') });
  await b.manage({ auth: { uid: site.ownerUid }, data: { action: 'saveSettings', siteId, settings: { enabled: true, contactPhone: "11900000000", days: [4], services: [{ name: 'Corte', duration: 60, priceCents: 5000 }] } } });
  const make = (key, time) => ({ rawRequest: { ip: '192.0.2.20' }, data: { slug: 'booking-emulator', date: '2026-11-19', time, name: 'Pessoa Fictícia', phone: '11999999999', serviceId: 'service1', requestKey: key.repeat(32), consent: true } });
  const results = await Promise.allSettled([b.create(make('a', '10:00')), b.create(make('b', '10:30'))]);
  assert.equal(results.filter(r => r.status === 'fulfilled').length, 1);
  assert.equal(results.find(r => r.status === 'rejected').reason.code, 'already-exists');
  const id = results.find(r => r.status === 'fulfilled').value.bookingId;
  await assert.rejects(b.manage({ auth: { uid: 'intruder' }, data: { action: 'list', siteId, date: '2026-11-19' } }), e => e.code === 'not-found');
  await b.manage({ auth: { uid: site.ownerUid }, data: { action: 'cancel', siteId, bookingId: id } });
  assert.equal((await b.create(make('c', '10:00'))).status, 'confirmed');
});

function setup() {
  const gw = createFakeGateway();
  let time = Date.UTC(2026, 5, 1);
  const now = () => time;
  gw.clock = now;
  const deps = { db, FieldValue, now, getProvider: () => gw.provider };
  const engine = makeEngine(deps);
  const create = makeCreateSubscription({ ...deps, getAppBaseUrl: () => "https://demo-agendafacil.web.app" });
  return { gw, create, engine, deps, advance: (ms) => { time += ms; }, save: makeSaveSite(deps) };
}

test('lançamento: aprovação simulada publica, equipe agenda em paralelo, funcionário cancela e perde acesso após revogação', async () => {
  const { makeBookings } = require('../../functions/lib/bookings');
  const w = setup(); const owner = authFor('launch_owner'); const staff = authFor('launch_staff');
  const { siteId } = await w.save({ auth: owner, data: { site: { ...baseSite, name: 'Fluxo Completo Equipe', work: 'team', logo: 'flower', background: '#E7E0F3' } } });
  const b = makeBookings({ db, now: w.deps.now, getUserByEmail: async email => ({ uid: staff.uid, email, emailVerified: true, disabled: false }) });
  const manage = (auth, action, data = {}) => b.manage({ auth, data: { siteId, action, ...data } });
  const settings = { enabled: true, contactPhone: '11900000000', days: [0,1,2,3,4,5,6], blockedDates: ['2026-06-03'], services: [{ name: 'Atendimento', duration: 45, priceCents: 6000 }] };
  await manage(owner, 'saveSettings', { settings });
  await manage(owner, 'addProfessional', { name: 'Profissional Um' });
  await manage(owner, 'addProfessional', { name: 'Profissional Dois' });
  const [first, second] = (await manage(owner, 'list', { date: '2026-06-02' })).settings.professionals;
  await manage(owner, 'grantMember', { professionalId: first.id, email: 'launch_staff@example.test' });
  await assert.rejects(b.availability({ data: { slug: 'fluxo-completo-equipe' } }), e => e.code === 'not-found');
  await w.create({ auth: owner, data: { siteId } });
  const pre = [...w.gw.pre.values()][0]; w.gw.authorize(pre.id);
  const charge = w.gw.charge(pre.id, 'approved');
  const webhook = makeWebhook({ ...w.deps, engine: w.engine, getSecret: () => 'LOCAL-ONLY-SECRET' });
  const requestId = 'launch-approval';
  const req = { method: 'POST', query: { 'data.id': charge.invoiceId, type: 'subscription_authorized_payment' }, headers: { 'x-request-id': requestId, 'x-signature': signForTest({ secret: 'LOCAL-ONLY-SECRET', dataId: charge.invoiceId, requestId, ts: Date.now() }) } };
  const response = { status(code) { this.code = code; return this; }, send() { return this; } };
  await webhook(req, response); assert.equal(response.code, 200);
  assert.equal((await db.collection('sites').doc(siteId).get()).data().published, true);
  const catalog = await b.availability({ data: { slug: 'fluxo-completo-equipe' } });
  assert.equal(catalog.professionals.length, 2); assert.doesNotMatch(JSON.stringify(catalog), /email|ownerUid|launch_staff/);
  const book = (professionalId, key, extra = {}) => b.create({ rawRequest: { ip: '192.0.2.100' }, data: { slug: 'fluxo-completo-equipe', date: '2026-06-02', time: '10:00', serviceId: 'service1', professionalId, name: 'Cliente Fictício', phone: '11999999990', consent: true, requestKey: key.repeat(32), ...extra } });
  const [a, c] = await Promise.all([book(first.id, 'a'), book(second.id, 'c')]);
  await assert.rejects(book(first.id, 'b'), e => e.code === 'already-exists');
  await assert.rejects(book(first.id, 'd', { date: '2026-06-03' }), e => e.code === 'already-exists');
  const agenda = await manage(staff, 'list', { date: '2026-06-02' });
  assert.equal(agenda.bookings.length, 1); assert.equal(agenda.bookings[0].id, a.bookingId);
  await assert.rejects(manage(staff, 'cancel', { bookingId: c.bookingId }), e => e.code === 'not-found');
  await assert.rejects(manage(staff, 'saveSettings', { settings }), e => e.code === 'permission-denied');
  await manage(staff, 'cancel', { bookingId: a.bookingId });
  const slots = await b.availability({ data: { slug: 'fluxo-completo-equipe', date: '2026-06-02', serviceId: 'service1', professionalId: first.id } });
  assert.ok(slots.slots.includes('10:00'));
  await manage(owner, 'revokeMember', { professionalId: first.id });
  await assert.rejects(manage(staff, 'list', { date: '2026-06-02' }), e => e.code === 'not-found');
  assert.equal((await manage(staff, 'myTeams')).teams.length, 0);
  assert.equal((await manage(owner, 'list', { date: '2026-06-02' })).bookings.length, 2);
});

test("Firestore real: duas chamadas concorrentes criam um único checkout; webhook publica e estorno retira", async () => {
  const w = setup();
  const uid = "emulator_concurrency";
  const { siteId } = await w.save({ auth: authFor(uid), data: { site: { ...baseSite, name: "Pagamento Concorrente" } } });
  w.gw.delayMs = 80;
  const results = await Promise.all([w.create({ auth: authFor(uid), data: { siteId } }), w.create({ auth: authFor(uid), data: { siteId } })]);
  assert.equal(new Set(results.map((r) => r.subscriptionId)).size, 1);
  assert.equal(w.gw.count("createPreapproval"), 1);
  const pre = [...w.gw.pre.values()][0];
  w.gw.authorize(pre.id);
  const charge = w.gw.charge(pre.id, "approved");
  const webhook = makeWebhook({ ...w.deps, engine: w.engine, getSecret: () => "FAKE-WEBHOOK-SECRET" });
  const send = async (topic, id, requestId) => {
    const req = { method: "POST", query: { "data.id": id, type: topic }, headers: { "x-request-id": requestId, "x-signature": signForTest({ secret: "FAKE-WEBHOOK-SECRET", dataId: id, requestId, ts: Date.now() }) } };
    const res = { status(code) { this.code = code; return this; }, send() { return this; } };
    await webhook(req, res);
    assert.equal(res.code, 200);
  };
  await send("subscription_authorized_payment", charge.invoiceId, "approval");
  await send("subscription_authorized_payment", charge.invoiceId, "approval");
  assert.equal((await db.collection("sites").doc(siteId).get()).data().published, true);
  assert.equal((await db.collection("publicSites").doc("pagamento-concorrente").get()).exists, true);
  assert.equal((await db.collection("subscriptionInvoices").where("subId", "==", results[0].subscriptionId).get()).size, 1);
  const stale = await w.gw.provider.searchInvoices({ preapprovalId: pre.id });
  w.gw.setPaymentStatus(charge.paymentId, "refunded");
  w.gw.provider.searchInvoices = async () => stale;
  await send("payment", charge.paymentId, "refund");
  assert.equal((await db.collection("sites").doc(siteId).get()).data().published, false);
  assert.equal((await db.collection("publicSites").doc("pagamento-concorrente").get()).exists, false);
});

test("Firestore real: criação remota seguida de timeout mantém trava e recupera a referência", async () => {
  const w = setup();
  const uid = "emulator_timeout";
  const { siteId } = await w.save({ auth: authFor(uid), data: { site: { ...baseSite, name: "Timeout no Emulador" } } });
  const original = w.gw.provider.createPreapproval;
  w.gw.provider.createPreapproval = async (input) => { await original(input); throw new Error("timeout após criar"); };
  await assert.rejects(w.create({ auth: authFor(uid), data: { siteId } }), (e) => e.code === "unavailable");
  const pending = await w.create({ auth: authFor(uid), data: { siteId } });
  assert.equal(pending.processing, true);
  w.advance(CREATION_LOCK_MS + 1);
  const recovered = await w.create({ auth: authFor(uid), data: { siteId } });
  assert.equal(recovered.subscriptionId, pending.subscriptionId);
  assert.equal(recovered.reused, true);
  assert.equal(w.gw.count("createPreapproval"), 1);
});

test('Firestore local: dois cancelamentos pelo cliente liberam somente as células da reserva original', async()=>{
  const {makeBookings}=require('../../functions/lib/bookings');
  const crypto=require('node:crypto');
  const siteId='localcustomer123',slug='agenda-local',date='2030-01-03';
  const site={siteId,ownerUid:'localowner',name:'Teste',published:true,start:'09:00',end:'18:00'};
  await db.collection('sites').doc(siteId).set(site);
  await db.collection('publicSites').doc(slug).set(site);
  const b=makeBookings({db,now:()=>Date.parse(date+'T08:00:00-03:00')});
  const policy={onlineCancellation:true,cancellationHours:1};
  await b.manage({auth:{uid:site.ownerUid},data:{siteId,action:'saveSettings',settings:{...policy,enabled:true,contactPhone:'11900000000',days:[4],services:[{name:'Corte',duration:45,priceCents:3000}]}}});
  const rawRequest={ip:'192.0.2.45'};
  async function create(){
    const token=crypto.randomBytes(32).toString('hex');
    const {bookingId}=await b.create({rawRequest,data:{...policy,slug,date,time:'10:00',serviceId:'service1',
      requestKey:crypto.randomUUID(),name:'Teste local',phone:'11900000001',consent:true,
      managementHash:crypto.createHash('sha256').update(token).digest('hex')}});
    return ()=>b.customer({rawRequest,data:{slug,bookingId,token,action:'cancel'}});
  }
  const cancel=await create();
  const pair=await Promise.all([cancel(),cancel()]);
  assert.ok(pair.every(r=>r.status==='cancelled'));
  const free=async()=> (await b.availability({data:{slug,date,serviceId:'service1'}})).slots.includes('10:00');
  assert.equal(await free(),true);
  await create();await cancel();assert.equal(await free(),false);
});


test("Firestore emulado: criações concorrentes preservam cota por conta", {timeout:30000}, async () => {
  const owner = authFor("quota-local-synthetic");
  const save = makeSaveSite({db,FieldValue});
  const {MAX_SITES_PER_USER:MAX} = require("../../functions/lib/sites");
  const data = {site:{...baseSite,name:"Cota local fictícia"}};
  for(let i=0;i<MAX-1;i++) await save({auth:owner,data});
  const result = await Promise.allSettled([save({auth:owner,data}),save({auth:owner,data})]);
  assert.equal(result.filter(r=>r.status==="fulfilled").length,1);
  assert.equal(result.find(r=>r.status==="rejected").reason.code,"resource-exhausted");
  assert.equal((await db.collection("sites").where("ownerUid","==",owner.uid).get()).size,MAX);
});
