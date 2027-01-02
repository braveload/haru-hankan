(() => {
  const target = new URL(document.querySelector('link[rel=canonical]').href)
  const params = new URLSearchParams(location.search)
  const single = key => params.getAll(key).length === 1 ? params.get(key) : ''
  const order = single('order')
  const requested = single('system')
  const system = /^(web|logo|care|cardpilot|erp|mes|group|edms|lims|orders|other)$/.test(requested) ? requested : ''
  const groups = {
    web: /^(web(-lite|-standard|-premium)?|room|bread|axis)$/,
    logo: /^(logo(-lite|-standard|-premium|-[6-9]|-1[0-9]|-20)?|sunny-days-coffee|maison-cafe|orbit)$/,
    care: /^web-(edit|update|(lite|standard|premier)-care)$/,
    cardpilot: /^cardpilot$/
  }
  const product = Object.keys(groups).find(key => groups[key].test(order))
  const hash = location.hash
  if (product || hash === '#contact' || params.has('order') || system || target.pathname === '/systems/inquiry/') {
    const business = !product && target.pathname.startsWith('/systems/')
    target.pathname = business ? '/systems/inquiry/' : '/inquiry/'
    if (product || system) target.searchParams.set('system', product || system)
    if (product) target.searchParams.set('order', order)
  } else if (target.pathname === '/' && ['#pricing', '#portfolio'].includes(hash)) {
    target.pathname = hash === '#pricing' ? '/studio/web/' : '/studio/'
    target.hash = hash
  } else if (/^#[a-zA-Z0-9_-]+$/.test(hash)) {
    target.hash = hash
  }
  location.replace(target.href)
})()
