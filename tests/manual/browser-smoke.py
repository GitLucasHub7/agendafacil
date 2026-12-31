"""Fluxos de navegador com scripts reais, Firebase fictício e zero chamadas externas."""
from argparse import ArgumentParser
from pathlib import Path
from urllib.parse import urlparse
import json
import mimetypes
import re
import subprocess
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[2]
PUBLIC = ROOT / "public"
ORIGIN = "http://127.0.0.1:17654"
FAKE_CHECKOUT = "https://www.mercadopago.com.br/qa-checkout-ficticio"
SITE_ID = "qademo12345678"
parser = ArgumentParser()
parser.add_argument("--browser", choices=("chromium", "webkit"), action="append")
parser.add_argument("--chromium-executable")
args = parser.parse_args()
# Reutiliza a mesma implementação de Firebase fictício dos testes unitários.
fake = subprocess.check_output(
    ["node", "-e", "process.stdout.write(require('./tests/helpers/browser').makeFirebase.toString())"],
    cwd=ROOT, text=True)
fixture = f"const makeFirebase = ({fake});\n" + r"""
(() => {
  if (location.origin !== 'http://127.0.0.1:17654') return;
  const owner = {uid:'qa-owner',email:'qa@example.test',emailVerified:true};
  const base = {segment:'barbershop',name:'Barbearia QA',primary:'#a06b29',background:'#f8f5ed',
    logo:'initial',logoImage:'',schedule:'semanal',work:'solo',start:'09:00',end:'18:00',interval:'30'};
  const state = {
    user:sessionStorage.getItem('qa-auth')==='yes'?owner:null,
    docs:{
      'publicSites/qa-negocio': {...base,siteId:'qademo12345678'},
      'sites/qademo12345678': {...base,ownerUid:owner.uid,published:false,paymentStatus:'unpaid',subscriptionId:'qa-sub',subscriptionStatus:'pending'},
      'subscriptions/qa-sub':{ownerUid:owner.uid,status:'pending',billingMode:'manual'}
    },
    callables:{
      getBookingAvailability: b => b.date ? {slots:['10:00','10:30']} :
        {enabled:true,today:'2030-02-11',lastDate:'2030-04-12',
         services:[{id:'qa-service',name:'Corte fictício',duration:30,priceCents:3500}]},
      createBooking: b => ({status:'confirmed',code:'QATEST',date:b.date,time:b.time}),
      manageBookings: b => b.action==='myTeams'?{teams:[]}:{enabled:false,services:true,days:true,contact:true},
      manageSupport:()=>({updates:[]}),manageTestPublication:()=>({allowed:false}),
      createSubscription: b=>{
        sessionStorage.setItem('qa-checkout',JSON.stringify(b));
        return {initPoint:'https://www.mercadopago.com.br/qa-checkout-ficticio'};
      }
    }
  };
  const fb = makeFirebase(state);
  fb.firebase.app=()=>({options:{projectId:'demo-agendafacil'}});
  fb.auth.signInWithEmailAndPassword=async(email,password)=>{
    fb.calls.signIn.push([email,password]);
    if(email!==owner.email||password!=='SomenteTeste123!') throw {code:'auth/invalid-credential'};
    sessionStorage.setItem('qa-auth','yes');return {user:owner};
  };
  fb.auth.signOut=async()=>{sessionStorage.removeItem('qa-auth');};
  window.firebase=fb.firebase;window.qaCalls=fb.calls;
})();
"""

