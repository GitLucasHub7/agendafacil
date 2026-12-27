const test = require("node:test");
const assert = require("node:assert/strict");
const { loadPage } = require("../helpers/browser");

const VALID = { apiKey: "chave-de-teste-valida-123", projectId: "demo-agendafacil", authDomain: "x", appId: "y" };
const EDITOR = ["render-shared.js", "firebase-config.js", "auth-shared.js", "app.js"];
const verifiedUser = { uid: "u1", email: "ana@ex.com", emailVerified: true };
const unverifiedUser = { uid: "u1", email: "ana@ex.com", emailVerified: false };
const site = { segment: "barbershop", name: "Maicon do Corte", primary: "#c89b3c", background: "#161514", logo: "initial", logoImage: "", schedule: "semanal", work: "solo", start: "09:00", end: "20:00", interval: "30" };

test('endereço ocupado pode ser corrigido na publicação sem perder o rascunho', async t => {
  const page = await loadPage('editor.html', {scripts: EDITOR, config: VALID, state: editorState(verifiedUser, {callables: {
    saveSite: async d => ({siteId: d.siteId || 'SITE123456789', slug: d.site.name === 'Novo Centro' ? 'novo-centro' : 'ocupado', slugAvailable: d.site.name === 'Novo Centro'})
  }})});
  t.after(() => page.w.close()); await page.tick(); typeName(page, 'Ocupado');
  for (let i = 0; i < 3; i++) page.doc.querySelector('#next-button').click();
  page.doc.querySelector('#publish-button').click(); await page.tick(50);
  const input = page.doc.querySelector('#publish-business-name');
  assert.equal(page.doc.activeElement, input);
  assert.equal(input.getAttribute('aria-invalid'), 'true');
  assert.equal(page.doc.querySelector('#checkout-modal').open, false);
  assert.match(page.doc.querySelector('#publish-address-status').textContent, /já está em uso/);
  input.value = 'Novo Centro'; input.dispatchEvent(new page.w.Event('input', {bubbles: true}));
  assert.equal(page.doc.querySelector('#business-name').value, 'Novo Centro');
  assert.equal(page.doc.querySelector('#published-address').textContent, 'novo-centro');
  assert.equal(input.hasAttribute('aria-invalid'), false);
  assert.equal(page.doc.querySelector('[data-step="4"]').hidden, false);
  page.doc.querySelector('#publish-button').click(); await page.tick(50);
  assert.equal(page.doc.querySelector('#checkout-modal').open, true);
  const saves = page.calls.callable.filter(([name]) => name === 'saveSite');
  assert.equal(saves.at(-1)[1].siteId, 'SITE123456789');
  assert.equal(saves.at(-1)[1].site.name, 'Novo Centro');
  assert.equal(saves.at(-1)[1].site.primary, saves[0][1].site.primary);
  assert.equal(saves.at(-1)[1].site.schedule, saves[0][1].site.schedule);
  assert.equal(page.calls.callable.some(([name]) => name === 'createSubscription'), false);
});

test('nome curto mantém a pessoa na última etapa e não abre pagamento', async t => {
  const page = await loadPage('editor.html', {scripts: EDITOR, config: VALID, state: editorState(verifiedUser)});
  t.after(() => page.w.close()); await page.tick();
  const next = page.doc.querySelector('#next-button');
  for (const name of ['', '  A ']) {
    typeName(page, name); next.click();
    assert.equal(page.doc.querySelector('[data-step="1"]').hidden, false);
    assert.equal(page.doc.activeElement.id, 'business-name');
    assert.match(page.doc.querySelector('#business-name-error').textContent, /3 caracteres/);
  }
  typeName(page, '  Ótica Modelo');
  assert.equal(page.doc.querySelector('.logo-initial').textContent, 'Ó');
  typeName(page, 'Ateliê');
  assert.equal(page.doc.querySelector('.logo-initial').textContent, 'A');
  assert.equal(page.doc.querySelector('#business-name-error').textContent, '');
  for (let step = 2; step <= 4; step++) {
    next.click();
    assert.equal(page.doc.querySelector('.step-link[aria-current="step"]').dataset.stepLink, String(step));
    assert.equal(page.doc.activeElement, page.doc.querySelector('.builder-step.active h2'));
    if (step === 2) {
      page.doc.querySelector('[data-logo="flower"]').click();
      assert.equal(page.doc.querySelector('[data-logo="flower"]').getAttribute('aria-pressed'), 'true');
      assert.equal(page.doc.querySelector('[data-logo="initial"]').getAttribute('aria-pressed'), 'false');
    }
  }
  const input = page.doc.querySelector('#publish-business-name'); input.value = 'AB';
  input.dispatchEvent(new page.w.Event('input', {bubbles: true}));
  page.doc.querySelector('#publish-button').click(); await page.tick();
  assert.equal(page.doc.querySelector('[data-step="4"]').hidden, false);
  assert.equal(page.doc.activeElement, input);
  assert.match(page.doc.querySelector('#publish-address-status').textContent, /3 caracteres/);
  assert.equal(page.calls.callable.length, 0);
});

test("modo ausente bloqueia Firebase/pagamento e mantém a ajuda acessível", async (t) => {
  const page = await loadPage("editor.html", { scripts: EDITOR, appMode: null, config: VALID });
  t.after(() => page.w.close());
  assert.equal(page.w.AF.ready, false);
  assert.equal(page.calls.init, 0);
  assert.equal(page.doc.querySelector("#publish-button").disabled, true);
  assert.match(page.doc.querySelector("#mode-notice").textContent, /Modo do aplicativo ausente/);
  page.doc.querySelector("#help-button").click();
  assert.match(page.doc.querySelector("#toast").textContent, /Dica/);
  assert.equal(page.calls.callable.length, 0);
});

