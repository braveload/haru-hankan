import {gzipSync,gunzipSync} from 'node:zlib'
import {readFileSync} from 'node:fs'
import {catalog, productFor} from './products.mjs'

const allowed = new Set(['https://tigerlab82.com','https://tigerlab82.kr','https://tigerlab82.onrender.com'])
export function inquiryOrigin(host, origin) {
  return allowed.has(origin) && new URL(origin).host === host?.toLowerCase() ? origin : null
}

function replaceOnce(text, from, to) {
  if (!text.includes(from) || text.indexOf(from) !== text.lastIndexOf(from)) throw Error('Check inquiry integration: '+from)
  return text.replace(from, () => to)
}

// The Render export is shipped as compressed chunks. Keep its validation,
// deduplication and conditional writes intact. Fail the build on template drift.
export function prepareWorker(bytes) {
  const marker = 'item={client:(x.client'
  return replaceOnce(bytes.toString(), marker, `const product=productFor(x.order)
 if(x.order!==undefined && (!product || !x.systems.includes(product.system)))
   return reply({error:'선택한 상품과 관심 서비스를 다시 확인해 주세요.'},400)
 item={...(product?{order:product.code,product}:{}),client:(x.client`) +
    "\nimport {productFor} from './products.mjs'\nexport {live,state,assets}\n"
}

function href(code) {
  return '/inquiry/?system='+productFor(code).system+'&amp;order='+code
}
export function updatePages(assets) {
  function edit(path, fn) {
    const entry=assets[path]
    if (!entry?.[1]) throw Error('Missing compressed asset '+path)
    const text=gunzipSync(Buffer.from(entry[2],'base64')).toString()
    entry[2]=gzipSync(fn(text)).toString('base64')
  }
  function editStudio(dir, transform = html => html) {
    const path='/studio/'+dir+'/'
    const oldUrl='https://tigerlab82.onrender.com'+path
    const officialUrl='https://tigerlab82.com'+path
    edit(path+'index.html', html => {
      // Keep asset URLs and the inquiry origin allowlist independent of page metadata.
      for(const prefix of ['<link rel="canonical" href="','<meta property="og:url" content="'])
        html=html.replace(prefix+oldUrl+'"',prefix+officialUrl+'"')
      return transform(html)
    })
  }
  for(const dir of ['terms','privacy'])editStudio(dir)
  for (const [dir,system] of [['web','web'],['branding','logo'],['logos','logo'],['cardpilot','cardpilot']]) {
    editStudio(dir, html => {
      html=html.replaceAll('href="/inquiry/?system='+system+'"','href="'+href(system)+'"')
      if (dir==='logos') {
        const keys=['gyeongseong-dabang','nova-labs','flux','orbit','muse','noir-atelier','urban-co','sunny-days-coffee','maison-cafe']
        const seen=new Set()
        html=html.replace(/<figure class="social-card">[\s\S]*?<\/figure>|<article class="card">[\s\S]*?<\/article>/g, block=>{
          const tile=block.match(/class="canvas c([1-6])"/)
          const index=tile ? 8+Number(tile[1]) : keys.indexOf(block.match(/portfolio\/([\w-]+)\.png/)?.[1])
          if (index<0) throw Error('Unknown logo sample')
          const code='logo-'+(index+6)
          seen.add(code)
          const end=tile?'</article>':'</figcaption>'
          return replaceOnce(block,end,'<a class="orderStyle" href="'+href(code)+'" aria-label="'+catalog[code].name+' 문의">이 스타일 문의 ↗</a>'+end)
        })
        if (seen.size!==15) throw Error('Incomplete logo links')
        html=html.replace('</head>','<style>.orderStyle{display:block;width:fit-content;margin:0 20px 18px;color:inherit;font-weight:700;text-decoration:underline;text-underline-offset:4px}.social-card figcaption{flex-wrap:wrap}.social-card .orderStyle{margin:6px 0 0;flex-basis:100%}</style></head>')
      } else if (system!=='cardpilot') {
        const service=system==='web'?'랜딩페이지':'로고'
        const subject=brand=>encodeURIComponent('['+service+'] '+brand+' 문의')
        for(const key of ['su','subject'])
          html=html.replace('&amp;'+key+'='+subject('하루한칸'),'&amp;'+key+'='+subject('티거랩'))
        const labels={Lite:'lite',Standard:'standard',Premium:'premium'}
        if(system==='web') Object.assign(labels,{'간단 수정':'edit','일반 수정':'update','Lite 유지보수':'lite-care','Standard 유지보수':'standard-care','Premier 유지보수':'premier-care'})
        for(const [label,suffix] of Object.entries(labels)) {
          const anchor='href="#contact">'+label+' 문의</a>'
          html=replaceOnce(html,anchor,anchor.replace('#contact',href(system+'-'+suffix)))
        }
      }
      return html
    })
  }
  for (const [slug,code] of Object.entries({'morrow-room':'room','axis-growth':'axis','cloud-bakery':'bread'}))
    editStudio('portfolio/'+slug, html => replaceOnce(html,'href="/studio/#contact">제작 문의 →','href="'+href(code)+'">이 스타일 문의 →'))
  const formCode=readFileSync(new URL('./product-picker.js',import.meta.url),'utf8')
  edit('/systems/ask.js', js => {
    js=replaceOnce(js,"const query=new URLSearchParams(location.search).get('system')",
      'const products='+JSON.stringify(catalog)+'\n'+formCode)
    js=replaceOnce(js,'box.onchange=()=>{','box.onchange=()=>{refreshProducts();')
    js=replaceOnce(js,'example()\nlet id=', 'refreshProducts(initial?.code)\nexample()\nlet id=')
    return replaceOnce(js,'JSON.stringify({id,systems,message,','JSON.stringify({id,systems,order:picker.value||undefined,message,').replace('관심 서비스을','관심 서비스를')
  })
  for(const form of ['/inquiry/index.html','/systems/inquiry/index.html'])
    edit(form, html => {
      // Keep the home page's two-column hero grid out of the inquiry instructions.
      html=replaceOnce(html,'<div class="intro">','<div class="inquiry-intro">')
      html=replaceOnce(html,'name@company.com 또는 010-0000-0000','a@example.org / 010-0000-0000')
      return html.replace('연락처, 관심 서비스, 문의 내용','연락처, 관심 서비스와 선택 상품, 문의 내용')
    })
}
