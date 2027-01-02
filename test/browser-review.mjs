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
let assets
try {
  copyFileSync('products.mjs',join(dir,'products.mjs'))
  writeFileSync(join(dir,'site.mjs'),prepareWorker(bytes))
  ;({assets}=await import(pathToFileURL(join(dir,'site.mjs'))))
} finally {rmSync(dir,{recursive:true,force:true})}
updatePages(assets)
mkdirSync('review',{recursive:true})
const origin='https://review.invalid'
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true})
console.log('Chromium',browser.version())
try {
 for(const [width,height] of [[1440,960],[390,844],[360,800]]){
  const mobile=width<600
  const ctx=await browser.newContext({viewport:{width,height},isMobile:mobile,hasTouch:mobile,serviceWorkers:'block',reducedMotion:'reduce',locale:'ko-KR'})
  const errors=[], writes=[]
  await ctx.route('**/*',route=>{
   const request=route.request(), u=new URL(request.url())
   if(request.method()!=='GET')writes.push(request.method())
   if(u.origin!==origin||request.method()!=='GET'||u.pathname.startsWith('/api/'))return route.abort()
   const path=u.pathname.endsWith('/')?u.pathname+'index.html':u.pathname
   if(!assets[path])return route.fulfill({status:404})
   const [contentType,zip,b64]=assets[path],raw=Buffer.from(b64,'base64')
   return route.fulfill({contentType,body:zip?gunzipSync(raw):raw})
  })
  const page=await ctx.newPage()
  page.setDefaultTimeout(5000)
  page.on('pageerror',e=>errors.push(e.message))
  const plans=['web-lite','web-standard','web-premium','web-edit','web-update','web-lite-care','web-standard-care','web-premier-care']
  const cases={'web':plans,branding:['logo-lite','logo-standard','logo-premium'],logos:Array.from({length:15},(_,i)=>'logo-'+(i+6)),cardpilot:['cardpilot'],'portfolio/morrow-room':['room'],'portfolio/cloud-bakery':['bread'],'portfolio/axis-growth':['axis']}
  let passed=0
  for(const [path,codes] of Object.entries(cases))for(const code of codes){
   const product=catalog[code]
   await page.goto(origin+'/studio/'+path+'/')
   const link=page.locator('a[href$="order='+code+'"]').first()
   await link.scrollIntoViewIfNeeded()
   await page.evaluate(()=>document.fonts.ready)
   if(product.price){
     const text=await link.locator('xpath=ancestor::article[1]').innerText()
     assert.ok(text.includes(product.price.toLocaleString('ko-KR')),code+' card price')
   }
   if(code==='web-standard')await page.screenshot({path:'review/'+width+'-price.png'})
   if(mobile)await link.tap()
   else await link.click()
   const select=page.locator('#ask select[name=order]')
   await select.waitFor({state:'visible'})
   assert.equal(await select.inputValue(),code)
   assert.equal(await page.locator('#choices input:checked').inputValue(),product.system)
   const label=await select.locator('option:checked').textContent()
   assert.ok(label.includes(product.name),label)
   if(product.price)assert.ok(label.includes(product.price.toLocaleString('ko-KR')+'원'+(product.unit?'/'+product.unit:'')),label)
   await page.evaluate(()=>document.fonts.ready)
   await select.scrollIntoViewIfNeeded()
   const state=await page.evaluate(()=>({overflow:document.documentElement.scrollWidth-innerWidth,visible:document.querySelector('#ask select').getBoundingClientRect().right<=innerWidth}))
   if(['web-standard','web-premier-care','logo-premium','logo-11'].includes(code))await page.screenshot({path:'review/'+width+'-'+code+'.png'})
   assert.ok(state.overflow<=1 && state.visible,JSON.stringify(state))
   console.log(width,code,label)
   passed++
   if(code==='web-standard'){
     await page.locator('#ask textarea').fill('화면 검수')
     await select.selectOption('web-premium')
     await page.locator('#choices span').filter({hasText:'홈페이지'}).click()
     assert.equal(await select.inputValue(),'')
     assert.ok(!new URL(page.url()).searchParams.has('order'))
     await page.locator('#choices span').filter({hasText:'로고·브랜딩'}).click()
     await select.selectOption('logo-standard')
     assert.equal(await page.locator('#ask textarea').inputValue(),'화면 검수')
     assert.equal(new URL(page.url()).searchParams.get('order'),'logo-standard')
   }
  }
  assert.deepEqual(writes,[])
  assert.deepEqual(errors,[])
  console.log(width,passed,'checks passed, zero write requests')
  await ctx.close()
 }
} finally {await browser.close()}