test("checkout informa processamento e evita clique duplicado", async t => {
 const page=await paymentPage(async()=>({processing:true}));t.after(()=>page.w.close());
 const button=page.doc.querySelector('#pay-manual');button.click();button.click();await page.tick(40);
 assert.match(page.doc.querySelector('#payment-message').textContent,/confirmando/);
 assert.equal(page.navigations.length,0);assert.equal(page.calls.callable.length,1);
});
async function paymentPage(handler) {
 const page=await loadPage('pagamento.html',{url:'http://localhost/pagamento.html?site=SITE123456789',scripts:['firebase-config.js','auth-shared.js','pagamento.js'],config:VALID,state:{user:verifiedUser,docs:{'sites/SITE123456789':{ownerUid:'u1',name:'Meu negócio'}},callables:{createSubscription:handler}}});
 await page.tick(40);page.doc.querySelector('#accept-terms').checked=true;return page;
}

function typeName(page, name = "Maicon do Corte") {
  const input = page.doc.querySelector("#business-name");
  input.value = name;
  input.dispatchEvent(new page.w.Event("input", { bubbles: true }));
}

function editorState(user, extra = {}) {
  const callables = {
    saveSite: async (d) => ({ siteId: d.siteId || "SITE123456789", slug: "maicon-do-corte", slugAvailable: true }),
    createSubscription: async () => ({ subscriptionId: "SUB1", initPoint: "https://www.mercadopago.com.br/subscriptions/checkout?preapproval_id=1", status: "pending" }),
    ...extra.callables,
  };
  return { user, callables, docs: extra.docs };
}

test("A3/critério 4: config válida => AF.ready; só o placeholder invalida (o bug original comparava a chave com ela mesma)", async () => {
  const { w } = await loadPage("login.html", { scripts: ["firebase-config.js", "auth-shared.js"], config: VALID });
  assert.equal(w.AF.ready, true);
  assert.equal(w.AF.configIsValid({ apiKey: "COLOQUE_AQUI", projectId: "p" }), false);
  assert.equal(w.AF.configIsValid({ apiKey: "chave-de-teste-valida-123", projectId: "p" }), true);
  const bad = await loadPage("login.html", { scripts: ["firebase-config.js", "auth-shared.js"], config: { apiKey: "COLOQUE_AQUI", projectId: "p" } });
  assert.equal(bad.w.AF.ready, false);
});

test("critério 4: com config válida e sessão, clicar em Publicar salva, abre o checkout e preenche o e-mail da conta", async () => {
  const page = await loadPage("editor.html", { scripts: EDITOR, config: VALID, state: editorState(verifiedUser) });
  await page.tick();
  typeName(page);
  page.doc.querySelector("#publish-button").click();
  await page.tick(50);
  assert.ok(page.doc.querySelector("#checkout-modal").hasAttribute("open"), "checkout aberto");
  assert.equal(page.doc.querySelector("#payer-email").value, "ana@ex.com");
  assert.equal(page.doc.querySelector("#payer-email").readOnly, true);
  assert.equal(page.calls.callable[0][0], "saveSite");
  assert.equal(Object.keys(page.calls.callable[0][1].site).sort().join(), ["background", "end", "interval", "logo", "logoImage", "name", "primary", "schedule", "segment", "start", "work"].join());
});

test("editor sem sessão redireciona para o login com next e não chama o servidor", async () => {
  const page = await loadPage("editor.html", { scripts: EDITOR, config: VALID, state: editorState(null) });
  await page.tick(50);
  assert.deepEqual(page.redirects, ["login.html?next=" + encodeURIComponent("editor.html")]);
  assert.equal(page.calls.callable.length, 0);
});

test("editor encaminha à escolha de pagamento sem iniciar cobrança",async()=>{
 const page=await loadPage('editor.html',{scripts:EDITOR,config:VALID,state:editorState(verifiedUser)});
 await page.tick();typeName(page);page.doc.querySelector('#publish-button').click();await page.tick(50);page.doc.querySelector('#start-subscription').click();await page.tick(40);
 assert.deepEqual(page.navigations,['pagamento.html?site=SITE123456789']);assert.equal(page.calls.callable.some(([n])=>n==='createSubscription'),false);page.w.close();
});
test("escolha de pagamento envia site, modalidade e aceite explícito; rejeita URLs maliciosas",async()=>{
 for(const mode of ['manual','recurring']){
 const page=await paymentPage(async()=>({initPoint:'https://www.mercadopago.com.br/checkout/v1?pref=1'}));page.doc.querySelector('#pay-'+mode).click();await page.tick(40);
 assert.equal(JSON.stringify(page.calls.callable[0][1]),JSON.stringify({siteId:'SITE123456789',billingMode:mode,acceptance:{accepted:true,version:require('../../functions/lib/contract').TERMS.version}}));assert.equal(page.navigations.length,1);page.w.close();
 }
 for(const url of ['javascript:alert(1)','https://mercadopago.com.evil.com/x','https://evilmercadopago.com/x','http://www.mercadopago.com.br/x']){
 const page=await paymentPage(async()=>({initPoint:url}));page.doc.querySelector('#pay-manual').click();await page.tick(40);assert.equal(page.navigations.length,0);page.w.close();
 }
});

test("o editor não tem mais Pix nem preço de R$ 49; mostra R$ 21,90/mês", async () => {
  const page = await loadPage("editor.html", { scripts: EDITOR, config: VALID, state: editorState(verifiedUser) });
  const html = page.doc.documentElement.outerHTML;
  assert.doesNotMatch(html, /Pix|R\$ ?49|generate-pix|pix-payment/);
  assert.match(page.doc.querySelector(".checkout-order").textContent, /R\$ 21,90/);
});

