(() => {
  const choices = {
  "room": [
    "landing_page",
    "모로우룸"
  ],
  "sunny-days-coffee": [
    "logo_branding",
    "써니데이즈 커피"
  ],
  "orbit": [
    "logo_branding",
    "오르빗"
  ],
  "bread": [
    "landing_page",
    "구름빵집"
  ],
  "axis": [
    "landing_page",
    "AXIS GROWTH"
  ],
  "maison-cafe": [
    "logo_branding",
    "메종 카페"
  ],
  "logo-6": [
    "logo_branding",
    "경성다방"
  ],
  "logo-7": [
    "logo_branding",
    "NOVA LABS"
  ],
  "logo-8": [
    "logo_branding",
    "FLUX"
  ],
  "logo-9": [
    "logo_branding",
    "ORBIT"
  ],
  "logo-10": [
    "logo_branding",
    "MUSE"
  ],
  "logo-11": [
    "logo_branding",
    "NOIR ATELIER"
  ],
  "logo-12": [
    "logo_branding",
    "URBAN CO"
  ],
  "logo-13": [
    "logo_branding",
    "SUNNY DAYS"
  ],
  "logo-14": [
    "logo_branding",
    "MAISON CAFÉ"
  ],
  "logo-15": [
    "logo_branding",
    "구름빵집"
  ],
  "logo-16": [
    "logo_branding",
    "담록"
  ],
  "logo-17": [
    "logo_branding",
    "FLOWBIT"
  ],
  "logo-18": [
    "logo_branding",
    "모아펫"
  ],
  "logo-19": [
    "logo_branding",
    "NOIR N°7"
  ],
  "logo-20": [
    "logo_branding",
    "새봄의원"
  ],
  "logo": [
    "logo_branding",
    "로고 제작"
  ],
  "web": [
    "landing_page",
    "랜딩페이지 제작"
  ],
  "web-lite": [
    "landing_page",
    "랜딩페이지 Lite"
  ],
  "web-standard": [
    "landing_page",
    "랜딩페이지 Standard"
  ],
  "web-premium": [
    "landing_page",
    "랜딩페이지 Premium"
  ],
  "web-edit": [
    "landing_page",
    "랜딩페이지 간단 수정"
  ],
  "web-update": [
    "landing_page",
    "랜딩페이지 일반 수정"
  ],
  "web-lite-care": [
    "landing_page",
    "랜딩페이지 Lite 유지보수"
  ],
  "web-standard-care": [
    "landing_page",
    "랜딩페이지 Standard 유지보수"
  ],
  "web-premier-care": [
    "landing_page",
    "랜딩페이지 Premier 유지보수"
  ],
  "logo-lite": [
    "logo_branding",
    "로고 Lite"
  ],
  "logo-standard": [
    "logo_branding",
    "로고 Standard"
  ],
  "logo-premium": [
    "logo_branding",
    "로고 Premium"
  ],
  "cardpilot": [
    "cardpilot",
    "카드파일럿 이용"
  ]
};
  const type = document.querySelector('#inquiry-type');
  const message = document.querySelector('#inquiry-message');
  if (!message || !type) return;
  const eventFor = (event, id) => {
    const product = Object.hasOwn(choices, id) ? id : 'direct';
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({event, product});
  };
  const current = () => new URLSearchParams(location.search).get('order');
  type.form.addEventListener('input', () => eventFor('inquiry_start', current()), {once:true});
  type.form.addEventListener('haru:confirmed', () => eventFor('inquiry_confirmed', current()));
  const apply = () => {
    const id = new URLSearchParams(location.search).get('order');
    if (!Object.hasOwn(choices, id)) return;
    const [kind, label] = choices[id];
    const previous = message.dataset.prefix || '';
    const draft = message.value.startsWith(previous) ? message.value.slice(previous.length) : message.value;
    const prefix = '[' + label + (['landing_page','logo_branding'].includes(kind) && !/^(web-|logo-(lite|standard|premium)$|web$|logo$)/.test(id) ? ' 스타일' : '') + ' 문의]'+String.fromCharCode(10);
    if (draft.length + prefix.length > message.maxLength) return;
    type.value = kind;
    message.value = prefix + draft;
    message.dataset.prefix = prefix;
    message.dataset.kind = kind;
    eventFor('inquiry_select', id);
  };
  type.addEventListener('change', () => {
    if (type.value !== message.dataset.kind && message.dataset.prefix && message.value.startsWith(message.dataset.prefix)) {
      message.value = message.value.slice(message.dataset.prefix.length);
      delete message.dataset.prefix;
      history.replaceState({}, '', './#contact');
    }
  });
  document.addEventListener('click', event => {
    const a = event.target.closest('a[href^="./?order="]');
    if (!a || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    history.pushState({}, '', a.href);
    apply();
    document.querySelector('#contact').scrollIntoView();
  });
  window.addEventListener('popstate', () => {
    if (current()) apply();
    else if (message.dataset.prefix && message.value.startsWith(message.dataset.prefix)) {
      message.value = message.value.slice(message.dataset.prefix.length);
      delete message.dataset.prefix;
      type.value = '';
    }
  });
  apply();
})();
