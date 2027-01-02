import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,readdirSync,mkdtempSync,copyFileSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {gunzipSync} from 'node:zlib'
import {pathToFileURL} from 'node:url'
import {catalog} from '../products.mjs'
import {inquiryOrigin,prepareWorker,updatePages} from '../inquiry.mjs'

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
