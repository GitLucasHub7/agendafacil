const test = require('node:test');
const assert = require('node:assert/strict');
const { loadPage } = require('../helpers/browser');
test('página inicial apresenta o produto sem redirecionar ou exigir Firebase', async t => {
  const p = await loadPage('index.html', { scripts: ['home.js'], state: { user: { uid: 'alice' } } });
  t.after(() => p.w.close());
  assert.match(p.doc.querySelector('h1').textContent, /faz de melhor/);
  assert.equal(p.calls.init, 0);
  assert.deepEqual(Array.from(p.doc.scripts,s=>s.getAttribute('src')),['home.js']);
  assert.equal(p.doc.querySelectorAll('#model-list button').length,6);
  assert.match(p.doc.querySelector('.early-price').textContent,/21,90/);
  assert.equal(p.doc.querySelector('meta[property="og:image"]').content,'https://agendafacil-online.web.app/agenda-social.jpg');
  assert.ok(p.doc.querySelector('a[href="painel.html"]'));
  assert.equal(p.doc.querySelectorAll('a[href="login.html?cadastro=1&next=editor.html"]').length, 3);
  assert.match(p.doc.querySelector('#plano').textContent, /12 profissionais/);
  assert.equal(p.w.location.pathname, '/index.html');
});
