// Exercita só a simulação. Bloqueia rede externa, inclusive requisições de gravação.
const pw = require(process.env.AF_PLAYWRIGHT_PATH || 'playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
const {pathToFileURL}=require('node:url');
(async()=>{
 for(const engine of ['chromium','webkit']){
  const browser=await pw[engine].launch();
  try {
   const p=await browser.newPage({reducedMotion:'reduce'});
   const errors=[];
   p.on('pageerror',e=>errors.push(e.message));
   p.setDefaultTimeout(4000);
   await p.route('**/*',r=>{
    const u=r.request().url();
    if(u.startsWith('file:'))return r.continue();
    if(!u.startsWith('https://fonts.'))errors.push('external request');
    return r.abort();
   });
   await p.goto(pathToFileURL(path.resolve('public/index.html')).href);
   for(const width of [320,360,390,430,844,1280]){
    await p.setViewportSize({width,height:800});
    const fits=()=>p.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth &&
      [...document.querySelectorAll('dialog[open],dialog[open] button')].every(x=>x.scrollWidth<=x.clientWidth+1));
    assert.ok(await fits(),engine+' '+width);
    const price=await p.locator('.early-price').boundingBox();
    assert.ok(price && price.y<760);
    if(width===390 && process.env.AF_DEMO_OUTPUT)await p.screenshot({path:path.join(process.env.AF_DEMO_OUTPUT,engine+'.png')});
    await p.locator('[data-preview]').first().click();
    await p.locator('#close-try').click();
    for(let i=0;i<6;i++){
      await p.locator('.model').nth(i).click();
      const opt=p.locator('#try .option');
      assert.ok(await fits(),'service '+width);
      await opt.nth(1).click();
      await opt.first().click();
      await opt.last().click();
      await p.locator('#try .back').click();
      await opt.first().click();
      await p.getByText('Confirmar simulação',{exact:true}).click();
      assert.equal(await p.locator('#try-name').textContent(),'Simulação concluída');
      assert.ok(await fits());
      await p.locator('#close-try').click();
    }
    console.log(engine,width,'OK');
   }
   assert.deepEqual(errors,[]);
  }finally{await browser.close();}
 }
})().catch(err=>{console.error(err);process.exitCode=1});