# O browser nunca acessa DNS/HTTP externos. Até o endereço que imita o checkout
# é uma resposta local fixa da fixture; não tem formulário, pagamento ou credenciais.
def run(browser, width):
    context = browser.new_context(viewport={"width": width, "height": 844},
                                  is_mobile=width < 500, has_touch=width < 500,
                                  service_workers="block")
    checkout_requests, unexpected, errors = [], [], []
    def route_handler(route):
        req = route.request
        if req.url == FAKE_CHECKOUT and req.is_navigation_request():
            checkout_requests.append(req.url)
            return route.fulfill(status=200,content_type="text/html; charset=utf-8",
                                 body="<!doctype html><meta charset=\"utf-8\"><h1>Checkout fict&#237;cio interceptado</h1>")
        url=urlparse(req.url)
        if f"{url.scheme}://{url.netloc}" != ORIGIN or req.method!="GET":
            unexpected.append(req.url)
            return route.abort()
        rel="site.html" if url.path=="/s/qa-negocio" else url.path.lstrip("/")
        if rel=="app-mode.js":
            return route.fulfill(status=200,content_type="text/javascript",body='window.APP_MODE="blaze";')
        file=PUBLIC / rel
        if file.parent!=PUBLIC or not file.is_file() or file.suffix not in {".html",".js",".css",".png",".jpg",".svg",".webp",".ico"}:
            return route.fulfill(status=404,body="")
        if file.suffix==".html":
            html=file.read_text(encoding="utf-8")
            html=re.sub(r'<script\b[^>]*src="https?://[^"]+"[^>]*></script>',"",html)
            html=re.sub(r'<link\b[^>]*href="https?://[^"]+"[^>]*>',"",html)
            return route.fulfill(status=200,content_type="text/html; charset=utf-8",body=html)
        return route.fulfill(status=200,content_type=mimetypes.guess_type(file.name)[0] or "application/octet-stream",
                             body=file.read_bytes())
    context.route("**/*",route_handler)
    context.add_init_script(fixture)
    page=context.new_page()
    page.set_default_timeout(10000)
    page.on("pageerror",lambda error: errors.append(str(error)))
    def fits():
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"), "rolagem horizontal"
    try:
        # Vitrine + reserva pública SEM login, com consentimento.
        page.goto(ORIGIN+"/s/qa-negocio")
        expect(page.locator("#site-preview")).to_be_visible()
        expect(page.locator("#booking-time option[value='10:00']")).to_have_count(1)
        page.locator("#booking-time").select_option("10:00")
        page.locator("#booking-name").fill("Cliente fictício")
        page.locator("#booking-phone").fill("11900000001")
        page.locator("#booking-submit").click()
        assert page.evaluate("qaCalls.callable.filter(([n])=>n==='createBooking').length") == 0
        page.locator("#booking-consent").check()
        page.locator("#booking-submit").click()
        expect(page.locator("#booking-confirmation")).to_be_visible()
        expect(page.locator("#booking-confirmed-code")).to_have_text("QATEST")
        payload=page.evaluate("qaCalls.callable.find(([n])=>n==='createBooking')[1]")
        assert payload["serviceId"]=="qa-service" and payload["consent"] is True
        assert "priceCents" not in payload and "published" not in payload
        fits()

        # Acesso ao painel sem sessão redireciona para login interno.
        page.goto(ORIGIN+"/painel.html")
        page.wait_for_url("**/login.html?next=painel.html")
        page.locator("#goto-reset").click()
        page.locator("#reset-email").fill("qa@example.test")
        page.locator("#form-reset button[type=submit]").click()
        expect(page.locator("#auth-message")).to_contain_text("Se existir uma conta")
        page.locator("#goto-signin").click()
        page.locator("#signin-email").fill("qa@example.test")
        page.locator("#signin-password").fill("incorreta")
        page.locator('[aria-controls="signin-password"]').click()
        expect(page.locator("#signin-password")).to_have_attribute("type","text")
        page.locator('[aria-controls="signin-password"]').click()
        expect(page.locator("#signin-password")).to_have_attribute("type","password")
        page.locator("#form-signin button[type=submit]").click()
        expect(page.locator("#auth-message")).to_contain_text("E-mail ou senha incorretos")
        page.locator("#signin-password").fill("SomenteTeste123!")
        page.locator("#form-signin button[type=submit]").click()
        page.wait_for_url("**/painel.html")
        expect(page.locator("#site-list")).to_contain_text("Barbearia QA")
        expect(page.locator("#site-list")).to_contain_text("Aguardando pagamento")
        fits()

        # Escolha de pagamento pelo painel; checkout real nunca é aberto.
        page.get_by_role("button",name="Escolher pagamento").click()
        page.wait_for_url("**/pagamento.html?site="+SITE_ID)
        expect(page.locator("#payment-options")).to_be_visible()
        page.locator("#pay-manual").click()
        expect(page.locator("#payment-message")).to_contain_text("aceite os termos")
        assert page.evaluate("qaCalls.callable.filter(([n])=>n==='createSubscription').length")==0
        page.locator("#accept-terms").check()
        fits()
        page.locator("#pay-manual").click()
        page.wait_for_url(FAKE_CHECKOUT)
        expect(page.get_by_role("heading",name="Checkout fictício interceptado")).to_be_visible()
        assert checkout_requests==[FAKE_CHECKOUT]
        page.goto(ORIGIN+"/painel.html")
        payload=json.loads(page.evaluate("sessionStorage.getItem('qa-checkout')"))
        assert payload["siteId"]==SITE_ID and payload["billingMode"]=="manual"
        assert payload["acceptance"]["accepted"] is True and payload["acceptance"]["version"]
        assert "priceCents" not in payload
        expect(page.locator("#site-list")).to_contain_text("Aguardando pagamento")
        page.locator("#logout-button").click()
        page.wait_for_url("**/login.html")
        assert page.evaluate("sessionStorage.getItem('qa-auth')") is None
        assert not errors,errors
        assert not unexpected,unexpected
    finally:
        context.close()

with sync_playwright() as p:
    for name in args.browser or ("chromium","webkit"):
        options={"executable_path":args.chromium_executable} if name=="chromium" and args.chromium_executable else {}
        with getattr(p,name).launch(**options) as browser:
            for width in (320,390,1366):
                run(browser,width)
                print(name,width,"reserva/login/painel/checkout fictícios OK",flush=True)
