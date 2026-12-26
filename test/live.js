const {chromium}=require('playwright')
const assert=require('node:assert/strict')
;(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true})
 try {
  const page=await b.newPage({viewport:{width:390,height:844}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  const r=await page.goto('https://guideza4869.github.io/nexus-construction-erp/',{waitUntil:'domcontentloaded'})
  assert.equal(r.status(),200)
  await page.locator('.hero').waitFor({timeout:10000})
  console.log('Live check',r.status(),page.url(),await page.title())
  await page.locator('.dock [data-do="go:projects"]').click()
  await page.locator('[data-do="project:PJ-1001"]').first().click()
  await page.locator('.gantt').waitFor({timeout:8000})
  await page.locator('[data-do="quick"]').click()
  await page.locator('dialog [data-do="diary"]').click()
  await page.locator('[name="progress"]').waitFor()
  assert.deepEqual(errors,[])
  console.log('Live demo mobile project and site form PASS')
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
