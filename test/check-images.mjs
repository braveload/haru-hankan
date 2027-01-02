import {readFileSync,readdirSync} from 'node:fs'
import assert from 'node:assert/strict'
const images=[
  "/compass.webp",
  "/media/dark.png",
  "/media/show.png",
  "/media/shrine.webp",
  "/media/story0.webp",
  "/media/story1.webp",
  "/media/story2.webp",
  "/media/studio.webp",
  "/pan.webp",
  "/studio.webp",
  "/studio/assets/brand/haru-hankan-og.png",
  "/studio/assets/portfolio/flux.png",
  "/studio/assets/portfolio/gyeongseong-dabang.png",
  "/studio/assets/portfolio/maison-cafe.png",
  "/studio/assets/portfolio/muse.png",
  "/studio/assets/portfolio/noir-atelier.png",
  "/studio/assets/portfolio/nova-labs.png",
  "/studio/assets/portfolio/orbit.png",
  "/studio/assets/portfolio/sunny-days-coffee.png",
  "/studio/assets/portfolio/urban-co.png",
  "/yeoul/erp/cover.svg"
]
const old='tigerlab82.onrender.com'
let count=0,stale=0
for(const dir of ['s','card','showcase']){
 for(const file of readdirSync(dir).filter(name=>name.endsWith('.html'))){
  count++
  const html=readFileSync(dir+'/'+file,'utf8')
  if(html.includes(old)){stale++;console.log('REFERENCE',dir,file)}
 }
}
console.log('EXTRA_HTML',count,stale)
for(const path of images){
 const r=await fetch('https://tigerlab82.com'+path,{redirect:'error',signal:AbortSignal.timeout(15000)})
 const mime=r.headers.get('content-type'), bytes=Buffer.from(await r.arrayBuffer())
 console.log('IMAGE',path,r.status,mime,bytes.length)
 assert.equal(r.status,200)
 assert.ok(mime.startsWith('image/')&&bytes.length>0)
}
console.log('IMAGES_OK',images.length)
