// Run from the repo root with playwright-core installed and CHROMIUM_PATH set.
// No production browser traffic. Every request is fulfilled from the local build or blocked.
import {chromium} from 'playwright-core'
import {readFileSync, readdirSync, writeFileSync, mkdirSync, mkdtempSync, copyFileSync, rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {pathToFileURL} from 'node:url'
import {gunzipSync} from 'node:zlib'
import {prepareWorker,updatePages} from '../inquiry.mjs'
import {catalog} from '../products.mjs'
import assert from 'node:assert/strict'
const files=readdirSync('.').filter(x=>/^chunk\d+$/.test(x)).sort()
const bytes=gunzipSync(Buffer.concat(files.map(x=>readFileSync(x))))
const dir=mkdtempSync(join(tmpdir(),'tiger-browser-'))
let assets, worker
try {
  copyFileSync('products.mjs',join(dir,'products.mjs'))
  writeFileSync(join(dir,'site.mjs'),prepareWorker(bytes))
  ;({assets,default:worker}=await import(pathToFileURL(join(dir,'site.mjs'))))
} finally {rmSync(dir,{recursive:true,force:true})}
updatePages(assets)
mkdirSync('review',{recursive:true})
const origin='https://review.invalid', legacy='https://legacy.invalid'
// The home page needs the worker's generated project list, not the static seed.
const catalogResponse=await worker.fetch(new Request(origin+'/catalog.js'),{BUCKET:{get:async()=>null}})
assert.equal(catalogResponse.status,200)
const catalogJS=await catalogResponse.text()
const routes={
 'index.html':'/', 'landing-page-service.html':'/studio/web/', 'logo-design-service.html':'/studio/branding/',
 'logo-samples.html':'/studio/logos/', 'cardpilot-landing.html':'/studio/cardpilot/',
 'landing-sample.html':'/studio/portfolio/morrow-room/', 'landing-sample-2.html':'/studio/portfolio/cloud-bakery/',
 'landing-sample-3.html':'/studio/portfolio/axis-growth/', 'system-development.html':'/systems/',
 'system-consultation.html':'/systems/inquiry/', 'terms.html':'/studio/terms/', 'privacy.html':'/studio/privacy/'
}
const priceText=p=>p.price?p.price.toLocaleString('ko-KR')+'원'+(p.unit?'/'+p.unit:''):''
const center=el=>el.evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}))
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true})
console.log('Chromium',browser.version())
try {
 for(const [width,height] of [[1440,960],[390,844],[360,800]]){
  const mobile=width<600
  const ctx=await browser.newContext({viewport:{width,height},isMobile:mobile,hasTouch:mobile,serviceWorkers:'block',reducedMotion:'reduce',locale:'ko-KR'})
  const errors=[], writes=[], css=new Set(), missingCSS=new Set()
  await ctx.route('**/*',route=>{
   const request=route.request(), u=new URL(request.url())
   if(request.method()!=='GET')writes.push(request.method())
   if(request.method()!=='GET'||u.pathname.startsWith('/api/'))return route.abort()
   if(u.origin===legacy){
     const file=u.pathname.slice(1)
     if(Object.hasOwn(routes,file)){
       // Remap only the host so all browser traffic stays on reserved test domains.
       const body=readFileSync('legacy/site/'+file,'utf8').replaceAll('https://tigerlab82.onrender.com',origin)
       return route.fulfill({contentType:'text/html; charset=utf-8',body})
     }
     if(file==='typography.css'){
       css.add(new URL(request.headers().referer||legacy).pathname)
       return route.fulfill({path:'legacy/site/typography.css'})
     }
     if(file==='inquiry-redirect.js')return route.fulfill({path:'legacy/site/inquiry-redirect.js'})
   }
   if(u.origin!==origin)return route.abort()
   const path=u.pathname.endsWith('/')?u.pathname+'index.html':u.pathname
   if(path==='/catalog.js')return route.fulfill({contentType:'application/javascript; charset=utf-8',body:catalogJS})
   if(path==='/systems/index.html')return route.fulfill({path:'showcase/index.html'})
   if(/^\/systems\/preview\/(view\.(css|js)|(erp|mes|group|edms|lims|orders)\.webp)$/.test(path))
     return route.fulfill({path:'showcase/'+path.split('/').pop()})
   if(!assets[path]){if(path.endsWith('.css'))missingCSS.add(path);return route.fulfill({status:404})}
   const [contentType,zip,b64]=assets[path],raw=Buffer.from(b64,'base64')
   return route.fulfill({contentType,body:zip?gunzipSync(raw):raw})
  })
  const page=await ctx.newPage()
  page.setDefaultTimeout(5000)
  page.on('pageerror',e=>{console.error(page.url(),e.stack);errors.push(e.message)})
  const select=page.locator('#ask select[name=order]')
  const price=page.locator('#order-price')
  async function verifyOrder(code){
   const product=catalog[code]
   await select.waitFor({state:'visible'})
   assert.equal(await select.inputValue(),code)
   assert.equal(await page.locator('#choices input:checked').inputValue(),product.system)
   assert.equal(await select.locator('option:checked').textContent(),product.name)
   assert.equal(await price.textContent(),priceText(product))
   await page.evaluate(()=>document.fonts.ready)
   const bottom=await select.evaluate(el=>el.parentElement.getBoundingClientRect().bottom)
   assert.ok(bottom<=height,code+' product below viewport '+bottom)
   const state=await select.evaluate(el=>{
     const c=document.createElement('canvas').getContext('2d'), style=getComputedStyle(el)
     c.font=style.fontWeight+' '+style.fontSize+' '+style.fontFamily
     const available=el.clientWidth-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight)-22
     const amount=document.querySelector('#order-price')
     return {overflow:document.documentElement.scrollWidth-innerWidth,available,
       needed:c.measureText(el.selectedOptions[0].text).width,priceOK:amount.scrollWidth<=amount.clientWidth,
       visible:el.getBoundingClientRect().right<=innerWidth&&el.getBoundingClientRect().left>=0}
   })
   assert.ok(state.overflow<=1&&state.visible&&state.priceOK&&state.available>=state.needed,code+' '+JSON.stringify(state))
  }
  const plans=['web-lite','web-standard','web-premium','web-edit','web-update','web-lite-care','web-standard-care','web-premier-care']
  const cases={'web':plans,branding:['logo-lite','logo-standard','logo-premium'],logos:Array.from({length:15},(_,i)=>'logo-'+(i+6)),cardpilot:['cardpilot'],'portfolio/morrow-room':['room'],'portfolio/cloud-bakery':['bread'],'portfolio/axis-growth':['axis']}
  let passed=0
  for(const [path,codes] of Object.entries(cases))for(const code of codes){
   const product=catalog[code]
   await page.goto(origin+'/studio/'+path+'/')
   const link=page.locator('a[href$="order='+code+'"]').first()
   await center(link)
   const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)
   assert.ok(overflow<=1,path+' overflow '+overflow)
   if(code==='web-standard'){
     const web=await page.locator('#pricing').innerText()
     for(const v of ['290,000','490,000','790,000'])assert.ok(web.includes(v),v)
     const care=await page.locator('#maintenance').innerText()
     for(const v of ['49,000','99,000','199,000','539,000','1,089,000','2,189,000','12개월 이용','30일간 무상','부가세 포함','신규 페이지·기능 개발'])assert.ok(care.includes(v),v)
   }
   if(code==='logo-standard'){
     const logo=await page.locator('#pricing').innerText()
     for(const v of ['90,000','190,000','390,000'])assert.ok(logo.includes(v),v)
   }
   await page.evaluate(()=>document.fonts.ready)
   if(product.price){
     const text=await link.locator('xpath=ancestor::article[1]').innerText()
     assert.ok(text.includes(product.price.toLocaleString('ko-KR')),code+' card price')
   }
   if(['web-standard','web-premier-care','logo-premium','logo-11'].includes(code)){
     if(product.price)await center(link.locator('xpath=ancestor::article[1]'))
     await page.screenshot({path:'review/'+width+'-card-'+code+'.png'})
   }
   if(mobile)await link.tap()
   else await link.click()
   await verifyOrder(code)
   if(['web-standard','web-premier-care','logo-premium','logo-11','axis','web-update'].includes(code))
     await page.screenshot({path:'review/'+width+'-'+code+'.png'})
   console.log(width,code,product.name,priceText(product))
   passed++
   if(code==='web-standard'){
     assert.equal(await page.locator('.request .inquiry-intro').evaluate(e=>getComputedStyle(e).display),'block')
     await page.evaluate(()=>scrollTo({top:0,behavior:'instant'}))
     await page.screenshot({path:'review/'+width+'-entry.png'})
     assert.equal(await page.locator('#ask [required]').count(),3)
     assert.equal(await page.locator('#ask [name=consent]').isChecked(),false)
     assert.match(await page.locator('#ask details').textContent(),/선택 상품.*180일/)
     const contact=page.locator('#ask [name=email]')
     assert.ok(await contact.evaluate(el=>{
       const c=document.createElement('canvas').getContext('2d'), style=getComputedStyle(el)
       c.font=style.fontWeight+' '+style.fontSize+' '+style.fontFamily
       return c.measureText(el.placeholder).width<=el.clientWidth-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight)
     }),'Contact example clipped')
     await center(contact)
     await page.screenshot({path:'review/'+width+'-fields.png'})
     await page.locator('#ask textarea').fill('화면 검수')
     await select.selectOption('web-premium')
     assert.equal(await price.textContent(),'790,000원')
     await page.locator('#choices span').filter({hasText:'홈페이지'}).click()
     assert.equal(await select.inputValue(),'')
     assert.equal(await price.textContent(),'')
     assert.ok(!new URL(page.url()).searchParams.has('order'))
     await page.locator('#choices span').filter({hasText:'로고·브랜딩'}).click()
     await select.selectOption('logo-standard')
     assert.equal(await price.textContent(),'190,000원')
     assert.equal(await page.locator('#ask textarea').inputValue(),'화면 검수')
     assert.equal(new URL(page.url()).searchParams.get('order'),'logo-standard')
   }
  }
  async function fromLegacy(file,dest){
    await page.goto(legacy+'/'+file,{waitUntil:'commit'})
    await page.waitForURL(origin+dest,{waitUntil:'domcontentloaded'})
    assert.equal(await page.locator('body').count(),1)
  }
  for(const [file,dest] of Object.entries(routes)){
    await fromLegacy(file,dest)
    if(file==='index.html')assert.ok(await page.locator('#cards .card').count()>0)
    if(file==='privacy.html')assert.match(await page.locator('body').textContent(),/180일/)
  }
  assert.equal(css.size,12)
  let checked=0
  for(const [code,product] of Object.entries(catalog)){
    const file=Object.keys(routes)[checked%12]
    await fromLegacy(file+'?order='+code+'#contact','/inquiry/?system='+product.system+'&order='+code)
    await verifyOrder(code)
    checked++
  }
  await fromLegacy('system-consultation.html?system=erp','/systems/inquiry/?system=erp')
  assert.equal(await page.locator('#choices input:checked').inputValue(),'erp')
  assert.equal(await select.isVisible(),false)
  await fromLegacy('index.html?order=invalid#contact','/inquiry/')
  assert.equal(await select.inputValue(),'')
  assert.deepEqual([...missingCSS],[])
  console.log(width,css.size,'legacy routes with CSS,',checked,'orders, ERP and invalid fallback passed')
  assert.deepEqual(writes,[])
  assert.deepEqual(errors,[])
  console.log(width,passed,'checks passed, zero write requests')
  await ctx.close()
 }
} finally {await browser.close()}
