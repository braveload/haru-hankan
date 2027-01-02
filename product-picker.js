// Included inside the existing inquiry form closure with the server catalog.
const params=new URLSearchParams(location.search)
const code=params.getAll('order').length===1 ? params.get('order') : null
const initial=Object.hasOwn(products,code) ? products[code] : null
const query=initial?.system || params.get('system')
const group=document.createElement('label')
const title=document.createElement('span')
title.id='order-label'
title.textContent='상품 또는 스타일 (선택)'
group.style.cssText='display:block;margin:0 0 20px;min-width:0'
const picker=document.createElement('select')
picker.name='order'
picker.style.cssText='display:block;box-sizing:border-box;width:100%;max-width:100%;font:inherit;color:var(--ink,CanvasText);background:var(--plain,Canvas);border:1px solid currentColor;border-radius:10px;padding:12px 8px;margin-top:8px'
// Keep monthly and per-job units readable even on narrow mobile screens.
const amount=document.createElement('span')
amount.id='order-price'
amount.setAttribute('aria-live','polite')
amount.style.cssText='display:block;text-align:right;line-height:1.8'
picker.setAttribute('aria-describedby',amount.id)
picker.setAttribute('aria-labelledby',title.id)
group.append(title,picker,amount)
function showPrice() {
  const p=products[picker.value]
  amount.textContent=p?.price ? p.price.toLocaleString('ko-KR')+'원'+(p.unit?'/'+p.unit:'') : ''
}
picker.addEventListener('change',showPrice)
// Show a linked product first. General inquiries start with the service choices.
const services=form.querySelector('fieldset')
if(initial)services.before(group)
else services.after(group)
function refreshProducts(current=picker.value) {
  const systems=new Set(new FormData(form).getAll('system'))
  picker.replaceChildren(new Option('상품 지정 없이 문의',''))
  const seen=new Set()
  for(const p of Object.values(products)) {
    if(!systems.has(p.system) || (seen.has(p.name) && p.code!==current))continue
    if(products[current]?.name===p.name && p.code!==current)continue
    seen.add(p.name)
    picker.add(new Option(p.name,p.code,false,p.code===current))
  }
  group.style.display=seen.size?'block':'none'
  showPrice()
}
function syncSelection() {
  const url=new URL(location.href)
  if(picker.value)url.searchParams.set('order',picker.value)
  else url.searchParams.delete('order')
  const system=products[picker.value]?.system || form.querySelector('[name=system]:checked')?.value
  if(system)url.searchParams.set('system',system)
  else url.searchParams.delete('system')
  history.replaceState(null,'',url)
}
form.addEventListener('change',e=>{
  if(['system','order'].includes(e.target.name))syncSelection()
})
