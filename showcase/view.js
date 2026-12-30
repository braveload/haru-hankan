(()=>{
const links=[...document.querySelectorAll('.choices a,.compareLink')]
function select(){
 const key=links.find(a=>a.hash===location.hash)?.hash||'#erp'
 for(const link of links){
  if(link.hash===key)link.setAttribute('aria-current','true')
  else link.removeAttribute('aria-current')
 }
 for(const panel of document.querySelectorAll('.panel'))panel.hidden='#'+panel.dataset.key!==key
 document.querySelector('#compare').hidden=key!=='#all'
}
addEventListener('hashchange',select)
select()
})()
