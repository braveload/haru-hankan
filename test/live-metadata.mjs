// Fetch public HTML and public images only. Never execute downloaded JavaScript.
import assert from 'node:assert/strict'
const official='https://tigerlab82.com'
const hubs=['/','/studio/','/systems/','/inquiry/','/systems/inquiry/','/blog/']
const png=official+'/studio/assets/brand/haru-hankan-og.png'
const hosts=[official,'https://tigerlab82.kr','https://tigerlab82.onrender.com']
const pages=['web','branding','logos','cardpilot','portfolio/morrow-room','portfolio/cloud-bakery','portfolio/axis-growth','terms','privacy']
const images=new Set()
async function get(url){
  const r=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(25000)})
  assert.equal(r.status,200,url)
  return r
}
const raw=await (await get(official+'/catalog.js')).text()
const {catalog,stories}=JSON.parse(raw.slice(raw.indexOf('=')+1,raw.lastIndexOf(';const urlFor=')))
const dynamic=[...catalog.map(([id])=>'/projects/'+id+'/'),...stories.map(id=>'/log/'+id+'/')]
console.log('CATALOG',catalog.length,stories.length)
assert.ok(dynamic.length>0)
for(const path of dynamic)assert.match(path,/^\/(projects|log)\/[a-z0-9-]+\/$/)
function image(url){
  assert.equal(new URL(url).origin,official)
  images.add(url)
}
for(const host of hosts){
 let og=0,twitter=0,graphs=0,refs=0
 for(const path of [...hubs,...pages.map(p=>'/studio/'+p+'/'),...dynamic]){
   const html=await (await get(host+path)).text()
   const head=html.split(/<body\b|<\/head>/i)[0]
   const list=re=>Array.from(head.matchAll(re),m=>m[1])
   const ogImages=list(/<meta property="og:image" content="([^"]+)"/g)
   const cards=list(/<meta name="twitter:image" content="([^"]+)"/g)
   const ld=list(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)
   const studio=path.startsWith('/studio/')&&path!=='/studio/'
   const shared=!['/studio/terms/','/studio/privacy/'].includes(path)
   assert.equal(ogImages.length,+shared,path)
   assert.equal(cards.length,+((studio&&shared)||hubs.includes(path)),path)
   if(hubs.includes(path))assert.deepEqual(ogImages,[png],path)
   if(cards.length)assert.deepEqual(cards,ogImages)
   for(const url of [...ogImages,...cards])image(url)
   og+=ogImages.length
   twitter+=cards.length
   assert.deepEqual(list(/<link rel="canonical" href="([^"]+)"/g),[official+path])
   if(shared)assert.deepEqual(list(/<meta property="og:url" content="([^"]+)"/g),[official+path])
   assert.equal(ld.length,+studio,path)
   for(const block of ld){
     const data=JSON.parse(block)
     assert.equal(data['@context'],'https://schema.org')
     assert.ok(data['@graph'].some(node=>node.url===official+path))
     const json=JSON.stringify(data)
     assert.ok(!json.includes('tigerlab82.onrender.com'))
     const links=json.match(/https:\/\/tigerlab82\.com\/[^"]*/g)||[]
     refs+=links.length
     for(const url of links)if(/\.(png|svg|webp|jpg|jpeg)$/i.test(url))image(url)
     graphs++
   }
 }
 console.log('META_OK',host,'pages',hubs.length+pages.length+dynamic.length,'OG',og,'Twitter',twitter,'JSON-LD',graphs,'refs',refs)
 assert.equal(refs,206)
}
for(const url of images){
 const r=await get(url)
 const mime=r.headers.get('content-type'),data=Buffer.from(await r.arrayBuffer())
 assert.ok(mime.startsWith('image/')&&data.length>0,url)
 if(url===png){
   assert.equal(mime.split(';')[0],'image/png')
   assert.equal(data.subarray(0,8).toString('hex'),'89504e470d0a1a0a')
   assert.deepEqual([data.readUInt32BE(16),data.readUInt32BE(20)],[1200,630])
   console.log('BRAND_PNG_OK',url,1200,630)
 }
 console.log('IMAGE_OK',new URL(url).pathname,r.status,mime,data.length)
}
console.log('SHARE_OK',images.size,'unique images')