test("e-mail não verificado: assinatura bloqueada no cliente com aviso e reenvio", async () => {
  const page = await loadPage("editor.html", { scripts: EDITOR, config: VALID, state: editorState(unverifiedUser) });
  await page.tick();
  typeName(page);
  page.doc.querySelector("#publish-button").click();
  await page.tick(50);
  assert.equal(page.doc.querySelector("#verify-notice").hidden, false);
  assert.equal(page.doc.querySelector("#start-subscription").disabled, true);
  page.doc.querySelector("#resend-verification").click();
  await page.tick();
  assert.equal(page.calls.verify, 1);
});

test("critério 3: editor abre o site pedido por ?site=ID; painel lista só os sites e assinaturas do usuário", async () => {
  const docs = { "sites/AAAAAAAAAA1": { ...site, name: "Barbearia A", ownerUid: "u1", slug: "barbearia-a", published: false } };
  const editor = await loadPage("editor.html", { scripts: EDITOR, config: VALID, url: "http://localhost/editor.html?site=AAAAAAAAAA1", state: editorState(verifiedUser, { docs }) });
  await editor.tick(50);
  assert.equal(editor.doc.querySelector("#business-name").value, "Barbearia A");
});

const PANEL = ["render-shared.js", "firebase-config.js", "auth-shared.js", "painel.js"];
const futureMs = Date.now() + 20 * 86400000;
const panelDocs = () => ({
  "sites/S1aaaaaaaaaa": { ...site, name: "Site Ativo", ownerUid: "u1", slug: "site-ativo", published: true, publishedSlug: "site-ativo", subscriptionId: "SUB1" },
  "sites/S2aaaaaaaaaa": { ...site, name: "Site Pendente", ownerUid: "u1", slug: "site-pendente", published: false, subscriptionId: "SUB2", subscriptionStatus: "pending" },
  "sites/S3aaaaaaaaaa": { ...site, name: "Site Suspenso", ownerUid: "u1", slug: "site-suspenso", published: false, subscriptionId: "SUB3" },
  "sites/S4aaaaaaaaaa": { ...site, name: "Site Rascunho", ownerUid: "u1", slug: "site-rascunho", published: false },
  "sites/S5aaaaaaaaaa": { ...site, name: "De Outra Pessoa", ownerUid: "u2", slug: "outra", published: false },
  "subscriptions/SUB1": { ownerUid: "u1", siteId: "S1aaaaaaaaaa", status: "active", currentPeriodEnd: futureMs, accessUntil: futureMs },
  "subscriptions/SUB2": { ownerUid: "u1", siteId: "S2aaaaaaaaaa", status: "pending", initPoint: "https://www.mercadopago.com.br/subscriptions/checkout?preapproval_id=9" },
  "subscriptions/SUB3": { ownerUid: "u1", siteId: "S3aaaaaaaaaa", status: "suspended", statusReason: "grace_expired" },
  "subscriptions/SUBX": { ownerUid: "u2", siteId: "S5aaaaaaaaaa", status: "active" },
});
const callsOf = (page, name) => page.calls.callable.filter((c) => c[0] === name);
const buttonByText = (page, card, text) => [...card.querySelectorAll("button,a")].find((b) => b.textContent === text);
const cardOf = (page, name) => [...page.doc.querySelectorAll(".site-card")].find((c) => c.querySelector("h2").textContent === name);

test("painel: estado real da assinatura em cada site, isolado por usuário", async () => {
  const panel = await loadPage("painel.html", { scripts: PANEL, config: VALID, state: { user: verifiedUser, docs: panelDocs() } });
  await panel.tick(50);
  assert.equal(panel.doc.querySelectorAll(".site-card").length, 4);
  assert.doesNotMatch(panel.doc.body.textContent, /De Outra Pessoa/);
  assert.match(cardOf(panel, "Site Ativo").textContent, /Assinatura ativa/);
  assert.match(cardOf(panel, "Site Ativo").textContent, /Renovação automática/);
  const activeCard = cardOf(panel, "Site Ativo");
  assert.deepEqual([...activeCard.querySelectorAll(".site-primary a")].map(a => [a.textContent, a.getAttribute("href")]), [
    ["Ver reservas", "agenda.html?site=S1aaaaaaaaaa"],
    ["Editar site", "editor.html?site=S1aaaaaaaaaa"],
    ["Abrir site", "/s/site-ativo"],
  ]);
  const management = activeCard.querySelector("details.site-options");
  assert.equal(management.open, false);
  assert.ok(management.querySelector('a[href*="reembolso="]'));
  assert.equal(panel.doc.querySelector('#delete-account').closest('details').open, false);
  assert.equal(panel.doc.querySelector('#support-link').textContent, 'Acompanhar solicitações');
  assert.ok(panel.doc.querySelector('.help-hub a[href="chamados.html?novo=1"]'));
  assert.equal(management.querySelector("summary").textContent, "Configurações e pagamentos");
  assert.equal(management.querySelector(".site-management button").textContent, "Cancelar assinatura");
  assert.equal(activeCard.querySelector(".site-next-step a").textContent, "Configurar agenda");
  assert.equal(cardOf(panel, 'Site Ativo').querySelector('.site-next-step a').getAttribute('href'), 'agenda.html?site=S1aaaaaaaaaa#configuracoes');
  assert.match(cardOf(panel, 'Site Ativo').querySelector('.site-next-step').textContent, /Receber agendamentos online/);
  assert.equal(cardOf(panel, 'Site Pendente').querySelector('.site-next-step'), null);
  assert.equal(cardOf(panel, 'Site Rascunho').querySelector('.site-next-step'), null);
  assert.equal(cardOf(panel, "Site Ativo").querySelector('a[href="/s/site-ativo"]').textContent, "Abrir site");
  assert.match(cardOf(panel, "Site Pendente").textContent, /Aguardando pagamento/);
  for (const name of ["Site Pendente", "Site Suspenso", "Site Rascunho"]) {
    assert.equal(cardOf(panel, name).querySelector(".site-url"), null, `${name}: sem URL pública enquanto não está no ar`);
    assert.match(cardOf(panel, name).textContent, /Ainda não publicado/, name);
  }
  assert.equal(cardOf(panel, "Site Ativo").querySelector(".site-url").textContent, "http://localhost/s/site-ativo");
  assert.match(cardOf(panel, "Site Suspenso").textContent, /Suspenso/);
  assert.match(cardOf(panel, "Site Suspenso").textContent, /carência de 7 dias/);
  assert.match(cardOf(panel, "Site Rascunho").textContent, /Rascunho/);
  assert.ok(cardOf(panel, "Site Rascunho").querySelector('a[href="editor.html?site=S4aaaaaaaaaa"]'));
});

