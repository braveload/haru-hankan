const assert=require('node:assert/strict')
const {readFileSync,readdirSync}=require('node:fs')
const vm=require('node:vm')
const script=new vm.Script(readFileSync('site/inquiry-redirect.js','utf8'))
const choices=JSON.parse(readFileSync('site/selection.js','utf8').split('const choices = ')[1].split(';')[0])
assert.equal(Object.keys(choices).length,35)
const origin='https://tigerlab82.onrender.com'
let count=0
for(const file of readdirSync('site').filter(f=>f.endsWith('.html'))){
 const html=readFileSync('site/'+file,'utf8')
 if(!html.includes('/inquiry-redirect.js'))continue
 const href=html.match(/rel="canonical" href="([^"]+)"/)[1]
 function run(search='',hash=''){
   let to
   script.runInNewContext({URL,URLSearchParams,document:{querySelector:()=>({href})},location:{search,hash,replace:x=>{to=x}}})
   return new URL(to)
 }
 assert.equal(run().href,href)
 for(const [code,[kind]] of Object.entries(choices))for(const hash of ['','#contact']){
   const url=run('?order='+code+'&email=drop&price=1',hash)
   const system=/(-care|-edit|-update)$/.test(code)?'care':({landing_page:'web',logo_branding:'logo',cardpilot:'cardpilot'})[kind]
   assert.equal(url.href,origin+'/inquiry/?system='+system+'&order='+code)
   count++
 }
 for(const query of ['?order=bogus','?order=__proto__','?order=web&order=logo','?order=']){
   assert.equal(run(query).search,'')
 }
 if(file==='system-consultation.html')assert.equal(run('?system=erp').href,origin+'/systems/inquiry/?system=erp')
 if(file==='index.html'){
   assert.equal(run('','#pricing').href,origin+'/studio/web/#pricing')
   assert.equal(run('','#portfolio').href,origin+'/studio/#portfolio')
   assert.equal(run('','#contact').href,origin+'/inquiry/')
 }
}
assert.equal(count,840)
console.log('Passed',count,'legacy combinations plus fallback and system checks')
