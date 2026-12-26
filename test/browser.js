const {chromium}=require('playwright')
const path=require('node:path'),assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
;(async()=>{
 const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',headless:true})
 const err=[],overflow=[]
 try{
 const p=await browser.newPage({viewport:{width:1440,height:1000},reducedMotion:'reduce'})
 p.setDefaultTimeout(3000)
 p.on('pageerror',e=>{err.push(e.message);console.error(e)})
 await p.goto(process.env.TEST_URL||pathToFileURL(path.resolve('dist/index.html')).href)
 const click=async k=>p.locator('[data-do="'+k+'"]:visible').last().click()
 const fill=async (k,value)=>p.locator('dialog [name="'+k+'"]').first().fill(String(value))
 const save=async ()=>{assert.deepEqual(await p.locator('dialog input:invalid,dialog select:invalid').evaluateAll(els=>els.map(el=>el.name)),[]);await p.locator('dialog button[type=submit]').click();if(await p.locator('.errorBox').isVisible())throw Error(await p.locator('.errorBox').textContent())}
 const snap=async title=>{if(process.env.SNAP){
   await p.screenshot({path:'test-results/'+title+'.png',fullPage:true})

  }}
 const close=async()=>{if(await p.locator('dialog').isVisible())await click('dismiss')}
 const go=async k=>{await p.goto(p.url().split('#')[0]+'#'+k);await p.locator('.nav.selected[data-do="go:'+k.split('/')[0]+'"]').first().waitFor({state:'attached'})}
 await p.locator('.hero').waitFor()
 await p.evaluate(()=>document.fonts.ready);await snap('desktop')
 for(const width of [1265,1024,768,390,360]){
  await p.setViewportSize({width,height:840})
  if(width===390||width===1265)await snap('home'+width)
  for(const k of ['projects','projects/PJ-1001','clients','quotes','inbox','orders','diary','plan','finance','reports','users','history','settings','overview']){
   await go(k)
   const w=await p.evaluate(()=>document.documentElement.scrollWidth)
   if(w>width)overflow.push([width,k,w,await p.evaluate(()=>Array.from(document.querySelectorAll('header,header>*,main,main>*,.dock,footer')).filter(el=>el.getBoundingClientRect().right>innerWidth+1).map(el=>el.className||el.tagName))])
  }
 }
 console.log('Viewport results',JSON.stringify(overflow));await p.setViewportSize({width:1440,height:970})
 await click('quick');await click('client');await fill('name','ทดสอบโครงการ');await save()
 await click('newquote:C-1009');await fill('title','Test project');await fill('item','โครงสร้าง');await fill('price',1000);await click('addLine')
 await p.locator('[name=item]').last().fill('ทาสี');await p.locator('[name=price]').last().fill('500')
 await snap('quote');await save()
 // Avoid running native print and Chromium PDF generation at the same time.
 await p.evaluate(()=>{window.print=()=>{window.printCalled=true}})
 await click('print')
 assert.equal(await p.evaluate(()=>window.printCalled),true)
 assert.ok((await p.locator('#paper').textContent()).includes('1,500.00'))
 assert.ok((await p.pdf({format:'A4'})).length>2000)
 await click('submit:QT-1009');await save();await go('inbox');await click('doc:QT-1009');await click('review:QT-1009');await save()
 await go('quotes');await click('doc:QT-1009');await click('convert:QT-1009');await fill('owner','หัวหน้า');await fill('location','กรุงเทพ');await p.locator('dialog input[type=checkbox]').check();await save()
 await p.locator('[data-do="plan:PJ-1007"]').waitFor()
 await click('plan:PJ-1007');await fill('title','สร้างอาคาร');await fill('progress',100);await save()
 await click('quick');await click('diary');await fill('title','เสร็จงาน');await fill('progress',100);await save()
 await click('quick');await click('pr');await fill('title','เหล็ก');await fill('vendor','ผู้ขาย');await fill('qty',10);await fill('unit','เส้น');await fill('price',55);await save()
 await click('approve:PR-1004');await save()
 await click('tab:orders');await click('receive:PR-1004');await save();await click('issue:PR-1004');await fill('qty',10);await fill('owner','Test');await save()
 await click('tab:fin');await click('pay:AP-1024');await save();await close()
 await click('quick');await click('invoice');await fill('amount',1500);await save()
 await click('receipt:INV-1023');await fill('amount',800);await save();await close()
 await click('receipt:INV-1023');assert.equal(await p.locator('[name=amount]').inputValue(),'700');await save();await close()
 await click('close:PJ-1007');await save();await p.reload()
 assert.ok((await p.locator('.projectHead').innerText()).includes('ปิดโครงการ'))
 await click('profile');await click('role:op')
 await p.locator('.hero').waitFor()
 await click('quick');assert.equal(await p.locator('dialog [data-do=invoice]').count(),0)
 await close();await click('theme');await snap('dark')
 await p.setViewportSize({width:390,height:850})
 await click('quick');await click('pr');await snap('mobile-pr');await close()
 await p.locator('.dock [data-do="menu"]').click();await p.locator('aside [data-do="go:orders"]').click()
 await click('tab:stock');await snap('stock')
 assert.deepEqual(err,[]);assert.deepEqual(overflow,[])
 console.log('Browser workflows and viewport checks PASS')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