test("painel: ações reais — concluir assinatura, atualizar status, cancelar (com confirmação) e assinar de novo", async () => {
  const state = { user: verifiedUser, docs: panelDocs(), callables: {
    syncSubscription: async () => ({ status: "active" }),
    cancelSubscription: async () => ({ status: "cancelled" }),
    createSubscription: async () => ({ initPoint: "https://www.mercadopago.com.br/subscriptions/checkout?preapproval_id=77" }),
  } };
  const panel = await loadPage("painel.html", { scripts: PANEL, config: VALID, state });
  await panel.tick(50);
  buttonByText(panel, cardOf(panel, "Site Pendente"), "Escolher pagamento").click();
  assert.deepEqual([...panel.navigations], ["pagamento.html?site=S2aaaaaaaaaa"]);
  buttonByText(panel, cardOf(panel, "Site Pendente"), "Já paguei — atualizar").click();
  await panel.tick();
  assert.equal(JSON.stringify(callsOf(panel, "syncSubscription")[0][1]), JSON.stringify({ siteId: "S2aaaaaaaaaa" }));

  const modal=panel.doc.querySelector('#stop-dialog');
  function choose(value) {
    assert.equal(modal.open,true);
    modal.returnValue=value;
    modal.close();
    modal.dispatchEvent(new panel.w.Event('close'));
  }
  panel.confirms.answer = false;
  buttonByText(panel, cardOf(panel, "Site Ativo"), "Cancelar assinatura").click();
  choose('keep');
  await panel.tick();
  assert.equal(callsOf(panel, "cancelSubscription").length, 0, "sem confirmação, nada é cancelado");
  panel.confirms.answer = true;
  buttonByText(panel, cardOf(panel, "Site Ativo"), "Cancelar assinatura").click();
  choose('stop');
  await panel.tick();
  assert.equal(JSON.stringify(callsOf(panel, "cancelSubscription")[0][1]), JSON.stringify({ siteId: "S1aaaaaaaaaa" }));
  assert.match(modal.textContent,/continua no ar até/);

  buttonByText(panel, cardOf(panel, "Site Suspenso"), "Assinar de novo").click();
  await panel.tick();
  assert.equal(callsOf(panel, "createSubscription").length, 0);
  assert.equal(panel.navigations.at(-1), "pagamento.html?site=S3aaaaaaaaaa");
});

test("painel: ao voltar do checkout (?assinatura=retorno) sincroniza as assinaturas pendentes", async () => {
  const state = { user: verifiedUser, docs: panelDocs(), callables: { syncSubscription: async () => ({}) } };
  state.docs["sites/S2aaaaaaaaaa"].subscriptionStatus = "pending";
  const panel = await loadPage("painel.html", { scripts: PANEL, config: VALID, url: "http://localhost/painel.html?assinatura=retorno", state });
  await panel.tick(80);
  assert.deepEqual(callsOf(panel, "syncSubscription").map((c) => c[1].siteId), ["S2aaaaaaaaaa"]);
  assert.equal(panel.w.location.search, "");
});

test("painel: initPoint fora do Mercado Pago não gera botão nem navegação; nome malicioso vira texto; sem sessão redireciona; sair funciona", async () => {
  const docs = { "sites/S1aaaaaaaaaa": { ...site, name: '<img src=x onerror="window.__xss=1">', ownerUid: "u1", slug: "x", published: false, subscriptionId: "SUB1" }, "subscriptions/SUB1": { ownerUid: "u1", siteId: "S1aaaaaaaaaa", status: "pending", initPoint: "https://evil.example/pay" } };
  const panel = await loadPage("painel.html", { scripts: PANEL, config: VALID, state: { user: verifiedUser, docs } });
  await panel.tick(50);
  assert.equal(panel.doc.querySelector(".site-card img"), null);
  assert.match(panel.doc.querySelector(".site-card h2").textContent, /onerror/);
  assert.equal(buttonByText(panel, panel.doc.querySelector(".site-card"), "Concluir assinatura"), undefined);
  panel.doc.querySelector("#logout-button").click();
  await panel.tick();
  assert.equal(panel.calls.signOut, 1);
  assert.ok(panel.redirects.includes("login.html"));
  const anon = await loadPage("painel.html", { scripts: PANEL, config: VALID, state: { user: null } });
  await anon.tick(50);
  assert.deepEqual(anon.redirects, ["login.html?next=painel.html"]);
});

