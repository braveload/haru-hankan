const $=s=>document.querySelector(s),app=$('#app'),dlg=$('dialog'),form=$('form')
const mods={
 erp:['ERP','경영 대시보드','사과와 포장재를 입고하고 판매 후 재고와 손익을 확인하세요.','M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z'],
 mes:['MES','생산 관리','작업지시를 등록하고 착즙부터 포장까지 실적을 기록하세요.','M3 21V9l7 4V9l7 4V3h4v18zM7 17h1m4 0h1m4 0h1'],
 group:['그룹웨어','전자결재와 협업','기안자와 결재자 역할을 바꿔 가며 구매 요청을 처리하세요.','M9 13a5 5 0 1 0 0-10 5 5 0 1 0 0 10M1 21q8-13 16 0M16 4q8 4 0 8m1 3 5 6'],
 edms:['EDMS','전자문서 관리','표준서를 등록하고 개정 전후의 내용과 승인 이력을 비교하세요.','M5 2h9l5 5v15H5zM14 2v6h5M9 12h6m-6 5h6'],
 lims:['LIMS','품질 시험실','사과즙 시료의 당도를 기록하고 규격 판정과 성적서를 확인하세요.','M8 3h8M10 3v7L3 21h18l-7-11V3M7 15h10'],
 orders:['주문 관리','온라인 주문 센터','상품과 수령처를 선택해 주문하고 판매자 화면에서 출고해 보세요.','M2 3h3l3 13h11l3-10H6M9 20h1m8 0h1']}
const key=location.pathname.split('/')[2]||'erp',meta=mods[key],storeKey='yeoul1-'+key
document.title=meta[0]+' 데모 · 여울과수원'
$('header span').innerHTML=`<a href="/systems/">← 업무 시스템 전체 보기</a>　<a style="color:#00674e;font-weight:700" href="/systems/inquiry/?system=${key}">제작 문의 ↗</a>`
$('aside>a').href='/log/yeoul-'+key+'/'
$('nav').innerHTML=Object.entries(mods).map(([k,m])=>`<a class="${k===key?'active':''}" href="/yeoul/${k}/"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.8"><path d="${m[3]}"/></svg>${m[0]}</a>`).join('')
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;'),n=x=>Number(x).toLocaleString('ko-KR'),won=x=>n(x)+'원',sum=(a,f)=>a.reduce((t,x)=>t+f(x),0),count=s=>rows.filter(r=>r.s===s).length
const seeds={
 erp:[['사과즙 30포',80,14500,24000],['사과칩 10봉',65,9000,16000],['사과 5kg',96,18000,29000],['사과잼 6병',52,13500,21000]].map(([name,qty,cost,price],i)=>({name,qty,cost,price,sold:[32,21,44,18][i]})),
 mes:['착즙','포장','대기','완료'].map((s,i)=>({name:'사과즙 120mL',qty:[600,300,900,480][i],s,line:i%2+1,good:i===3?475:0})),
 group:[{name:'선물용 상자 500매 구매',amt:375000,s:'결재 대기',note:'추가 주문 대응용 상자 발주 요청'},{name:'라벨 프린터 교체',amt:218000,s:'승인',note:'포장실 공용 장비 교체'}],
 edms:[{name:'출고 전 라벨 확인 절차',versions:['품목과 수량을 대조한다.','품목과 수량을 대조한다. 제조번호를 출고 대장에 기록한다.'],draft:''},{name:'포장 설비 인수인계서',versions:['작업 수량과 잔여 포장재를 기록한다.'],draft:'작업 수량과 잔여 포장재, 설비 정지 시각을 기록한다.'}],
 lims:[{name:'YJ-102',s:'접수',v:null},{name:'YJ-101',s:'보류',v:11.5},{name:'YJ-100',s:'승인',v:13}],
 orders:[{name:'사과 5kg',qty:2,amt:58000,s:'결제 완료',to:'거래처 A',pay:'카드'},{name:'사과즙 30포',qty:1,amt:27000,s:'포장 중',to:'거래처 B',pay:'계좌이체'}]}
