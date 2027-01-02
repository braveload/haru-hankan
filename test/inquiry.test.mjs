import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,readdirSync,mkdtempSync,copyFileSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {gunzipSync} from 'node:zlib'
import {pathToFileURL} from 'node:url'
import {catalog} from '../products.mjs'
import {inquiryOrigin,prepareWorker,updatePages,brandPage} from '../inquiry.mjs'

const hosts=['tigerlab82.com','tigerlab82.kr','tigerlab82.onrender.com']
const files=readdirSync('.').filter(p=>/^chunk\d+$/.test(p)).sort()
const raw=gunzipSync(files.length ? Buffer.concat(files.map(p=>readFileSync(p))) : readFileSync('bundle.gz'))
const dir=mkdtempSync(join(tmpdir(),'tigerlab-inquiry-'))
let app,assets
try {
  copyFileSync('products.mjs',join(dir,'products.mjs'))
  writeFileSync(join(dir,'site.mjs'),prepareWorker(raw))
  ;({default:app,assets}=await import(pathToFileURL(join(dir,'site.mjs'))))
} finally {rmSync(dir,{recursive:true,force:true})}
updatePages(assets)
const content=key=>gunzipSync(Buffer.from(assets[key][2],'base64')).toString()
function bucket(){
  const rows=new Map()
  return {get:async k=>rows.has(k)?{json:async()=>JSON.parse(rows.get(k))}:null,
    put:async(k,v)=>{rows.set(k,v);return true},
    rows:()=>JSON.parse(rows.get('private/inquiries-v1.json')||'[]')}
}
const data=()=>({id:crypto.randomUUID(),systems:['web'],email:'fixture@example.invalid',message:'테스트 본문',consent:true})
function submit(b,payload,host=hosts[0],origin='https://'+host){
  const req=new Request('https://'+host+'/api/inquiry',{method:'POST',headers:{Origin:origin,'X-Inquiry':'1','Content-Type':'application/json'},body:JSON.stringify(payload)})
  return app.fetch(req,{BUCKET:b})
}
test('allow only matching HTTPS origins and retain independent worker check',async()=>{
  for(const host of hosts){
    const o='https://'+host
    assert.equal(inquiryOrigin(host,o),o)
    assert.equal((await submit(bucket(),data(),host)).status,200)
    for(const bad of [null,'null','http://'+host,o+'.invalid',o+':444','https://another.invalid',...hosts.filter(h=>h!==host).map(h=>'https://'+h)]){
      assert.equal(inquiryOrigin(host,bad),null)
      assert.equal((await submit(bucket(),data(),host,bad)).status,403)
    }
  }
  assert.equal(inquiryOrigin('other.invalid','https://other.invalid'),null)
})
test('all 35 choices survive validation, retry and storage with authoritative details',async()=>{
  assert.equal(Object.keys(catalog).length,35)
  for(const [code,p] of Object.entries(catalog)){
    const b=bucket(),payload={...data(),systems:[p.system,'erp'],order:code,price:1,product:{name:'untrusted'}}
    for(let i=0;i<2;i++)assert.equal((await submit(b,payload)).status,200)
    const rows=b.rows()
    assert.equal(rows.length,1)
    assert.deepEqual(rows[0].product,p)
    assert.equal(rows[0].order,code)
    assert.equal(rows[0].message,payload.message)
  }
  assert.equal(catalog['web-standard'].price,490000)
  assert.equal(catalog['web-premier-care'].unit,'월')
})
test('invalid order, mismatched system, missing consent or empty text cannot save',async()=>{
  const b=bucket()
  for(const patch of [{order:[]},{order:'constructor'},{order:'__proto__'},{order:'web-x'},{order:'logo-lite'},{order:null},{consent:false},{message:' '},{systems:[]}]){
    assert.equal((await submit(b,{...data(),...patch})).status,400)
  }
  assert.equal(b.rows().length,0)
  assert.equal((await submit(b,data())).status,200)
  assert.ok(!('product' in b.rows()[0]))
})
test('all studio links select the right category, including 11 plans and 18 samples',()=>{
  const seen=new Set()
  for(const path of Object.keys(assets).filter(p=>p.startsWith('/studio/')&&p.endsWith('/index.html'))){
    for(const [,system,code] of content(path).matchAll(/href="\/inquiry\/\?system=(\w+)&amp;order=([\w-]+)"/g)){
      assert.equal(catalog[code].system,system)
      seen.add(code)
    }
  }
  assert.deepEqual([...seen].sort(),Object.keys(catalog).filter(k=>!['orbit','sunny-days-coffee','maison-cafe'].includes(k)).sort())
  for(const type of ['web','branding'])assert.doesNotMatch(content('/studio/'+type+'/index.html'),/href="#contact">[^<]*문의/)
  new Function(content('/systems/ask.js'))
})
test('Gmail and Naver keep the inquiry recipient and use the 티거랩 subject',()=>{
  for(const [page,service] of [['web','랜딩페이지'],['branding','로고']]){
    const html=content('/studio/'+page+'/index.html')
    const links=Array.from(html.matchAll(/href="(https:\/\/mail\.(?:google|naver)\.com\/[^"]+)"/g),
      m=>new URL(m[1].replaceAll('&amp;','&')))
    assert.equal(links.length,2)
    for(const [host,key] of [['mail.google.com','su'],['mail.naver.com','subject']]){
      const url=links.find(link=>link.hostname===host)
      assert.deepEqual(url.searchParams.getAll('to'),['zxc1316@naver.com'])
      assert.deepEqual(url.searchParams.getAll(key),['['+service+'] 티거랩 문의'])
    }
  }
})