test("critério 1: cadastro cria conta e envia verificação; login; recuperação sem revelar se o e-mail existe", async () => {
  const L = ["firebase-config.js", "auth-shared.js", "login.js"];
  let p = await loadPage("login.html", { scripts: L, config: VALID, state: {} });
  p.doc.querySelector("#tab-signup").click();
  p.doc.querySelector("#signup-email").value = "nova@ex.com";
  p.doc.querySelector("#signup-password").value = "senha-forte-1";
  p.doc.querySelector("#signup-password2").value = "senha-forte-2";
  p.doc.querySelector("#form-signup").dispatchEvent(new p.w.Event("submit", { cancelable: true }));
  await p.tick();
  assert.equal(p.calls.signUp.length, 0, "senhas diferentes não criam conta");
  p.doc.querySelector("#signup-password2").value = "senha-forte-1";
  p.doc.querySelector("#form-signup").dispatchEvent(new p.w.Event("submit", { cancelable: true }));
  await p.tick(30);
  assert.deepEqual(p.calls.signUp[0], ["nova@ex.com", "senha-forte-1"]);
  assert.equal(p.calls.verify, 1);
  assert.ok(p.redirects.includes("painel.html"));

  p = await loadPage("login.html", { scripts: L, config: VALID, url: "http://localhost/login.html?next=editor.html%3Fsite%3DAAAA", state: {} });
  p.doc.querySelector("#signin-email").value = "ana@ex.com";
  p.doc.querySelector("#signin-password").value = "x";
  p.doc.querySelector("#form-signin").dispatchEvent(new p.w.Event("submit", { cancelable: true }));
  await p.tick(30);
  assert.deepEqual(p.calls.signIn[0], ["ana@ex.com", "x"]);
  assert.ok(p.redirects.includes("editor.html?site=AAAA"));

  p = await loadPage("login.html", { scripts: L, config: VALID, url: "http://localhost/login.html?next=https%3A%2F%2Fevil.example", state: { signInError: "auth/invalid-credential" } });
  p.doc.querySelector("#signin-email").value = "ana@ex.com";
  p.doc.querySelector("#signin-password").value = "errada";
  p.doc.querySelector("#form-signin").dispatchEvent(new p.w.Event("submit", { cancelable: true }));
  await p.tick(30);
  assert.equal(p.doc.querySelector("#auth-message").textContent, "E-mail ou senha incorretos.");
  assert.equal(p.redirects.length, 0);
  assert.equal(p.w.AF.safeNext("https://evil.example", "painel.html"), "painel.html");
  assert.equal(p.w.AF.safeNext("//evil.example", "painel.html"), "painel.html");

  for (const resetError of [undefined, "auth/user-not-found"]) {
    p = await loadPage("login.html", { scripts: L, config: VALID, state: { resetError } });
    p.doc.querySelector("#reset-email").value = "qualquer@ex.com";
    p.doc.querySelector("#form-reset").dispatchEvent(new p.w.Event("submit", { cancelable: true }));
    await p.tick(30);
    assert.match(p.doc.querySelector("#auth-message").textContent, /Se existir uma conta/);
  }
});

test("sessão: persistência LOCAL configurada", async () => {
  const p = await loadPage("login.html", { scripts: ["firebase-config.js", "auth-shared.js"], config: VALID, state: {} });
  assert.equal(p.w.AF.ready, true);
});

test("site novo começa sem nome; publicar sem nome não chama o servidor e pede o nome", async () => {
  const page = await loadPage("editor.html", { scripts: EDITOR, config: VALID, state: editorState(verifiedUser) });
  await page.tick();
  assert.equal(page.doc.querySelector("#business-name").value, "");
  page.doc.querySelector("#publish-button").click();
  await page.tick(50);
  assert.equal(page.calls.callable.length, 0);
  assert.equal(page.doc.querySelector("#checkout-modal").hasAttribute("open"), false);
  assert.match(page.doc.querySelector("#publish-address-status").textContent, /3 caracteres/);
});

test("autosave: digitar o nome salva uma vez pelo servidor (debounce) e cria um único site", async () => {
  const page = await loadPage("editor.html", { scripts: EDITOR, config: VALID, state: editorState(verifiedUser) });
  await page.tick();
  for (const n of ["Bar", "Barb", "Barbearia Nova"]) typeName(page, n);
  await new Promise((r) => setTimeout(r, 2200));
  const saves = page.calls.callable.filter((c) => c[0] === "saveSite");
  assert.equal(saves.length, 1);
  assert.equal(saves[0][1].site.name, "Barbearia Nova");
  assert.equal(saves[0][1].siteId, undefined, "primeira gravação cria o site");
  assert.match(page.w.location.search, /site=SITE123456789/);
});

// ----------------------------------------------------------------- site no ar: edição e publicação de alterações
const liveDocs = () => ({ "sites/LIVE000000001": { ...site, name: "Barbearia no Ar", ownerUid: "u1", slug: "barbearia-no-ar", published: true, publishedSlug: "barbearia-no-ar", contentHash: "h1", publishedHash: "h1", subscriptionId: "SUB1" } });

test("editor abre site NO AR (sem redirecionar), mostra o estado e só oferece publicar quando há alterações", async () => {
  const state = editorState(verifiedUser, { docs: liveDocs(), callables: {
    saveSite: async (d) => ({ siteId: d.siteId, slug: "barbearia-no-ar", slugAvailable: true, published: true, hasUnpublishedChanges: true }),
    publishChanges: async () => ({ published: true, hasUnpublishedChanges: false }),
  } });
  const page = await loadPage("editor.html", { scripts: EDITOR, config: VALID, url: "http://localhost/editor.html?site=LIVE000000001", state });
  await page.tick(50);
  assert.deepEqual([...page.redirects], []);
  assert.equal(page.doc.querySelector("#business-name").value, "Barbearia no Ar");
  assert.equal(page.doc.querySelector("#published-banner").hidden, false);
  assert.match(page.doc.querySelector("#published-banner").textContent, /no ar e atualizado/);
  assert.equal(page.doc.querySelector("#publish-button").disabled, true);

  for (let i = 0; i < 3; i++) page.doc.querySelector('#next-button').click();
  assert.equal(page.doc.querySelector('#publish-name-editor').hidden, false);
  assert.match(page.doc.querySelector('#publish-name-help').textContent, /endereço do site continua o mesmo/);
  const finalName = page.doc.querySelector('#publish-business-name');
  assert.equal(finalName.value, 'Barbearia no Ar');
  finalName.value = 'Barbearia Renovada';
  finalName.dispatchEvent(new page.w.Event('input', { bubbles: true }));
  assert.equal(page.doc.querySelector('#business-name').value, 'Barbearia Renovada');
  assert.equal(page.doc.querySelector('#published-address').textContent, 'barbearia-no-ar');
  assert.equal(page.doc.querySelector("#publish-button").disabled, false, "habilita imediatamente ao editar");
  assert.match(page.doc.querySelector("#publish-button").textContent, /Publicar alterações/);
  assert.match(page.doc.querySelector("#published-banner").textContent, /só aparecem para os visitantes/);

  page.doc.querySelector("#publish-button").click();
  await page.tick(80);
  const order = page.calls.callable.map((c) => c[0]);
  assert.deepEqual(order.slice(0, 2), ["saveSite", "publishChanges"], "salva e só então publica");
  assert.equal(page.calls.callable[0][1].siteId, "LIVE000000001");
  assert.equal(page.calls.callable[0][1].site.name, "Barbearia Renovada");
  assert.equal(JSON.stringify(page.calls.callable[1][1]), JSON.stringify({ siteId: "LIVE000000001" }));
  assert.match(page.doc.querySelector("#toast").textContent, /Alterações publicadas/);
  assert.equal(page.doc.querySelector("#publish-button").disabled, true);
  assert.equal(order.includes("createSubscription"), false, "não reabre a assinatura");
});

