function bridge(config){
 const {url,key,secret}=JSON.parse(config)
 async function call(op,path,values={}){
  const res=await fetch(url+'/rest/v1/rpc/tiger82_bridge',{method:'POST',headers:{apikey:key,'Content-Type':'application/json'},body:JSON.stringify({secret,op,path,...values}),signal:AbortSignal.timeout(7000),redirect:'error'})
  if(!res.ok)throw Error('bridge '+res.status)
  return res.json()
 }
 return {async get(path){
  const r=await call('get',path)
  if(!r)return null
  return {etag:r.etag,json:async()=>JSON.parse(r.v),text:async()=>r.v,body:r.mime?Uint8Array.from(atob(r.v),c=>c.charCodeAt(0)):r.v,httpMetadata:{contentType:r.mime}}
 },async put(path,v,opt={}){
  const mime_type=opt.httpMetadata?.contentType||null
  if(mime_type){let data=new Uint8Array(v),out='';for(let i=0;i<data.length;i+=16384)out+=String.fromCharCode(...data.subarray(i,i+16384));v=btoa(out)}
  return call('put',path,{payload:v,mime_type,expected:opt.onlyIf?.etagMatches||opt.onlyIf?.etagDoesNotMatch||null})
 }}
}
export {bridge}
