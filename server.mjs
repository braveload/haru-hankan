import {createServer} from 'node:http'
import {readFileSync,readdirSync,writeFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {createHmac} from 'node:crypto'
import {prepareWorker, updatePages, inquiryOrigin, brandPage} from './inquiry.mjs'
import {bridge} from './bridge.mjs'
const config=process.env.TIGER_BRIDGE
const db=bridge(config)
const files=readdirSync('.').filter(x=>/^chunk\d+$/.test(x)).sort()
const src=gunzipSync(files.length?Buffer.concat(files.map(f=>readFileSync(f))):readFileSync('bundle.gz'))
writeFileSync('./public-site.mjs',prepareWorker(src))
const {default:app,live,state,assets}=await import('./public-site.mjs')
updatePages(assets)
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
previews.set('/home-orange.css',['text/css; charset=utf-8',`/* TigerLab82 home */
#home{--a:#ff8500;--accent-text:#ad4600}
#home.night{--accent-text:#ffa747}
#home nav a:not(.make):is(.active,:hover,:focus-visible),#home .services i,#home .topics [aria-pressed=true],#home #projects .heading button{color:var(--accent-text)}
#home .bar .make,#home .feature .primary,#home .desk-links a:first-child{background:var(--a);border-color:var(--a);color:#231709}
#home :is(.bar .make,.feature .primary,.desk-links a:first-child):is(:hover,:focus-visible){background:#ffad50;opacity:1}
#home #log,#home #notes{--ink:#ffa343;--tone:#f2dcc2;--line:#ffbd7c42;color:var(--ink);background:var(--surface)}
#home #log{--surface:#082f29}
#home #notes{--surface:#1c2223;border-image:linear-gradient(var(--surface),var(--surface)) fill 0 / 0 / 0 100vw}
#home :is(#log,#notes) :is(h2,h3,summary,strong,.out,.moreNotes){color:var(--ink)}
#home :is(#log,#notes) h2{color:var(--a)}
#home :is(#log,#notes) :is(p,small,.meta,.heading span,.orchard span){color:var(--tone)}
#home #notes .notehead{border-color:var(--a)}
#home #notes .moreNotes{border-color:currentColor}
#home :is(#log,#notes) a:is(:hover,:focus-visible){opacity:1}
#home :is(#log,#notes) a:is(:hover,:focus-visible) :is(h3,strong){color:#ffca82;text-decoration:underline;text-underline-offset:.2em}
#home #notes .moreNotes:is(:hover,:focus-visible){color:#231709;background:var(--a);border-color:var(--a)}
#home :is(#log,#notes) :focus-visible{outline:2px solid #ffbd72;outline-offset:3px}
@media(max-width:760px){#home .services a:last-child{background:var(--a);color:#231709}}
#home .services,#home #projects{--surface:#1c2223;--ink:#ffa343;--accent-text:#ffa343;--tone:#f2dcc2;--line:#ffbd7c42;color:var(--ink);background:var(--surface);border-image:linear-gradient(var(--surface),var(--surface)) fill 0 / 0 / 0 100vw}
#home .services a:is(:hover,:focus-visible){opacity:1;background:#35302a}
#home .services a:focus-visible{outline:2px solid #ffbd72;outline-offset:-3px}
#home .services small,#home #projects .card p{color:var(--tone)}
#home #projects h2{color:var(--a)}
#home #projects :is(h3,.meta){color:var(--ink)}
#home #projects .card:is(:hover,:focus-visible) h3,#home #projects .heading button:hover{color:#ffca82;text-decoration:underline;text-underline-offset:.2em}
#home #projects :focus-visible{outline:2px solid #ffbd72;outline-offset:3px}
#home #projects #filters [aria-pressed=true]{background:var(--a);color:#231709}
@media(max-width:760px){#home .services a:last-child:is(:hover,:focus-visible){background:#ffad50}}`])
for(const file of ['view.js','view.css',...'erp mes group edms lims orders'.split(' ').map(k=>k+'.webp')]){
 const type=file.endsWith('.js')?'text/javascript':file.endsWith('.css')?'text/css':'image/webp'
 previews.set('/systems/preview/'+file,[type,readFileSync('./showcase/'+file)])
}
for(const [file,type] of [['demo.js','text/javascript'],['ui.css','text/css']]){
 previews.set('/yeoul/'+file,[type+'; charset=utf-8',readFileSync('./showcase/'+file)])
}
const hub=brandPage(readFileSync('./showcase/index.html','utf8'),'/systems/')
const cards=new Map()
for(const [path,type,file] of [['/card/','text/html; charset=utf-8','card/index.html'],['/card/g1.html','text/html; charset=utf-8','card/g1.html'],['/card/g2.html','text/html; charset=utf-8','card/g2.html'],['/card/tigerlab82.vcf','text/vcard; charset=utf-8','card/tigerlab82.vcf'],['/card/og.png','image/png','card/og.png']])cards.set(path,[type,readFileSync('./'+file)])
const demos=new Map()
for(const file of readdirSync('./s')){
 const m=/^([a-z0-9-]+)\.html$/.exec(file)
 if(m&&m[1]!=='index')demos.set(m[1],readFileSync('./s/'+file))
}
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
 if(p==='/robots.txt'){
  res.setHeader('Content-Type','text/plain; charset=utf-8')
  return end(200,req.method==='HEAD'?'':'User-agent: *\nDisallow: /s/\n')
 }
 if(p==='/s'||p.startsWith('/s/')){
  res.setHeader('X-Robots-Tag','noindex, nofollow')
  if(p==='/s'||p==='/s/'||p==='/s/index.html')return end(404,'Not Found')
  const m=/^\/s\/([a-z0-9-]+)(\.html)?$/.exec(p)
  const demo=m&&demos.get(m[1])
  if(!demo)return end(404,'Not Found')
  if(m[2]){res.setHeader('Location','/s/'+m[1]);return end(301)}
  res.setHeader('Content-Type','text/html; charset=utf-8')
  res.setHeader('Cache-Control','no-cache')
  return end(200,req.method==='HEAD'?'':demo)
 }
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
 const origin=inquiryOrigin(req.headers.host, headers.get('origin'))
 if(!origin)return end(403)
 // Match the worker's independent same-origin check without changing the client header.
 url.host=new URL(origin).host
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
  const html=(await response.text()).replace('<body id="home">','<link rel="stylesheet" href="/home-orange.css"><body id="home">')
  response.headers.forEach((v,k)=>{if(!['content-length','etag','content-encoding'].includes(k))res.setHeader(k,v)})
  const marker='<a href="#home">맨 위로</a>'
  return end(200,html.includes('href="/card/"')?html:html.replace(marker,'<a href="/card/">대표 명함 받기</a>'+marker))
 }
 response.headers.forEach((v,k)=>res.setHeader(k,v))
 end(response.status,Buffer.from(await response.arrayBuffer()))
 }catch{end(503,'Service temporarily unavailable')}
}).listen(process.env.PORT||10000,'0.0.0.0')