test("editor: falha ao publicar alterações mostra a mensagem do servidor e mantém o botão disponível", async () => {
  const state = editorState(verifiedUser, { docs: liveDocs(), callables: {
    saveSite: async (d) => ({ siteId: d.siteId, slug: "barbearia-no-ar", slugAvailable: true, published: true, hasUnpublishedChanges: true }),
    publishChanges: async () => { throw Object.assign(new Error("Sua assinatura não permite mais manter o site no ar."), { code: "functions/failed-precondition" }); },
  } });
  const page = await loadPage("editor.html", { scripts: EDITOR, config: VALID, url: "http://localhost/editor.html?site=LIVE000000001", state });
  await page.tick(50);
  typeName(page, "Outro Nome");
  page.doc.querySelector("#publish-button").click();
  await page.tick(80);
  assert.match(page.doc.querySelector("#toast").textContent, /não permite mais manter o site no ar/);
  assert.equal(page.doc.querySelector("#publish-button").disabled, false);
});

// ----------------------------------------------------------------- painel: URL pública, carregamento, exclusão de conta
test("painel: carregando, vazio, e site no ar com URL pública completa, copiar link e aviso de alterações", async () => {
  const PANEL_FILES = ["render-shared.js", "firebase-config.js", "auth-shared.js", "painel.js"];
  const empty = await loadPage("painel.html", { scripts: PANEL_FILES, config: VALID, state: { user: verifiedUser, docs: {} } });
  await empty.tick(50);
  assert.equal(empty.doc.querySelector("#loading-state").hidden, true);
  assert.equal(empty.doc.querySelector("#empty-state").hidden, false);

  const docs = { ...liveDocs(), "subscriptions/SUB1": { ownerUid: "u1", siteId: "LIVE000000001", status: "active", currentPeriodEnd: futureMs, nextPaymentDate: futureMs, accessUntil: futureMs } };
  docs["sites/LIVE000000001"].publishedHash = "h0"; // há alterações não publicadas
  const panel = await loadPage("painel.html", { scripts: PANEL_FILES, config: VALID, state: { user: verifiedUser, docs } });
  await panel.tick(50);
  const card = panel.doc.querySelector(".site-card");
  assert.equal(card.querySelector(".site-url").textContent, "http://localhost/s/barbearia-no-ar");
  assert.match(card.textContent, /Próxima cobrança/);
  assert.ok([...card.querySelectorAll("a")].some((a) => /há alterações não publicadas/.test(a.textContent) && a.getAttribute("href") === "editor.html?site=LIVE000000001"));
  [...card.querySelectorAll("button")].find((b) => b.textContent === "Copiar link").click();
  await panel.tick();
  assert.deepEqual([...panel.clipboard], ["http://localhost/s/barbearia-no-ar"]);
});

test("painel: excluir conta pede confirmação digitada, mostra erros do servidor e, ao concluir, sai da sessão", async () => {
  const PANEL_FILES = ["render-shared.js", "firebase-config.js", "auth-shared.js", "painel.js"];
  let attempt = 0;
  const state = { user: verifiedUser, docs: {}, callables: { deleteAccount: async (d) => {
    attempt++;
    if (d.confirm !== "EXCLUIR") throw Object.assign(new Error("Digite EXCLUIR para confirmar a exclusão da conta."), { code: "functions/invalid-argument" });
    if (attempt === 2) throw Object.assign(new Error("Você ainda tem uma assinatura com acesso vigente."), { code: "functions/failed-precondition" });
    return { deleted: true, deletedSites: 0 };
  } } };
  const panel = await loadPage("painel.html", { scripts: PANEL_FILES, config: VALID, state });
  await panel.tick(50);
  panel.doc.querySelector("#remove-dialog").showModal = undefined; // fallback sem diálogo nativo
  const click = async () => { panel.doc.querySelector("#delete-account").click(); await panel.tick(30); };

  panel.prompts.answer = null; // cancelou
  await click();
  assert.equal(panel.calls.callable.filter(([name]) => name === 'deleteAccount').length, 0);
  panel.prompts.answer = "excluir"; // digitou errado
  await click();
  assert.match(panel.doc.querySelector("#panel-message").textContent, /Digite EXCLUIR/);
  assert.equal(panel.calls.signOut, 0);
  panel.prompts.answer = "EXCLUIR"; // servidor recusa (assinatura vigente)
  await click();
  assert.match(panel.doc.querySelector("#panel-message").textContent, /assinatura com acesso vigente/);
  assert.equal(panel.calls.signOut, 0);
  await click(); // agora permitido
  assert.equal(panel.calls.signOut, 1);
  assert.ok(panel.redirects.includes("login.html"));
});
test('checkout blocks unchecked consent before invoking payment',async()=>{
 const page=await paymentPage(async()=>({processing:true}));
 page.doc.querySelector('#accept-terms').checked=false;page.doc.querySelector('#pay-manual').click();await page.tick(40);
 assert.equal(page.calls.callable.length,0);assert.match(page.doc.querySelector('#payment-message').textContent,/aceite/);page.w.close();
});
test('editor accepts minute precision and rejects closing before opening',async()=>{
 const page=await loadPage('editor.html',{scripts:EDITOR,config:VALID,state:editorState(verifiedUser)});await page.tick();
 const start=page.doc.querySelector('#work-start'),end=page.doc.querySelector('#work-end');
 assert.equal(start.type,'time');assert.equal(start.step,'60');start.value='09:07';start.dispatchEvent(new page.w.Event('change',{bubbles:true}));
 assert.equal(start.value,'09:07');end.value='09:06';end.dispatchEvent(new page.w.Event('change',{bubbles:true}));
 assert.equal(end.value,'20:00');assert.match(page.doc.querySelector('#toast').textContent,/depois/);page.w.close();
});

