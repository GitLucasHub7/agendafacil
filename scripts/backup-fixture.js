// Usado exclusivamente pelo ensaio local. Nenhuma credencial ou registro real.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {initializeTestEnvironment,assertFails,assertSucceeds}=require('@firebase/rules-unit-testing');
const projectId='demo-agendafacil-recovery';
assert.equal(process.env.GCLOUD_PROJECT,projectId);
assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:18080');
const action=process.argv[2];
assert.ok(['seed','verify'].includes(action));
const uid='qa-owner-synthetic';
const siteId='qa-site-synthetic';
const fixtures={
  ['sites/'+siteId]:{ownerUid:uid,name:'Negócio fictício',published:true,subscriptionId:'qa-sub'},
  'publicSites/qa-negocio':{siteId,name:'Negócio fictício',segment:'barbershop'},
  'subscriptions/qa-sub':{ownerUid:uid,siteId,status:'active',billingMode:'manual'},
  'bookingSettings/qa-settings':{ownerUid:uid,siteId,enabled:true,days:[1,2],services:[{id:'qa-service',name:'Corte fictício'}]},
  'bookings/qa-booking':{ownerUid:uid,siteId,date:'2030-02-11',time:'10:00',status:'confirmed',cells:['10:00','10:15']},
  'bookingDays/qa-day':{ownerUid:uid,siteId,occupied:{'10:00':'qa-booking','10:15':'qa-booking'}},
  'teamMembers/qa-member':{ownerUid:uid,siteId,uid:'qa-staff-synthetic',professionalId:'qa-pro'},
  'subscriptionInvoices/qa-invoice':{ownerUid:uid,siteId,status:'approved',amountCents:2190},
  'webhookEvents/qa-event':{topic:'payment',status:'processed'},
  'supportTickets/qa-ticket':{ownerUid:uid,siteId,status:'open'},
  'slugClaims/qa-negocio':{ownerUid:uid,siteId,state:'published'},
};
(async()=>{
  const env=await initializeTestEnvironment({projectId,firestore:{rules:fs.readFileSync(path.join(__dirname,'../firestore.rules'),'utf8')}});
  try {
    await env.withSecurityRulesDisabled(async ctx=>{
      const db=ctx.firestore();
      if(action==='seed'){
        for(const key of Object.keys(fixtures)) assert.equal((await db.doc(key).get()).exists,false,'Instância de origem não está vazia');
        for(const [key,value] of Object.entries(fixtures)) await db.doc(key).set(value);
      }
      for(const [key,value] of Object.entries(fixtures)){
        const snap=await db.doc(key).get();
        assert.ok(snap.exists);
        assert.deepEqual(snap.data(),value);
      }
      console.log(`${Object.keys(fixtures).length} documentos sintéticos integralmente conferidos (${action}).`);
    });
    if(action==='verify'){
      const owner=env.authenticatedContext(uid).firestore();
      const stranger=env.authenticatedContext('qa-intruder-synthetic').firestore();
      const anonymous=env.unauthenticatedContext().firestore();
      await assertSucceeds(owner.doc('sites/'+siteId).get());
      await assertSucceeds(owner.doc('subscriptions/qa-sub').get());
      await assertSucceeds(anonymous.doc('publicSites/qa-negocio').get());
      await assertFails(stranger.doc('sites/'+siteId).get());
      await assertFails(stranger.doc('subscriptions/qa-sub').get());
      await assertFails(anonymous.collection('publicSites').get());
      await assertFails(owner.doc('sites/'+siteId).update({published:false}));
      for(const key of Object.keys(fixtures).filter(k=>!k.startsWith('sites/')&&!k.startsWith('subscriptions/')&&!k.startsWith('publicSites/'))){
        for(const db of [owner,stranger,anonymous]) await assertFails(db.doc(key).get());
      }
      console.log('Após importação: isolamento e regras de leitura/escrita conferidos.');
    }
  } finally { await env.cleanup(); }
})().catch(err=>{console.error(err);process.exitCode=1});
