// Public pages only. No credentials, submission, API traffic or local fixtures.
import {chromium} from 'playwright-core'
import {catalog} from '../products.mjs'
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
mkdirSync('review',{recursive:true})
const main='https://tigerlab82.com', kr='https://tigerlab82.kr', render='https://tigerlab82.onrender.com'
const legacy='https://haru-hankan.onrender.com'
const publicSites=[main,kr,render,'https://www.tigerlab82.com','https://www.tigerlab82.kr']
const failures=[], blocked=[], badAssets=new Set()
const routes={
 'index.html':'/', 'landing-page-service.html':'/studio/web/', 'logo-design-service.html':'/studio/branding/',
 'logo-samples.html':'/studio/logos/', 'cardpilot-landing.html':'/studio/cardpilot/',
 'landing-sample.html':'/studio/portfolio/morrow-room/', 'landing-sample-2.html':'/studio/portfolio/cloud-bakery/',
 'landing-sample-3.html':'/studio/portfolio/axis-growth/', 'system-development.html':'/systems/',
 'system-consultation.html':'/systems/inquiry/', 'terms.html':'/studio/terms/', 'privacy.html':'/studio/privacy/'
}
const priceText=p=>p.price?p.price.toLocaleString('ko-KR')+'원'+(p.unit?'/'+p.unit:''):''
const center=el=>el.evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}))
// Read the published HTML independently of the script that immediately leaves it.
for(const [file,dest] of Object.entries(routes)){
 const response=await fetch(legacy+'/'+file,{signal:AbortSignal.timeout(30000)})
 assert.equal(response.status,200)
 assert.equal(new URL(response.url).origin,legacy)
 const html=await response.text(), target=main+dest
 assert.ok(html.includes('<link rel="canonical" href="'+target+'">'),file+' canonical')
 assert.ok(html.includes('<meta http-equiv="refresh" content="1;url='+target+'">'),file+' refresh')
 assert.ok(html.includes('<a href="'+target+'">'),file+' manual')
 assert.ok(!html.includes('tigerlab82.onrender.com'),file+' stale host')
 console.log('SOURCE',file,target,'canonical + refresh + link')
}
const studioPaths=Object.values(routes).filter(p=>p.startsWith('/studio/'))
const sharedPaths=studioPaths.filter(p=>!['/studio/privacy/','/studio/terms/'].includes(p))
assert.equal(studioPaths.length,9)
assert.equal(sharedPaths.length,7)
function verifyMetadata(path,canonical,og){
 const url=main+path
 assert.deepEqual(canonical,[url],path+' canonical')
 assert.deepEqual(og,sharedPaths.includes(path)?[url]:[],path+' og:url')
}
// Inspect the initial HTML as well as the browser DOM. No JavaScript is needed by crawlers.
for(const site of [main,kr,render]){
 for(const path of studioPaths){
   const r=await fetch(site+path,{signal:AbortSignal.timeout(30000)})
   assert.equal(r.status,200)
   const head=(await r.text()).split('</head>')[0]
   const canonical=Array.from(head.matchAll(/<link rel="canonical" href="([^"]+)"/g),m=>m[1])
   const og=Array.from(head.matchAll(/<meta property="og:url" content="([^"]+)"/g),m=>m[1])
   console.log('RAW_META',r.url,r.status,canonical[0],og[0]||'-')
   verifyMetadata(path,canonical,og)
 }
}
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true})
console.log('Chromium',browser.version())
try {
 await Promise.all([[1440,960],[390,844],[360,800]].map(async ([width,height])=>{
  const mobile=width<600
  const ctx=await browser.newContext({viewport:{width,height},isMobile:mobile,hasTouch:mobile,serviceWorkers:'block',reducedMotion:'reduce',locale:'ko-KR'})

  await ctx.addInitScript(()=>{
    window.addEventListener('submit',e=>{e.preventDefault();e.stopImmediatePropagation()},true)
  })
  await ctx.route('**/*',route=>{
    const r=route.request(), u=new URL(r.url())
    if(r.method()!=='GET'||u.pathname.startsWith('/api/')){
      blocked.push(r.method()+' '+u.pathname)
      return route.abort()
    }
    if(u.origin!==legacy&&!publicSites.includes(u.origin))return route.abort()
    return route.continue()
  })
  const page=await ctx.newPage()
  page.setDefaultNavigationTimeout(30000)
  page.setDefaultTimeout(8000)
  const docs=new Map(),css=new Set(),navigation=[]
  page.on('request',r=>{
    if(r.isNavigationRequest())navigation.push(new URL(r.url()).origin)
  })
  page.on('pageerror',e=>failures.push([width,page.url(),e.message]))
  page.on('response',r=>{
    const u=new URL(r.url())
    if(r.request().resourceType()==='document')docs.set(u.origin+u.pathname+u.search,r.status())
    if(u.pathname.endsWith('.css')&&r.ok())css.add(u.origin+u.pathname)
    if(['stylesheet','script','font'].includes(r.request().resourceType())&&r.status()>=400)badAssets.add(r.status()+' '+u.origin+u.pathname)
  })
  function checkPage(path){
    const u=new URL(page.url())
    assert.ok(publicSites.includes(u.origin),u.origin)
    assert.equal(u.pathname,path)
    assert.equal(docs.get(u.origin+u.pathname+u.search),200,u.href)
    return u
  }
  async function attempt(label,run){
    try{await run();return true}
    catch(e){console.log('FAIL',width,label,page.url(),e.message.slice(0,280));failures.push([width,label,e.message.slice(0,160)]);return false}
  }
  async function old(file,dest){
    navigation.length=0
    const entry=await page.goto(legacy+'/'+file,{waitUntil:'commit'})
    await page.waitForURL(u=>publicSites.includes(u.origin)&&u.pathname+u.search+u.hash===dest,{waitUntil:'load',timeout:18000})
    const u=checkPage(dest.split(/[?#]/)[0])
    assert.equal(u.origin,main)
    assert.ok(navigation.every(site=>site===legacy||site===main),navigation.join(' -> '))
    assert.ok(entry.ok(),file+' '+entry.status())
    assert.ok(await page.locator('body').innerText().then(s=>s.length>5))
    console.log('REDIRECT',width,file,entry.status(),u.href,200)
  }
  const select=page.locator('#ask select[name=order]')
  const price=page.locator('#order-price')
  async function verifyOrder(code){
   const product=catalog[code]
   await select.waitFor({state:'visible'})
   const url=checkPage('/inquiry/')
   if(navigation.includes(legacy))assert.equal(url.origin,main)
   assert.equal(url.searchParams.get('order'),code)
   assert.equal(url.searchParams.get('system'),product.system)
   assert.equal(await select.inputValue(),code)
   assert.ok(await page.locator('#ask textarea').isVisible())
   assert.ok(await page.locator('#ask [name=email]').isVisible())
   assert.equal(await page.locator('#ask [name=consent]').isChecked(),false)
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

  let redirected=0,passed=0,orders=0
  for(const [file,dest] of Object.entries(routes)){
    if(await attempt(file,async()=>{
      await old(file,dest)
      if(studioPaths.includes(dest)){
        const canonical=await page.locator('head link[rel="canonical"]').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('href')))
        const og=await page.locator('head meta[property="og:url"]').evaluateAll(nodes=>nodes.map(n=>n.content))
        verifyMetadata(dest,canonical,og)
        console.log('DEST_META',width,file,canonical[0],og[0]||'-')
      }
      if(file==='privacy.html')assert.match(await page.locator('body').textContent(),/180일/)
      if(file==='index.html')await page.locator('#cards .card').first().waitFor()
    }))redirected++
  }
  if(!css.has(legacy+'/typography.css'))failures.push([width,'legacy CSS absent'])
  console.log('ROUTES',width,redirected,'of 12',css.has(legacy+'/typography.css'))
  for(const [file,code] of [['landing-page-service.html','web-standard'],['landing-page-service.html','web-premier-care'],['logo-design-service.html','logo-premium'],['logo-samples.html','logo-11'],['landing-sample.html','room'],['landing-sample-2.html','bread'],['landing-sample-3.html','axis'],['cardpilot-landing.html','cardpilot'],['','web-lite']]){
    if(await attempt('order '+code,async()=>{
      await old(file+'?order='+code+'#contact','/inquiry/?system='+catalog[code].system+'&order='+code)
      await verifyOrder(code)
      if(code==='web-standard')await page.screenshot({path:'review/'+width+'-legacy.png'})
    }))orders++
  }
  await attempt('erp',async()=>{
    await old('system-consultation.html?system=erp','/systems/inquiry/?system=erp')
    assert.equal(await page.locator('#choices input:checked').inputValue(),'erp')
  })
  await attempt('fallback',async()=>{
    await old('index.html?order=invalid#contact','/inquiry/')
    assert.equal(await select.inputValue(),'')
  })
  console.log('LEGACY ORDERS',width,orders,'of 9')
  async function journey(origin,path,code){
   const product=catalog[code]
   const dest='/studio/'+path+'/'
   if(origin===main&&code===cases[path][0]){
     const file=Object.keys(routes).find(file=>routes[file]===dest)
     assert.ok(file,dest)
     await old(file,dest)
   }else await page.goto(origin+dest,{waitUntil:'load'})
   const start=checkPage('/studio/'+path+'/')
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
     await page.screenshot({path:'review/'+new URL(origin).hostname+'-'+width+'-card-'+code+'.png'})
   }
   if(mobile)await link.tap()
   else await link.click()
   await verifyOrder(code)
   assert.equal(new URL(page.url()).origin,start.origin)
   if(['web-standard','web-premier-care','logo-premium','logo-11','axis','web-update'].includes(code))
     await page.screenshot({path:'review/'+new URL(origin).hostname+'-'+width+'-'+code+'.png'})

   console.log('PRODUCT',width,origin,start.origin,code,product.name,priceText(product),page.url())
   if(code==='web-standard'){
     assert.equal(await page.locator('.request .inquiry-intro').evaluate(e=>getComputedStyle(e).display),'block')
     await page.evaluate(()=>scrollTo({top:0,behavior:'instant'}))
     await page.screenshot({path:'review/'+new URL(origin).hostname+'-'+width+'-entry.png'})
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
     await page.screenshot({path:'review/'+new URL(origin).hostname+'-'+width+'-fields.png'})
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

  for(const site of [kr,render,main]){
    await attempt(site+' root',async()=>{
      navigation.length=0
      await page.goto(site+'/')
      console.log('ROOT',width,site,checkPage('/').href,200)
    })
    if(site!==main)await attempt(site+' Standard',()=>journey(site,'web','web-standard'))
  }
  for(const [path,codes] of Object.entries(cases)){
    for(const code of codes){
      if(await attempt(main+' '+code,()=>journey(main,path,code)))passed++
    }
  }
  console.log('SUMMARY',width,'routes',redirected,'orders',orders,'products',passed,'blocked',blocked.length,'errors',failures.length)
  await ctx.close()
 }))
} finally {await browser.close()}
console.log('RESULT',JSON.stringify({failures,blocked,badAssets:[...badAssets]}))
assert.equal(failures.length+blocked.length+badAssets.size,0)