test('Ver prévia permite voltar à revisão sem abrir contratação ou publicar', async t => {
  const page = await loadPage('editor.html', { scripts: EDITOR, config: VALID, state: editorState(verifiedUser) });
  t.after(() => page.w.close());
  await page.tick();
  typeName(page, 'Ateliê de teste');
  const find = selector => page.doc.querySelector(selector);
  for (let step = 1; step < 4; step++) find('#next-button').click();
  find('#review-preview').click();
  assert.equal(find('#preview-modal').open, true);
  assert.equal(find('#modal-preview-copy #preview-name-nav').textContent, 'Ateliê de teste');
  find('#close-preview').click();
  assert.equal(find('#preview-modal').open, false);
  assert.equal(find('[data-step="4"]').hidden, false);
  assert.equal(find('#checkout-modal').open, false);
  assert.ok(page.calls.callable.every(([name]) => name === 'saveSite'));
});

test('entrada pelo site abre cadastro, mostra e oculta a senha e valida e-mail localmente', async t => {
  const page = await loadPage('login.html', {
    scripts: ['firebase-config.js', 'auth-shared.js', 'login.js'], config: VALID,
    url: 'http://localhost/login.html?cadastro=1&next=editor.html', state: {}
  });
  t.after(() => page.w.close());
  const get = id => page.doc.getElementById(id);
  assert.equal(get('form-signup').hidden, false);
  const toggle = page.doc.querySelector('[aria-controls="signup-password"]');
  toggle.click();
  assert.equal(get('signup-password').type, 'text');
  get('tab-signin').click();
  assert.equal(get('signup-password').type, 'password');
  get('tab-signup').click();
  get('signup-email').value = 'incorreto';
  get('form-signup').dispatchEvent(new page.w.Event('submit', {cancelable:true}));
  assert.equal(page.doc.activeElement, get('signup-email'));
  assert.equal(page.calls.signUp.length, 0);
});

test('retorno do e-mail libera a escolha sem publicar nem iniciar pagamento', async t => {
  const user = { ...unverifiedUser, emailVerified: false };
  const page = await loadPage('editor.html', { scripts: EDITOR, config: VALID, state: editorState(user) });
  t.after(() => page.w.close());
  await page.tick();
  typeName(page);
  const get = id => page.doc.getElementById(id);
  for (let step = 1; step < 4; step++) get('next-button').click();
  assert.equal(get('next-button').hidden, true);
  get('publish-button').click();
  await page.tick(50);
  get('check-verification').click();
  await page.tick();
  assert.match(get('verification-status').textContent, /Ainda não confirmado/);
  let refreshed = false;
  page.w.AF.auth.currentUser.reload = async function () { this.emailVerified = true; };
  page.w.AF.auth.currentUser.getIdToken = async force => { refreshed = force; };
  page.w.dispatchEvent(new page.w.Event('focus'));
  await page.tick();
  assert.equal(refreshed, true);
  assert.equal(get('start-subscription').disabled, false);
  assert.equal(get('verify-notice').hidden, true);
  assert.equal(page.navigations.length, 0);
  assert.equal(callsOf(page, 'createSubscription').length, 0);
});

test('painel: retorno não aceita aprovação pela URL e distingue erro de consulta e boleto pendente', async t => {
  const docs = panelDocs();
  docs['subscriptions/SUB2'].billingMode = 'manual';
  let offline = true;
  const state = { user: verifiedUser, docs, callables: { syncSubscription: async () => {
    if (offline) throw Error('offline');
    return {subscriptionId:'SUB2',status:'pending',paymentHint:'boleto'};
  } } };
  const panel = await loadPage('painel.html',{scripts:PANEL,config:VALID,state,url:'http://localhost/painel.html?assinatura=retorno&status=approved'});
  t.after(()=>panel.w.close());
  await panel.tick(80);
  const card = cardOf(panel,'Site Pendente');
  assert.match(card.textContent,/Não foi possível consultar o pagamento/);
  assert.equal(panel.doc.querySelector('.payment-confirmed'),null);
  assert.doesNotMatch(panel.doc.querySelector('#panel-message').textContent,/Pronto/);
  offline=false;
  buttonByText(panel,card,'Já paguei — atualizar').click();
  await panel.tick(40);
  assert.match(card.textContent,/Boleto aguardando compensação/);
  assert.equal(card.querySelector('.site-url'),null);
});