const initial=()=>({rows:structuredClone(seeds[key]).map((r,i)=>({...r,id:101+i})),events:[],role:false})
let db;try{db=JSON.parse(localStorage.getItem(storeKey))}catch{}
if(!db||!Array.isArray(db.rows)||!Array.isArray(db.events)){db=initial()}
let rows=db.rows,timer
const btn=(action,label,id='',cls='')=>`<button class="${cls}" data-act="${action}" data-id="${id}">${label}</button>`
const badge=(s,w=false)=>`<span class="badge ${w?'warn':''}">${esc(s)}</span>`
const stats=a=>'<div class="grid">'+a.map(([s,v])=>`<div class="card"><small>${s}</small><b>${v}</b></div>`).join('')+'</div>'
const table=(title,cols,data)=>`<article><h2>${title}</h2><div class="scroll"><table><thead><tr>${cols.map(c=>'<th>'+c+'</th>').join('')}</tr></thead><tbody>${data.map(r=>'<tr>'+r.map((v,i)=>`<td data-col="${cols[i]}">${v}</td>`).join('')+'</tr>').join('')}</tbody></table></div></article>`
const input=(label,k,extra='')=>`<label>${label}<input name="${k}" required maxlength="50" pattern=".*\\S.*" ${extra}></label>`
const num=(l,k='qty',max=10000,min=1)=>input(l,k,`type="number" min="${min}" max="${max}" step="1" value="${min}"`)
const area=(l,s='')=>`<label>${l}<textarea name="note" maxlength="1600" required>${esc(s)}</textarea></label>`
const select=(l,k,opts)=>`<label>${l}<select name="${k}">${opts.map(o=>'<option>'+o+'</option>').join('')}</select></label>`
const info=(l,v)=>`<div class="step"><span>${l}</span><b>${v}</b></div>`
function modal(title,html,ok,fn){
 form.oninput=null
 form.innerHTML='<h2>'+title+'</h2>'+html+'<div class="actions"><button type="button" id="cancel">'+(ok?'취소':'닫기')+'</button>'+(ok?'<button class="primary">'+ok+'</button>':'')+'</div>'
 $('#cancel').onclick=()=>dlg.close()
 form.onsubmit=e=>{e.preventDefault();const data=Object.fromEntries(new FormData(form));if(data.note!==undefined&&!data.note.trim()){form.querySelector('textarea[name=note]:not([readonly])')?.focus();return}if(fn&&fn(data)===false)return;dlg.close()}
 dlg.showModal()
}
function save(msg){
 if(msg)db.events.unshift(new Date().toLocaleTimeString('ko-KR',{hour:'2-digit',minute:'2-digit'})+'　'+msg)
 try{localStorage.setItem(storeKey,JSON.stringify(db))}catch{alert('브라우저 저장 공간을 사용할 수 없어 이번 화면에만 유지됩니다.')}
 render()
}
function add(x){const id=rows.length+101;rows.unshift({...x,id,created:now()});save('#'+id+' '+x.name+' 등록')}
const products=['사과 5kg','사과즙 30포','사과칩 10봉'],prices=[29000,24000,16000],pass=x=>x>=12&&x<=15,steps=['대기','착즙','포장','완료']
function render(){
 const start={erp:['거래 등록','trade'],mes:['작업지시','job'],group:['구매 기안','request'],edms:['문서 등록','doc'],lims:['시료 접수','sample'],orders:['새 주문','order']}[key]
 let h=`<div class="line heading"><div><h1>${meta[1]}</h1><p>${meta[2]}</p></div>${btn(start[1],'＋ '+start[0],'','primary')}</div>`
 h+='<div class="paperbar">'+btn('forms','양식 선택 · 일괄 출력')+btn('xlsx','엑셀 다운로드')+'</div>'
 if(key==='erp'){
 const revenue=sum(rows,r=>r.sold*r.price),cost=sum(rows,r=>r.sold*r.cost)
 h+=stats([['누적 매출',won(revenue)],['매출원가',won(cost)],['매출총이익',won(revenue-cost)],['재고 자산',won(sum(rows,r=>r.qty*r.cost))]])
 const values=rows.map(r=>r.price*r.sold)
 h+='<div class="two"><article><div class="line"><h2>품목별 매출</h2><small>단위 만 원</small></div><div class="chart">'+values.map((v,i)=>`<div class="bar" style="height:${v/Math.max(...values)*82}%"><span>${n(v/10000)}</span><small>${rows[i].name.split(' ')[0]}</small></div>`).join('')+'</div></article><article><h2>재고 현황</h2>'+rows.map(r=>info(r.name,n(r.qty)+'개 '+badge(r.qty<30?'보충':'정상',r.qty<30))).join('')+'</article></div>'
 h+='<div class="line ledger">'+btn('paper','재고·매출 현황표 출력')+'</div>'+table('상품 수불부',['상품','단가','판매량','재고','거래'],rows.map(r=>[r.name,won(r.price),n(r.sold),n(r.qty),btn('trade','입고 / 판매',r.id)]))
 }else if(key==='mes'){
 h+=stats(steps.map(s=>[s,count(s)+'건']))
 h+='<div class="two">'+rows.map(r=>`<article><div class="line"><b>WO-${r.id}　·　${r.line}호기</b>${badge(r.s)}</div><h2>${esc(r.name)}</h2><small>목표 ${n(r.qty)}포</small><div class="steps">${steps.map((v,i)=>`<span class="${v===r.s?'now':i<steps.indexOf(r.s)?'done':''}">${v}</span>`).join('')}</div>${r.s==='완료'?info('양품 / 불량',r.good+'포 / '+(r.qty-r.good)+'포'):btn('advance',r.s==='대기'?'착즙 시작':r.s==='착즙'?'포장 시작':'실적 입력',r.id,'primary')} ${btn('paper','작업지시서 출력',r.id)}</article>`).join('')+'</div>'
 }else if(key==='group'){
 h+='<div class="line callout"><b>현재 역할 · '+(db.role?'결재자':'기안자')+'</b>'+btn('switch',db.role?'기안자로 전환':'결재자로 전환')+'</div>'
 h+=stats([['결재 대기',count('결재 대기')+'건'],['승인',count('승인')+'건'],['반려',count('반려')+'건'],['승인 합계',won(sum(rows,r=>r.s==='승인'?r.amt:0))]])
 h+=table('구매 요청함',['문서','금액','상태','업무'],rows.map(r=>[esc(r.name),won(r.amt),badge(r.s,r.s==='반려'),btn('review',db.role&&r.s==='결재 대기'?'결재하기':'상세 보기',r.id)+' '+btn('paper','품의서 출력',r.id)]))
 h+='<article><div class="line"><h2>팀 게시판</h2>'+btn('post','공지 작성')+'</div>'+(db.board||['금요일 오후 포장실 재고 실사 예정']).map(x=>'<div class="entry"><p>'+esc(x)+'</p></div>').join('')+'</article>'
 }else if(key==='edms'){
 h+=stats([['문서',rows.length+'건'],['시행 중',rows.filter(r=>r.versions.length).length+'건'],['승인 대기',rows.filter(r=>r.draft).length+'건'],['이전 버전',sum(rows,r=>Math.max(0,r.versions.length-1))+'건']])
 h+=table('표준 문서함',['번호','문서명','시행본','상태','관리'],rows.map(r=>['SOP-'+r.id,esc(r.name),r.versions.length?'v'+r.versions.length:'없음',badge(docState(r),!!(r.draft||r.rejected)),btn('history','이력',r.id)+' '+btn('revise',r.draft?'검토':'개정',r.id)+' '+btn('paper','표준서 출력',r.id)]))
 }else if(key==='lims'){
 h+=stats([['접수',count('접수')+'건'],['검토 대기',count('검토 대기')+'건'],['기준 이탈',rows.filter(r=>r.v!=null&&!pass(r.v)).length+'건'],['승인',count('승인')+'건']])
 h+='<div class="callout">가상 사내 규격　<strong>12.0 ~ 15.0 °Bx</strong>　범위를 벗어나면 성적서 발행을 보류합니다.</div>'
 h+=table('사과즙 당도 검사',['시료 번호','측정값','판정','상태','처리'],rows.map(r=>[esc(r.name),r.v==null?'—':r.v+' °Bx',r.v==null?'—':badge(pass(r.v)?'적합':'이탈',!pass(r.v)),r.s,btn('test',r.v==null?'결과 입력':r.s==='승인'?'성적서 출력':pass(r.v)?'검토·승인':'재시험',r.id)+(r.s==='승인'?'':' '+btn('paper','기록지 출력',r.id))]))
 }else{
 h+=stats([['주문 합계',won(sum(rows,r=>r.s==='취소'?0:r.amt))],...['결제 완료','포장 중','출고 완료'].map(s=>[s,count(s)+'건'])])
 h+=table('판매자 주문함',['주문 번호','수령처','품목','결제액','진행','처리'],rows.map(r=>['Y-'+r.id,r.to,r.name+' × '+r.qty,won(r.amt),badge(r.s), (r.s==='취소'?btn('cancelDoc','취소확인서',r.id):btn('ship',r.s==='결제 완료'?'포장 시작':r.s==='포장 중'?'출고 처리':'운송장 출력',r.id)+(r.s==='출고 완료'?'':' '+btn('void','주문 취소',r.id)))+' '+btn('paper','주문서 출력',r.id)]))
 }
 app.innerHTML=h+'<article><h2>최근 처리 내역</h2>'+(db.events.slice(0,8).map(x=>'<div class="entry">'+esc(x)+'</div>').join('')||'<p>위에서 업무를 처리하면 여기에 기록됩니다.</p>')+'</article>'
}
$('#reset').onclick=()=>modal('체험 기록 초기화','<p>이 브라우저의 '+meta[0]+' 데모만 처음 상태로 돌아갑니다.</p>','초기화',()=>{db=initial();rows=db.rows;save()})
app.onclick=e=>{
 const b=e.target.closest('button');if(!b)return
 const r=rows.find(x=>x.id===+b.dataset.id),act=b.dataset.act
 if(act==='forms')return choose()
 if(act==='xlsx')return excel()
 if(act==='paper')return printForm(r)
 if(act==='trade'){
 modal('거래 등록',select('품목','name',rows.map(x=>x.name))+select('구분','kind',['판매','입고'])+num('수량')+'<p id="calc"></p>','거래 반영',d=>{const a=rows.find(x=>x.name===d.name),qty=+d.qty;if(d.kind==='판매'){if(qty>a.qty)return false;a.qty-=qty;a.sold+=qty}else a.qty+=qty;(db.moves??=[]).push({id:a.id,time:now(),kind:d.kind,qty,balance:a.qty});save(a.name+' '+d.kind+' '+qty+'개')})
 if(r)form.elements.name.value=r.name
 const calc=()=>{const d=Object.fromEntries(new FormData(form)),a=rows.find(x=>x.name===d.name);$('#calc').textContent='현재 재고 '+a.qty+'개 · '+(d.kind==='판매'&&+d.qty>a.qty?'판매할 재고가 부족합니다.':won((d.kind==='판매'?a.price:a.cost)*d.qty))}
 form.oninput=calc;calc()
 }
 if(act==='job')modal('생산 작업지시',select('제품','name',['사과즙 120mL','사과즙 80mL'])+select('설비','line',['1','2'])+num('생산 목표 (포)'),'지시 등록',d=>add({...d,qty:+d.qty,s:'대기',good:0}))
 if(act==='advance'){
 if(r.s==='포장')modal('생산 실적 · 목표 '+r.qty+'포',num('양품 수량 (나머지는 불량)','good',r.qty,0),'작업 완료',d=>{r.good=+d.good;r.s='완료';save('WO-'+r.id+' 완료 · 양품 '+r.good+'포')})
 else{r.s=steps[steps.indexOf(r.s)+1];save('WO-'+r.id+' '+r.s+' 시작')}
 }
 if(act==='switch'){db.role=!db.role;save()}
 if(act==='request')modal('구매 요청서',input('품의 제목','name')+num('구매 금액 (원)','amt',100000000)+area('구매 사유'),'상신',d=>add({...d,amt:+d.amt,s:'결재 대기'}))
 if(act==='post')modal('팀 공지',area('내용'),'등록',d=>{db.board=[d.note,...db.board||['금요일 오후 포장실 재고 실사 예정']];save('팀 공지 등록')})
 if(act==='review'){
 const can=db.role&&r.s==='결재 대기'
 modal(esc(r.name),info(r.s,won(r.amt))+'<div class="entry"><p>'+esc(r.note)+'</p></div>'+(can?select('결재 결과','result',['승인','반려']):''),can?'결재 확정':'',d=>{r.s=d.result;r.decision=now();save(r.name+' '+r.s)})
 }
 if(act==='doc')modal('문서 등록',input('문서명','name')+area('초안'),'검토 요청',d=>add({name:d.name,versions:[],draft:d.note}))
 if(act==='history')modal(esc(r.name),r.versions.map((v,i)=>'<div class="entry"><b>v'+(i+1)+'</b><p>'+esc(v)+'</p></div>').reverse().join('')||'시행본이 없습니다.')
 if(act==='revise'){
 if(r.draft)modal('문서 검토',area('현재 시행본',r.versions.at(-1)||'없음').replace('textarea name','textarea readonly name')+area('검토안',r.draft).replace('textarea name','textarea readonly name')+select('처리','result',['승인','반려']),'확정',d=>{if(d.result==='승인')r.versions.push(r.draft);else r.rejected=r.draft;r.decision=now();r.draft='';save(r.name+' '+d.result)})
 else modal('개정안 작성',area('변경 내용',r.rejected||r.versions.at(-1)),'검토 요청',d=>{r.draft=d.note;r.decision='';r.rejected='';save(r.name+' 개정 요청')})
 }
 if(act==='sample')modal('시료 접수',input('제조번호','name'),'접수',d=>{if(rows.some(x=>x.name===d.name.trim())){alert('이미 등록한 제조번호입니다.');return false}add({name:d.name.trim(),v:null,s:'접수'})})
 if(act==='test'){
 if(r.s==='승인')return printForm(r)
 else if(r.v!=null&&pass(r.v))modal('결과 검토',info(esc(r.name),r.v+' °Bx · 적합'),'승인',()=>{r.s='승인';r.decision=now();save(r.name+' 승인')})
 else modal('당도 측정',input('측정값 (°Bx)','value','type="number" min="0" max="100" step="0.1"'),'결과 기록',d=>{r.tests=tests(r).concat({value:+d.value,time:now()});r.v=+d.value;r.s=pass(r.v)?'검토 대기':'보류';save(r.name+' '+r.v+' °Bx · '+r.s)})
 }
 if(act==='order'){
 modal('고객 주문 · 모의 결제',select('상품','name',products)+num('수량','qty',100)+select('배송지','to',['거래처 A','거래처 B','직영점'])+select('모의 결제','pay',['카드','계좌이체'])+'<p id="calc"></p>','결제 체험',d=>add({...d,qty:+d.qty,amt:total(),s:'결제 완료'}))
 function total(){const price=prices[form.elements.name.selectedIndex],sub=price*form.elements.qty.value,fee=sub>=50000?0:3000;$('#calc').textContent='단가 '+won(price)+' · 배송비 '+won(fee)+' · 합계 '+won(sub+fee);return sub+fee}
 form.oninput=total;total()
 }
 if(act==='void'&&['결제 완료','포장 중'].includes(r.s))return modal('주문 취소 · Y-'+r.id,input('취소 사유','reason')+'<p>데모 주문을 취소합니다. 실제 결제에는 영향이 없습니다.</p>','취소 확정',d=>{r.reason=d.reason;r.cancelled=now();r.s='취소';save('Y-'+r.id+' 주문 취소')})
 if(act==='cancelDoc')return show([extra('주문취소확인서',r,{})])
 if(act==='ship'){
 if(r.s==='출고 완료')return printForm(r,true)
 else{r.s=r.s==='포장 중'?'출고 완료':'포장 중';save('Y-'+r.id+' '+r.s)}
 }
}
function docState(r){return r.draft?'승인 대기':r.rejected?(r.versions.length?'시행 중 · 개정 반려':'반려'):'시행 중'}
function now(){return new Date().toLocaleString('ko-KR',{timeZone:'Asia/Seoul',hour12:false})}
function tests(r){return r.tests||(r.v==null?[]:[{value:r.v,time:'기존 기록'}])}
function historyTable(r){return '<h3>측정 이력</h3>'+grid(['구분','측정 시각 (KST)','당도 (°Bx)','판정'],tests(r).map((t,i)=>[i?'재시험 '+i:'최초',t.time,t.value,pass(t.value)?'적합':'이탈']))}

 const grid=(cols,items)=>'<table><thead><tr>'+cols.map(c=>'<th>'+esc(c)+'</th>').join('')+'</tr></thead><tbody>'+items.map(row=>'<tr>'+row.map(x=>'<td>'+esc(x)+'</td>').join('')+'</tr>').join('')+'</tbody></table>'
 const fields=items=>'<dl>'+items.map(([k,v])=>'<div><dt>'+esc(k)+'</dt><dd>'+esc(v)+'</dd></div>').join('')+'</dl>'
 const block=(title,value)=>'<h3>'+esc(title)+'</h3><div class="memo">'+esc(value)+'</div>'
