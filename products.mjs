// Amounts in KRW. A sample is a design reference, not a fixed-price offer.
const catalog = {}
function add(code, system, name, price = null, unit = '') {
  catalog[code] = {code, system, name, price, unit}
}
add('web', 'web', '랜딩페이지 제작')
add('logo', 'logo', '로고 제작')
add('cardpilot', 'cardpilot', '카드파일럿 이용')
for (const [tier, web, logo] of [['Lite',290000,90000],['Standard',490000,190000],['Premium',790000,390000]]) {
  add('web-' + tier.toLowerCase(), 'web', '랜딩페이지 ' + tier, web)
  add('logo-' + tier.toLowerCase(), 'logo', '로고 ' + tier, logo)
}
add('web-edit','care','랜딩페이지 간단 수정',33000,'건')
add('web-update','care','랜딩페이지 일반 수정',55000,'건')
for (const [tier, price] of [['Lite',49000],['Standard',99000],['Premier',199000]]) {
  add('web-' + tier.toLowerCase() + '-care', 'care', '랜딩페이지 ' + tier + ' 유지보수', price, '월')
}
for (const [code, name] of Object.entries({room:'모로우룸',bread:'구름빵집',axis:'AXIS GROWTH'}))
  add(code, 'web', '랜딩페이지 · ' + name + ' 스타일')
const logos = ['경성다방','NOVA LABS','FLUX','ORBIT','MUSE','NOIR ATELIER','URBAN CO','SUNNY DAYS','MAISON CAFÉ','구름빵집','담록','FLOWBIT','모아펫','NOIR N°7','새봄의원']
logos.forEach((name, i) => add('logo-' + (i+6), 'logo', '로고 · ' + name + ' 스타일'))
for (const [code,id] of Object.entries({'sunny-days-coffee':13,orbit:9,'maison-cafe':14}))
  add(code, 'logo', catalog['logo-'+id].name)
export {catalog}
export function productFor(code) {
  return typeof code === 'string' && Object.hasOwn(catalog, code) ? catalog[code] : null
}
