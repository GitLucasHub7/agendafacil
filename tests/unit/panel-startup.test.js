const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { loadPage } = require('../helpers/browser');
const config = { apiKey: 'fake-key-for-panel-tests', projectId: 'demo-panel' };
const scripts = ['render-shared.js', 'firebase-config.js', 'auth-shared.js'];
const panel = fs.readFileSync(path.join(__dirname, '../../public/painel.js'), 'utf8');
test('falha na inicialização encerra carregamento e apresenta orientação', async t => {
  const p = await loadPage('painel.html', { config, scripts });
  t.after(() => p.w.close());
  p.w.AF.requireUser = async () => { throw new Error('Falha simulada'); };
  p.w.eval(panel);
  await p.tick();
  assert.equal(p.doc.querySelector('#loading-state').hidden, true);
  assert.equal(p.doc.querySelector('#panel-message').hidden, false);
  assert.match(p.doc.querySelector('#panel-message').textContent, /Recarregue/);
});
test('configuração inválida não deixa o painel em carregamento permanente', async t => {
  const p = await loadPage('painel.html', { config: { apiKey: '', projectId: '' }, scripts });
  t.after(() => p.w.close());
  p.w.eval(panel);
  await p.tick();
  assert.equal(p.doc.querySelector('#loading-state').hidden, true);
  assert.equal(p.doc.querySelector('#panel-message').hidden, false);
});

for (const checkout of [false, true]) {
  test(checkout ? 'retorno do pagamento mantém o site escolhido em destaque' :
    'painel ordena abertas, pausadas, pendências e rascunhos sem repetir consultas', async t => {
    const ownerUid = 'demo';
    const site = (name, updated, extra = {}) => ({ownerUid, name, updatedAt:{toMillis:()=>updated}, ...extra});
    const live = (id, updated) => site(id, updated, {published:true, publishedSlug:id, subscriptionId:'paid'});
    const docs = {
      'sites/draft':site('draft', 9),
      'sites/pending':site('pending', 8, {subscriptionId:'pending', subscriptionStatus:'pending'}),
      'sites/paused':live('paused', 7),
      'sites/older':live('older', 2),
      'sites/newer':live('newer', 3),
      'subscriptions/paid':{ownerUid,status:'active'},
      'subscriptions/pending':{ownerUid,status:'pending'}
    };
    const state = {docs, user:{uid:ownerUid,emailVerified:true}, callables:{
      manageSupport:()=>({updates:[]}),
      manageTestPublication:()=>({allowed:false}),
      manageBookings:({action,siteId})=>action==='myTeams' ? {teams:[]} :
        {enabled:siteId!=='paused',services:true,days:true,contact:true}
    }};
    const url='http://localhost/painel.html'+(checkout?'?assinatura=retorno':'');
    const p=await loadPage('painel.html',{config,scripts,state,url});
    t.after(()=>p.w.close());
    if (checkout) p.w.sessionStorage.setItem('af-checkout-site','paused');
    await p.w.eval(panel);
    await p.tick();
    const names=Array.from(p.doc.querySelectorAll('.site-card h2'),el=>el.textContent);
    assert.deepEqual(names,checkout ? ['paused','newer','older','pending','draft'] :
      ['newer','older','paused','pending','draft']);
    assert.equal(p.calls.callable.filter(([,req])=>req?.action==='setupStatus').length,3);
    assert.deepEqual(p.calls.writes,[]);
  });
}