function base(r,shipping=false){
 let title,code,body,roles
 if(key==='erp'){
  const rev=sum(rows,x=>x.sold*x.price),cost=sum(rows,x=>x.sold*x.cost)
  title='재고·매출 현황표';code='ERP / 누적 집계';roles=['작성','검토','확인']
  body=fields([['누적 매출',won(rev)],['매출원가',won(cost)],['매출총이익',won(rev-cost)],['재고 자산',won(sum(rows,x=>x.cost*x.qty))]])+
   '<h3>상품별 수불 현황 · 단위 원</h3>'+grid(['상품','판매 단가','판매량','매출액','현재고','재고 금액'],rows.map(x=>[x.name,n(x.price),n(x.sold),n(x.price*x.sold),n(x.qty),n(x.qty*x.cost)]))+
   block('재고 보충 대상 · 30개 미만',rows.filter(x=>x.qty<30).map(x=>x.name+' ('+n(x.qty)+'개)').join(', ')||'해당 없음')
 }else if(key==='mes'){
  const done=r.s==='완료'
  title='생산 작업지시서';code='WO-'+r.id;roles=['작업자','현장 책임자','검수']
  body=fields([['제품명',r.name],['설비',r.line+'호기'],['목표 수량',n(r.qty)+'포'],['진행 상태',r.s]])+
   '<h3>공정 확인</h3>'+grid(['공정','상태','시작 시각','종료 시각','담당자'],steps.slice(1,3).map((x,i)=>[x,steps.indexOf(r.s)>i+1?'완료':r.s===x?'진행 중':'대기','','','']))+
   '<h3>생산 실적</h3>'+grid(['양품','불량','양품률'],[done?[n(r.good)+'포',n(r.qty-r.good)+'포',(100*r.good/r.qty).toFixed(1)+'%']:['미집계','미집계','미집계']])+block('작업 특이사항','')
 }else if(key==='group'){
  title='구매 품의서';code='PR-'+r.id;roles=['기안','검토','결재']
  body=fields([['품의 제목',r.name],['구매 요청액',won(r.amt)],['결재 상태',r.s]])+block('구매 사유',r.note)+block('결재 의견','')
 }else if(key==='edms'){
  const v=r.versions.length
  title='표준작업절차서';code='SOP-'+r.id;roles=['작성','검토','승인']
  body=fields([['문서명',r.name],['시행 버전',v?'v'+v:'없음'],['개정 상태',docState(r)]])+
   (v?block('현행 절차 · v'+v,r.versions.at(-1)):'')+
   (r.draft?block('검토안 · 시행 전',r.draft):r.rejected?block('반려안 · 적용 불가',r.rejected):'')+
   (v>1?block('직전 절차 · v'+(v-1)+' (참고용)',r.versions.at(-2)):'')
 }else if(key==='lims'){
  const approved=r.s==='승인'&&r.v!=null&&pass(r.v)
  title=approved?'당도 시험 성적서':'품질 시험 기록지';code='QC-'+r.id;roles=['시험자','검토','승인']
  body=fields([['시료 번호',r.name],['품목','사과즙'],['시험 상태',r.s]])+
  '<h3>시험 결과</h3>'+grid(['항목','사내 규격','측정값','판정'],[['당도','12.0 ~ 15.0 °Bx',r.v==null?'미측정':r.v+' °Bx',r.v==null?'미판정':pass(r.v)?'적합':'이탈']])+(tests(r).length>1?historyTable(r):'')+block('검토 결과',approved?'사내 규격 적합 · 승인 완료':'성적서 발행 전 기록입니다. 승인 후 성적서를 출력할 수 있습니다.')
 }else{
  title=shipping?'모의 운송장':'주문 확인서';code='Y-'+r.id;roles=['포장','출고 확인']
  const price=prices[products.indexOf(r.name)]
  body=fields([['수령처',r.to],['출고 상태',r.s],['발송처','여울과수원']])+
   (shipping?block('배송 번호 · 실제 배송 불가','Y-TEST-'+r.id)+grid(['품목','수량'],[[r.name,n(r.qty)+'개']])+block('인수 확인',''):
   '<h3>주문 명세</h3>'+grid(['품목','수량','단가','상품 금액'],[[r.name,n(r.qty),won(price),won(price*r.qty)]])+fields([['배송비',won(r.amt-price*r.qty)],['모의 결제 수단',r.pay],['총 결제액',won(r.amt)]]))
 }
 const status=key==='edms'?r.draft?'승인 대기':r.rejected?'반려':r.versions.length?'승인':'대기':key==='group'||key==='lims'?r.s:''
 return {title,code,body,roles,status,decision:r?.decision,created:r?.created}
}
const types={
 erp:['재고·매출 현황표','견적서','거래명세서','발주서','재고수불부'],
 mes:['생산 작업지시서','생산실적보고서','불량보고서','설비점검표'],
 group:['구매 품의서','휴가신청서','지출결의서','출장신청서'],
 edms:['표준작업절차서','문서개정신청서','문서배포대장'],
 lims:['시험 기록지 / 성적서','시험의뢰서','재시험보고서'],
 orders:['주문 확인서','납품서','주문취소확인서','배송목록','모의 운송장']
}[key]
const presets={
 견적서:['수신처','유효기간'],거래명세서:['거래처','거래일'],발주서:['공급처','납기일'],
 불량보고서:['불량 원인','시정 조치'],설비점검표:['점검자','점검일'],
 휴가신청서:['신청인','시작일','종료일','휴가 사유'],지출결의서:['사용처','지출일'],
 출장신청서:['신청인','출장지','시작일','종료일','출장 목적'],
 문서개정신청서:['개정 사유','개정 요청 내용'],문서배포대장:['배포 부서','수령인','배포일'],
 시험의뢰서:['의뢰 부서','희망일'],재시험보고서:['재시험 사유'],납품서:['납품일'],주문취소확인서:[]
}
function allowed(title,r){
 switch(title){
 case '생산실적보고서':return r.s==='완료'
 case '불량보고서':return r.s==='완료'&&r.qty>r.good
 case '문서배포대장':return r.versions.length>0
 case '재시험보고서':return tests(r).length>1
 case '납품서':case '배송목록':case '모의 운송장':return r.s==='출고 완료'
 case '주문취소확인서':return r.s==='취소'
 default:return true
 }
}
function choose(){
 modal('출력 양식',select('문서 종류','kind',types)+'<div id="pick"></div>','선택 문서 미리보기',d=>{
  const ids=new Set(new FormData(form).getAll('pick')),items=rows.filter(r=>ids.has(String(r.id)))
  if(!items.length&&!standalone(d.kind)){ $('#pickMsg').textContent='출력할 항목을 선택하세요.';return false }
  if(d.시작일>d.종료일){$('#pickMsg').textContent='종료일을 확인하세요.';return false}
  const docs=standalone(d.kind)?[extra(d.kind,null,d)]:d.kind==='배송목록'||key==='erp'?[extra(d.kind,items,d)]:items.map(r=>d.kind===types[0]?base(r):d.kind==='모의 운송장'?base(r,true):extra(d.kind,r,d))
  dlg.close();show(docs);return false
 })
 const kind=form.elements.kind
 kind.onchange=()=>{
  const title=kind.value,list=rows.filter(r=>allowed(title,r)),single=standalone(title)
  const amount=['발주서','견적서','거래명세서'].includes(title)
  $('#pick').innerHTML=(single?'':list.length?'<label class="check"><input type="checkbox" id="every" checked>전체 선택 · '+list.length+'건</label><div class="picks">'+list.map(r=>'<div><label class="check"><input type="checkbox" name="pick" checked value="'+r.id+'">'+esc('#'+r.id+' '+r.name+' · '+(key==='edms'?docState(r):r.s||'재고 '+r.qty))+'</label>'+(amount?num('수량','q'+r.id,100000):'')+'</div>').join('')+'</div>':'<p>해당 기록이 없습니다. '+(key==='lims'?'기준 이탈 시료를 재시험하세요.':key==='orders'?(title==='주문취소확인서'?'출고 전 주문을 취소하세요.':'먼저 출고를 완료하세요.'):'처리 상태를 확인하세요.')+'</p>')+
  (presets[title]||[]).map(f=>input(f,f,/일$|기간$/.test(f)?'type="date"':'')).join('')+'<p role="alert" id="pickMsg"></p>'
  form.querySelector('.primary').disabled=!single&&!list.length
  const every=$('#every'),boxes=[...form.querySelectorAll('[name=pick]')]
  function refresh(){
   for(const b of boxes){const q=form.elements['q'+b.value];if(q)q.disabled=!b.checked}
   every.checked=boxes.every(b=>b.checked);every.indeterminate=!every.checked&&boxes.some(b=>b.checked)
  }
  if(every)every.onchange=()=>{boxes.forEach(b=>b.checked=every.checked);refresh()}
  boxes.forEach(b=>b.onchange=refresh)
 }
 kind.onchange()
}
function standalone(t){return ['휴가신청서','출장신청서'].includes(t)}
function extra(title,r,d){
 let code='',body=fields((presets[title]||[]).map(f=>[f,d[f]])),roles=['작성','검토','확인']
 if(key==='erp'){
  if(title===types[0])return base()
  if(title==='재고수불부'){
   const moves=(db.moves||[]).filter(m=>r.some(x=>x.id===m.id))
   body+=grid(['품목','누적 판매','현재고'],r.map(x=>[x.name,x.sold,x.qty]))+'<h3>수불 내역 · 업데이트 이후 등록분</h3>'+(moves.length?grid(['시각','품목','구분','수량','잔량'],moves.map(m=>[m.time,r.find(x=>x.id===m.id).name,m.kind,m.qty,m.balance])):'등록 내역 없음')
  }else{
   const price=x=>title==='발주서'?x.cost:x.price
   body+=grid(['품목','수량','단가','금액'],r.map(x=>[x.name,d['q'+x.id],won(price(x)),won(price(x)*d['q'+x.id])]))+fields([['합계',won(sum(r,x=>price(x)*d['q'+x.id]))]])
  }
 }else if(key==='mes'){
  code='WO-'+r.id
  body+=fields([['제품',r.name],['설비',r.line+'호기'],['목표',n(r.qty)+'포']])
  body+=title==='설비점검표'?grid(['점검 항목','정상','이상','비고'],['외관','청결','작동 상태','안전장치'].map(x=>[x,'□','□',''])):grid(['양품','불량','불량률'],[[n(r.good),n(r.qty-r.good),((r.qty-r.good)*100/r.qty).toFixed(1)+'%']])
 }else if(key==='group'){
  roles=['신청','검토','결재']
  if(r){code='PR-'+r.id;body+=fields([['연결 품의',r.name],['품의 상태',r.s],['신청 금액',won(r.amt)]])+block('지출 목적',r.note)}
  body+=block('결재 의견','')
 }else if(key==='edms'){
  code='SOP-'+r.id
  body+=fields([['문서명',r.name],['시행본',r.versions.length?'v'+r.versions.length:'없음']])
  body+=title==='문서배포대장'?grid(['배포 부수','수령 서명','회수일'],[['1','','']]):block('현행 내용',r.versions.at(-1)||'없음')+block(r.rejected?'반려안':'개정안',r.draft||r.rejected||d['개정 요청 내용'])
 }else if(key==='lims'){
  code='QC-'+r.id
  body+=fields([['시료',r.name],['시험 항목','사과즙 당도'],['규격','12.0 ~ 15.0 °Bx'],['상태',r.s]])
  if(title==='재시험보고서')body+=historyTable(r)
 }else if(title==='배송목록'){
  body+=grid(['주문','배송 번호','수령처','상품','수량'],r.map(x=>['Y-'+x.id,'Y-TEST-'+x.id,x.to,x.name,x.qty]))
 }else{
  code='Y-'+r.id
  body+=fields([['수령처',r.to],['품목',r.name],['수량',r.qty],['주문액 (배송비 포함)',won(r.amt)],['상태',r.s]])
  body+=title==='납품서'?block('수령 확인',''):block('취소 사유',r.reason+' · '+r.cancelled+' · 실제 환불은 진행되지 않습니다.')
 }
 return {title,body,roles,code,writer:d.신청인||d.점검자}
}
const dateKey=()=>new Date(Date.now()+32400000).toISOString().slice(0,10)
const identity={erp:['경영지원팀','김여울','강하늘','박가람'],mes:['생산팀','한결','윤서진','오지훈'],group:['운영팀','이소담','박가람','김여울'],edms:['문서관리팀','윤서진','김여울','이소담'],lims:['품질팀','오지훈','윤서진','김여울'],orders:['출고팀','강하늘','이소담','박가람']}[key]
function sheet(doc,id){
 const {title,body,code,roles,status,decision,created}=doc
 const signed=['승인','반려'].includes(status)
 const sign=roles.map((role,i)=>i===0?doc.writer||identity[1]:signed?identity[i+1]:'')
 const company=$('.brand svg').outerHTML
 return '<section class="sheet"><div class="mast"><strong>'+company+' 여울과수원 · '+identity[0]+'</strong><b>DEMO · 시연용</b></div><h2>'+esc(title)+'</h2><div class="mast"><b>'+esc(id)+'　'+esc(code)+'</b><span>출력일시 '+esc(now())+' KST</span></div>'+
 (created?'<small>등록 '+esc(created)+'</small>':'')+body+
 '<div class="sign">'+(signed?'<div class="seal">'+esc(decision||'')+' <b>'+esc(status)+'</b></div>':'')+grid(roles,[sign])+
 '<div class="mast"><b>TIGER LAB 82</b><span>여울과수원 본점 · 인명과 사업장은 가상이며 실제 효력이 없습니다.</span></div></div></section>'
}
function printForm(r,shipping=false){show([base(r,shipping)])}
function show(docs){
 const preview=document.createElement('dialog'),old=document.title
 const file=docs[0].title+'_'+dateKey()+(docs.length>1?'_'+docs.length+'건':'')
 const serial=crypto.randomUUID().slice(0,8).toUpperCase()
 preview.className='proof'
 preview.setAttribute('aria-label',file+' 미리보기')
 preview.innerHTML='<div class="printTools"><button>닫기</button><b>'+docs.length+'건</b><button class="primary">인쇄 / PDF 저장</button></div>'+docs.map((doc,i)=>sheet(doc,key.toUpperCase()+'-'+serial+'-'+String(i+1).padStart(2,'0'))).join('')
 document.body.append(preview)
 preview.onclose=()=>{preview.remove();document.title=old}
 preview.querySelector('button').onclick=()=>preview.close()
 preview.querySelector('.primary').onclick=()=>{document.title=file;window.print()}
 preview.showModal()
}
function snapshot(){
 switch(key){
 case 'erp':return [['상품','판매 단가','판매량','현재고','매출액','재고 금액'],...rows.map(x=>[x.name,x.price,x.sold,x.qty,x.sold*x.price,x.qty*x.cost])]
 case 'mes':return [['작업','제품','설비','목표','상태','양품','불량'],...rows.map(x=>['WO-'+x.id,x.name,x.line+'호기',x.qty,x.s,x.s==='완료'?x.good:'',x.s==='완료'?x.qty-x.good:''])]
 case 'group':return [['문서번호','제목','금액','상태','구매 사유'],...rows.map(x=>['PR-'+x.id,x.name,x.amt,x.s,x.note])]
 case 'edms':return [['문서번호','문서명','시행본','상태'],...rows.map(x=>['SOP-'+x.id,x.name,x.versions.length?'v'+x.versions.length:'없음',docState(x)])]
 case 'lims':return [['시료','측정값 (°Bx)','판정','상태','측정 이력 (°Bx)'],...rows.map(x=>[x.name,x.v??'',x.v==null?'미판정':pass(x.v)?'적합':'이탈',x.s,tests(x).map(t=>t.value).join(' → ')])]
 default:return [['주문번호','상품','수량','수령처','주문액','상태'],...rows.map(x=>['Y-'+x.id,x.name,x.qty,x.to,x.amt,x.s])]
 }
}
addEventListener('beforeprint',()=>{
 if($('.proof[open]')||$('#direct'))return
 const direct=document.createElement('div'),[cols,...items]=snapshot()
 direct.id='direct'
 direct.innerHTML=sheet({title:meta[1]+' 현황',code:'전체 '+items.length+'건',roles:['작성','확인'],body:grid(cols,items)},key.toUpperCase()+'-'+dateKey())
 document.body.append(direct)
})
addEventListener('afterprint',()=>$('#direct')?.remove())
// Minimal uncompressed ZIP package for an offline .xlsx file.
function zip(parts){
 const chunks=[],dir=[],enc=new TextEncoder()
 let offset=0
 function header(...fields){
  const out=new Uint8Array(fields.reduce((a,f)=>a+f[0],0)),v=new DataView(out.buffer)
  let pos=0
  for(const [size,num] of fields){v['setUint'+size*8](pos,num,true);pos+=size}
  return out
 }
 for(const [file,data] of Object.entries(parts)){
  const name=enc.encode(file),bytes=enc.encode(data)
  let crc=-1
  for(const x of bytes){crc^=x;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)}
  const common=[[2,20],[2,0],[2,0],[2,0],[2,33],[4,~crc],[4,bytes.length],[4,bytes.length],[2,name.length],[2,0]]
  const local=header([4,0x04034b50],...common)
  chunks.push(local,name,bytes)
  dir.push(header([4,0x02014b50],[2,20],...common,[2,0],[2,0],[2,0],[4,0],[4,offset]),name)
  offset+=local.length+name.length+bytes.length
 }
 return new Blob([...chunks,...dir,header([4,0x06054b50],[4,0],[2,dir.length/2],[2,dir.length/2],[4,dir.reduce((a,x)=>a+x.length,0)],[4,offset],[2,0])],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})
}
function excel(){
 const xml='http://schemas.openxmlformats.org/',ns=xml+'spreadsheetml/2006/main',rel=xml+'officeDocument/2006/relationships'
 const links=(type,target)=>'<Relationships xmlns="'+xml+'package/2006/relationships"><Relationship Id="rId1" Type="'+rel+'/'+type+'" Target="'+target+'"/></Relationships>'
 const data=snapshot().map((row,i)=>'<row r="'+(i+1)+'">'+row.map(x=>typeof x==='number'?'<c><v>'+x+'</v></c>':'<c t="inlineStr"><is><t xml:space="preserve">'+esc(x).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,'')+'</t></is></c>').join('')+'</row>').join('')
 const blob=zip({
 '[Content_Types].xml':'<Types xmlns="'+xml+'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
 '_rels/.rels':links('officeDocument','xl/workbook.xml'),
 'xl/workbook.xml':'<workbook xmlns="'+ns+'" xmlns:r="'+rel+'"><sheets><sheet name="여울과수원 데모" sheetId="1" r:id="rId1"/></sheets></workbook>',
 'xl/_rels/workbook.xml.rels':links('worksheet','worksheets/sheet1.xml'),
 'xl/worksheets/sheet1.xml':'<worksheet xmlns="'+ns+'"><cols><col min="1" max="7" width="25" customWidth="1"/></cols><sheetData>'+data+'</sheetData></worksheet>'})
 const a=document.createElement('a')
 a.href=URL.createObjectURL(blob);a.download='여울과수원_'+meta[0]+'_'+dateKey()+'.xlsx';a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
render()