test('studio pages declare one official canonical and preserve the seven og:url tags',()=>{
  const shared=['web','branding','logos','cardpilot','portfolio/morrow-room','portfolio/cloud-bakery','portfolio/axis-growth']
  for(const page of [...shared,'terms','privacy']){
    const path='/studio/'+page+'/'
    const html=content(path+'index.html')
    const url='https://tigerlab82.com'+path
    const urls=pattern=>Array.from(html.matchAll(pattern),m=>m[1])
    assert.deepEqual(urls(/<link rel="canonical" href="([^"]+)"/g),[url],path)
    assert.deepEqual(urls(/<meta property="og:url" content="([^"]+)"/g),shared.includes(page)?[url]:[],path)
  }
})

test('share images and structured data use the public host, including graph references',()=>{
  let graphs=0, og=0, twitter=0
  for(const key of Object.keys(assets).filter(key=>key.endsWith('.html'))){
    const html=content(key)
    for(const [,tag,url] of html.matchAll(/<meta (?:name|property)="(og:image|twitter:image)" content="([^"]+)"/g)){
      if(tag==='og:image')og++
      else twitter++
      const image=new URL(url)
      assert.equal(image.origin,'https://tigerlab82.com',key)
      assert.ok(assets[image.pathname]?.[0].startsWith('image/'),key+' '+url)
    }
    for(const [,body] of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)){
      const data=JSON.parse(body)
      assert.doesNotMatch(JSON.stringify(data),/tigerlab82\.onrender\.com/i,key)
      assert.ok(data['@graph'].some(item=>item.url==='https://tigerlab82.com'+key.slice(0,-10)),key)
      graphs++
    }
  }
  assert.deepEqual({graphs,og,twitter},{graphs:9,og:24,twitter:13})
})

test('dynamic project and log metadata are independent of the request host',async()=>{
  for(const path of ['/projects/teraum/','/log/backup/'])for(const host of hosts){
    const response=await app.fetch(new Request('https://'+host+path),{BUCKET:bucket()})
    assert.equal(response.status,200)
    const html=await response.text()
    for(const tag of ['<link rel="canonical" href="','<meta property="og:url" content="'])
      assert.ok(html.includes(tag+'https://tigerlab82.com'+path+'"'),host+path)
    assert.match(html,/<meta property="og:image" content="https:\/\/tigerlab82\.com\//)
  }
})

test('brand pages include a single official URL and PNG even for alternate hosts and order links',async()=>{
  const origin='https://tigerlab82.com'
  const png='/studio/assets/brand/haru-hankan-og.png'
  const [mime,zipped,data]=assets[png]
  const bytes=Buffer.from(data,'base64')
  const image=zipped?gunzipSync(bytes):bytes
  assert.equal(mime,'image/png')
  assert.equal(image.subarray(0,8).toString('hex'),'89504e470d0a1a0a')
  assert.deepEqual([image.readUInt32BE(16),image.readUInt32BE(20)],[1200,630])
  function check(html,path) {
    const head=html.split(/<body\b|<\/head>/i)[0]
    const values=re=>Array.from(head.matchAll(re),m=>m[1])
    assert.deepEqual(values(/<link rel="canonical" href="([^"]+)"/g),[origin+path])
    assert.deepEqual(values(/<meta property="og:url" content="([^"]+)"/g),[origin+path])
    assert.deepEqual(values(/<meta property="og:image" content="([^"]+)"/g),[origin+png])
    assert.deepEqual(values(/<meta name="twitter:image" content="([^"]+)"/g),[origin+png])
    assert.doesNotMatch(head,/tigerlab82\.onrender\.com|yeoul\/erp\/cover\.svg/)
  }
  for(const path of ['/','/studio/','/systems/','/inquiry/','/systems/inquiry/','/blog/']){
    for(const host of hosts){
      const req=new Request('https://'+host+path+'?system=web&order=web-lite')
      const r=await app.fetch(req,{BUCKET:bucket()})
      assert.equal(r.status,200,path)
      check(await r.text(),path)
    }
  }
  check(brandPage(readFileSync('showcase/index.html','utf8'),'/systems/'),'/systems/')
})