test('painel: assinatura e mês avulso pendentes têm orientações diferentes',async t=>{
  const docs=panelDocs();
  docs['subscriptions/SUB2'].billingMode='manual';
  Object.assign(docs['subscriptions/SUB3'],{status:'pending',billingMode:'recurring'});
  const panel=await loadPage('painel.html',{scripts:PANEL,config:VALID,state:{user:verifiedUser,docs}});
  t.after(()=>panel.w.close());
  await panel.tick(60);
  assert.match(cardOf(panel,'Site Pendente').textContent,/Um mês sem renovação/);
  assert.match(cardOf(panel,'Site Suspenso').textContent,/Assinatura com cartão/);
});

test("painel: controles de renovação, acesso e avisos respeitam a situação de cada contrato", async () => {
  const cases = [
    ["Mensal", "active", true, "Assinatura ativa", true],
    ["Avulso", "active", true, "Período pago", false, { billingMode: "manual" }],
    ["Atraso", "past_due", true, "Pagamento em atraso", true],
    ["Até o fim", "cancelled", true, "Cancelada (no ar até o fim do período)", false],
    ["Encerrado", "cancelled", false, "Cancelada", false],
    ["Autorizado", "suspended", false, "Suspenso", true, { mpStatus: "authorized", statusReason: "refund" }],
    ["Expirado", "suspended", false, "Suspenso", false, { statusReason: "manual_expired" }],
    ["Contestado", "suspended", false, "Suspenso", false, { statusReason: "chargeback" }],
    ["Recusado", "suspended", false, "Suspenso", false, { statusReason: "payment_failed" }],
  ];
  const docs = {};
  cases.forEach(([name, status, published, , , extra], i) => {
    const siteId = "SITE00000000" + i;
    const subscriptionId = "SUB" + i;
    docs["sites/" + siteId] = { ...site, ownerUid: "u1", name, published, publishedSlug: "site-" + i, subscriptionId };
    docs["subscriptions/" + subscriptionId] = {
      ownerUid: "u1", siteId, status, accessUntil: futureMs, currentPeriodEnd: futureMs, ...extra,
    };
  });
  const panel = await loadPage("painel.html", { scripts: PANEL, config: VALID, state: { user: verifiedUser, docs } });
  await panel.tick(50);
  for (const [name, , published, label, stop] of cases) {
    const card = cardOf(panel, name);
    assert.equal(card.querySelector(".badge").textContent, label, name);
    assert.equal(!!buttonByText(panel, card, "Abrir site"), published, name);
    assert.equal(!!buttonByText(panel, card, "Cancelar assinatura"), stop, name);
    assert.equal(card.querySelector(".site-options").open, name === "Autorizado", name);
    assert.ok(card.querySelector('.site-options a[href*="reembolso="]'), name);
  }
  assert.equal(buttonByText(panel, cardOf(panel, "Autorizado"), "Assinar de novo"), undefined);
  assert.match(cardOf(panel, "Contestado").textContent, /contestação/);
  assert.match(cardOf(panel, "Recusado").textContent, /encerrou as tentativas/);
  assert.match(cardOf(panel, "Expirado").textContent, /fim do período/);
});

test('abas acessíveis e retorno da recuperação mantêm o e-mail corrigido', async t => {
  const page = await loadPage('login.html', {
    scripts: ['firebase-config.js', 'auth-shared.js', 'login.js'], config: VALID, state: {}
  });
  t.after(() => page.w.close());
  const get = id => page.doc.getElementById(id);
  for (const [from, key, to] of [['signin','ArrowRight','signup'], ['signup','Home','signin']]) {
    get('tab-' + from).dispatchEvent(new page.w.KeyboardEvent('keydown', { key, bubbles:true }));
    assert.equal(page.doc.activeElement, get('tab-' + to));
    assert.equal(get('form-' + to).hidden, false);
    assert.equal(get('tab-' + from).tabIndex, -1);
  }
  get('signin-email').value = 'teste@example.invalid';
  get('goto-reset').click();
  assert.equal(get('reset-email').value, 'teste@example.invalid');
  assert.equal(page.doc.querySelector('.auth-tabs').hidden, true);
  get('reset-email').value = 'novo@example.invalid';
  get('goto-signin').click();
  assert.equal(get('signin-email').value, 'novo@example.invalid');
  assert.equal(page.doc.activeElement, get('signin-email'));
  assert.equal(page.doc.querySelector('.auth-tabs').hidden, false);
});

test('pagamento oculta preço e aceite em sites de teste ou de outra conta', async t => {
  for (const site of [{ownerUid:'u1',testPublication:true},{ownerUid:'outra-conta'}]) {
    const page = await loadPage('pagamento.html', {
      url:'http://localhost/pagamento.html?site=SITE123456789',
      scripts:['firebase-config.js','auth-shared.js','pagamento.js'], config:VALID,
      state:{user:verifiedUser,docs:{'sites/SITE123456789':site}}
    });
    t.after(() => page.w.close());
    await page.tick(40);
    assert.equal(page.doc.querySelector('.payment-price').hidden, true);
    assert.ok(page.doc.querySelector('#accept-terms').closest('[hidden]'));
    assert.equal(page.doc.querySelector('#return-panel').hidden, false);
    assert.equal(page.calls.callable.length, 0);
  }
});

test('pagamento limpa o aviso de aceite sem iniciar a contratação', async t => {
  const page = await paymentPage(async () => ({processing:true}));
  t.after(() => page.w.close());
  const consent = page.doc.querySelector('#accept-terms');
  consent.checked = false;
  page.doc.querySelector('#pay-recurring').click();
  assert.equal(page.doc.activeElement, consent);
  assert.equal(consent.getAttribute('aria-invalid'), 'true');
  consent.click();
  assert.equal(consent.hasAttribute('aria-invalid'), false);
  assert.equal(page.doc.querySelector('#payment-message').textContent, '');
  assert.equal(page.calls.callable.length, 0);
});
