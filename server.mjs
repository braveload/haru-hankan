import {createServer} from 'node:http'
import {readFileSync,readdirSync,writeFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {createHmac} from 'node:crypto'
import {bridge} from './bridge.mjs'
const config=process.env.TIGER_BRIDGE
const db=bridge(config)
const files=readdirSync('.').filter(x=>/^chunk\d+$/.test(x)).sort()
const src=gunzipSync(files.length?Buffer.concat(files.map(f=>readFileSync(f))):readFileSync('bundle.gz'))
writeFileSync('./public-site.mjs',src+'\nexport {live,state}')
const {default:app,live,state}=await import('./public-site.mjs')
const home='https://tigerlab82.onrender.com'
const env={BUCKET:db}
const test=async()=>{
 await db.get('check/start')
 for(const p of ['/','/studio/','/blog/','/inquiry/','/systems/','/catalog.js','/yeoul/group/']){
 const r=await app.fetch(new Request(home+p),env)
 if(!r.ok||!(await r.text()).length)throw Error('missing '+p)
 }
 const mock=new Map(),bucket={get:async k=>mock.has(k)?{json:async()=>JSON.parse(mock.get(k))}:null,put:async(k,v)=>{mock.set(k,v);return true}}
 const testReq=()=>new Request(home+'/api/inquiry',{method:'POST',headers:{Origin:home,'X-Inquiry':'1','Content-Type':'application/json'},body:JSON.stringify({client:'example',consent:true,email:'test@example.org',message:'test',systems:['web'],id:'abcdef01-abcd-4012-abcd-012345678901'})})
 for(let i=0;i<2;i++)if((await (await app.fetch(testReq(),{BUCKET:bucket})).json()).ticket!=='ABCDEF01-ABCD')throw Error('inquiry')
 if(JSON.parse([...mock.values()][0]).length!==1)throw Error('duplicate')
 console.log('TIGER82 ready: bridge, seven pages, isolated inquiry and dedup passed')
}
await test()
const previews=new Map()
for(const file of ['view.js','view.css',...'erp mes group edms lims orders'.split(' ').map(k=>k+'.webp')]){
 const type=file.endsWith('.js')?'text/javascript':file.endsWith('.css')?'text/css':'image/webp'
 previews.set('/systems/preview/'+file,[type,readFileSync('./showcase/'+file)])
}
for(const [file,type] of [['demo.js','text/javascript'],['ui.css','text/css']]){
 previews.set('/yeoul/'+file,[type+'; charset=utf-8',readFileSync('./showcase/'+file)])
}
const hub=readFileSync('./showcase/index.html')
const cards=new Map()
for(const [path,type,file] of [['/card/','text/html; charset=utf-8','card/index.html'],['/card/g1.html','text/html; charset=utf-8','card/g1.html'],['/card/g2.html','text/html; charset=utf-8','card/g2.html'],['/card/tigerlab82.vcf','text/vcard; charset=utf-8','card/tigerlab82.vcf'],['/card/og.png','image/png','card/og.png']])cards.set(path,[type,readFileSync('./'+file)])
createServer(async(req,res)=>{
 res.setHeader('X-Content-Type-Options','nosniff')
 res.setHeader('Referrer-Policy','strict-origin-when-cross-origin')
 const end=(s,m='')=>{res.statusCode=s;res.end(m)}
 try{
 if(!req.url.startsWith('/')||req.url.startsWith('//'))return end(400)
 const url=new URL(home+req.url),p=url.pathname
 if(url.origin!==home||p.includes('%')||p.includes('//')||p.startsWith('/admin')||p.startsWith('/api')&&p!='/api/inquiry')return end(404)
 if(p==='/healthz')return end(200,'OK')
 if(p==='/api/inquiry'?req.method!=='POST':!['GET','HEAD'].includes(req.method))return end(405)
 if(p==='/card'){res.setHeader('Location','/card/');return end(302)}
 if(cards.has(p)){
  const [type,bytes]=cards.get(p)
  res.setHeader('Content-Type',type)
  res.setHeader('Cache-Control','no-cache')
  return end(200,req.method==='HEAD'?'':bytes)
 }
 if(previews.has(p)){
  const [type,bytes]=previews.get(p)
  res.setHeader('Content-Type',type)
  return end(200,bytes)
 }
 if(p.startsWith('/uploads/')&&!live((await state(db)).items).some(i=>i.images.some(([v])=>v===p.slice(1))))return end(404)
 const headers=new Headers()
 for(const h of ['content-type','x-inquiry','origin','sec-fetch-dest'])if(req.headers[h])headers.set(h,req.headers[h])
 if(headers.get('sec-fetch-dest')==='document'){
 const ip=String(req.headers['cf-connecting-ip']||req.headers['x-forwarded-for']||'').split(',').pop()
 if(ip)headers.set('oai-authenticated-user-id',createHmac('sha256',config).update(ip+new Date().toISOString().slice(0,10)).digest('hex'))
 }
 let body
 if(req.method==='POST'){
 if(headers.get('origin')!==home)return end(403)
 let size=0,parts=[]
 for await(const chunk of req){size+=chunk.length;if(size>16000)return end(413);parts.push(chunk)}
 body=Buffer.concat(parts)
 }
 const response=await app.fetch(new Request(url,{method:req.method,headers,body}),env)
 if(response.status===200&&(p==='/systems/'||p==='/systems/index.html')){
  res.setHeader('Content-Type','text/html; charset=utf-8')
  return end(200,hub)
 }
 if(response.status===200 && (p==='/' || p==='/index.html') && response.headers.get('content-type')?.includes('text/html')){
  const html=await response.text()
  response.headers.forEach((v,k)=>{if(!['content-length','etag','content-encoding'].includes(k))res.setHeader(k,v)})
  const marker='<a href="#home">맨 위로</a>'
  return end(200,html.includes('href="/card/"')?html:html.replace(marker,'<a href="/card/">대표 명함 받기</a>'+marker))
 }
 response.headers.forEach((v,k)=>res.setHeader(k,v))
 end(response.status,Buffer.from(await response.arrayBuffer()))
 }catch{end(503,'Service temporarily unavailable')}
}).listen(process.env.PORT||10000,'0.0.0.0')
