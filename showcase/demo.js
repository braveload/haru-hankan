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
let db;try{db=JSON.parse(localStorage.getItem(storeKey))}catch{}db=db||initial()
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
 form.onsubmit=e=>{e.preventDefault();const data=Object.fromEntries(new FormData(form));if(fn&&fn(data)===false)return;dlg.close()}
 dlg.showModal()
}
function save(msg){
 if(msg)db.events.unshift(new Date().toLocaleTimeString('ko-KR',{hour:'2-digit',minute:'2-digit'})+'　'+msg)
 try{localStorage.setItem(storeKey,JSON.stringify(db))}catch{alert('브라우저 저장 공간을 사용할 수 없어 이번 화면에만 유지됩니다.')}
 render()
}
function add(x){const id=rows.length+101;rows.unshift({...x,id});save('#'+id+' '+x.name+' 등록')}
const products=['사과 5kg','사과즙 30포','사과칩 10봉'],prices=[29000,24000,16000],pass=x=>x>=12&&x<=15,steps=['대기','착즙','포장','완료']
function render(){
 const start={erp:['거래 등록','trade'],mes:['작업지시','job'],group:['구매 기안','request'],edms:['문서 등록','doc'],lims:['시료 접수','sample'],orders:['새 주문','order']}[key]
 let h=`<div class="line heading"><div><h1>${meta[1]}</h1><p>${meta[2]}</p></div>${btn(start[1],'＋ '+start[0],'','primary')}</div>`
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
 h+=table('표준 문서함',['번호','문서명','시행본','상태','관리'],rows.map(r=>['SOP-'+r.id,esc(r.name),r.versions.length?'v'+r.versions.length:'없음',badge(r.draft?'승인 대기':'시행 중',!!r.draft),btn('history','이력',r.id)+' '+btn('revise',r.draft?'검토':'개정',r.id)+' '+btn('paper','표준서 출력',r.id)]))
 }else if(key==='lims'){
 h+=stats([['접수',count('접수')+'건'],['검토 대기',count('검토 대기')+'건'],['기준 이탈',rows.filter(r=>r.v!=null&&!pass(r.v)).length+'건'],['승인',count('승인')+'건']])
 h+='<div class="callout">가상 사내 규격　<strong>12.0 ~ 15.0 °Bx</strong>　범위를 벗어나면 성적서 발행을 보류합니다.</div>'
 h+=table('사과즙 당도 검사',['시료 번호','측정값','판정','상태','처리'],rows.map(r=>[esc(r.name),r.v==null?'—':r.v+' °Bx',r.v==null?'—':badge(pass(r.v)?'적합':'이탈',!pass(r.v)),r.s,btn('test',r.v==null?'결과 입력':r.s==='승인'?'성적서 출력':pass(r.v)?'검토·승인':'재시험',r.id)+(r.s==='승인'?'':' '+btn('paper','기록지 출력',r.id))]))
 }else{
 h+=stats([['주문 합계',won(sum(rows,r=>r.amt))],...['결제 완료','포장 중','출고 완료'].map(s=>[s,count(s)+'건'])])
 h+=table('판매자 주문함',['주문 번호','수령처','품목','결제액','진행','처리'],rows.map(r=>['Y-'+r.id,r.to,r.name+' × '+r.qty,won(r.amt),badge(r.s),btn('ship',r.s==='결제 완료'?'포장 시작':r.s==='포장 중'?'출고 처리':'운송장 출력',r.id)+' '+btn('paper','주문서 출력',r.id)]))
 }
 app.innerHTML=h+'<article><h2>최근 처리 내역</h2>'+(db.events.slice(0,8).map(x=>'<div class="entry">'+esc(x)+'</div>').join('')||'<p>위에서 업무를 처리하면 여기에 기록됩니다.</p>')+'</article>'
}
$('#reset').onclick=()=>modal('체험 기록 초기화','<p>이 브라우저의 '+meta[0]+' 데모만 처음 상태로 돌아갑니다.</p>','초기화',()=>{db=initial();rows=db.rows;save()})
app.onclick=e=>{
 const b=e.target.closest('button');if(!b)return
 const r=rows.find(x=>x.id===+b.dataset.id),act=b.dataset.act
 if(act==='paper')return printForm(r)
 if(act==='trade'){
 modal('거래 등록',select('품목','name',rows.map(x=>x.name))+select('구분','kind',['판매','입고'])+num('수량')+'<p id="calc"></p>','거래 반영',d=>{const a=rows.find(x=>x.name===d.name),qty=+d.qty;if(d.kind==='판매'){if(qty>a.qty)return false;a.qty-=qty;a.sold+=qty}else a.qty+=qty;save(a.name+' '+d.kind+' '+qty+'개')})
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
 modal(esc(r.name),info(r.s,won(r.amt))+'<div class="entry"><p>'+esc(r.note)+'</p></div>'+(can?select('결재 결과','result',['승인','반려']):''),can?'결재 확정':'',d=>{r.s=d.result;save(r.name+' '+r.s)})
 }
 if(act==='doc')modal('문서 등록',input('문서명','name')+area('초안'),'검토 요청',d=>add({name:d.name,versions:[],draft:d.note}))
 if(act==='history')modal(esc(r.name),r.versions.map((v,i)=>'<div class="entry"><b>v'+(i+1)+'</b><p>'+esc(v)+'</p></div>').reverse().join('')||'시행본이 없습니다.')
 if(act==='revise'){
 if(r.draft)modal('문서 검토',area('현재 시행본',r.versions.at(-1)||'없음').replace('textarea name','textarea readonly name')+area('검토안',r.draft).replace('textarea name','textarea readonly name')+select('처리','result',['승인','반려']),'확정',d=>{if(d.result==='승인')r.versions.push(r.draft);else r.rejected=r.draft;r.draft='';save(r.name+' '+d.result)})
 else modal('개정안 작성',area('변경 내용',r.rejected||r.versions.at(-1)),'검토 요청',d=>{r.draft=d.note;r.rejected='';save(r.name+' 개정 요청')})
 }
 if(act==='sample')modal('시료 접수',input('제조번호','name'),'접수',d=>{if(rows.some(x=>x.name===d.name.trim())){alert('이미 등록한 제조번호입니다.');return false}add({name:d.name.trim(),v:null,s:'접수'})})
 if(act==='test'){
 if(r.s==='승인')return printForm(r)
 else if(r.v!=null&&pass(r.v))modal('결과 검토',info(esc(r.name),r.v+' °Bx · 적합'),'승인',()=>{r.s='승인';save(r.name+' 승인')})
 else modal('당도 측정',input('측정값 (°Bx)','value','type="number" min="0" max="100" step="0.1"'),'결과 기록',d=>{r.v=+d.value;r.s=pass(r.v)?'검토 대기':'보류';save(r.name+' '+r.v+' °Bx · '+r.s)})
 }
 if(act==='order'){
 modal('고객 주문 · 모의 결제',select('상품','name',products)+num('수량','qty',100)+select('배송지','to',['거래처 A','거래처 B','직영점'])+select('모의 결제','pay',['카드','계좌이체'])+'<p id="calc"></p>','결제 체험',d=>add({...d,qty:+d.qty,amt:total(),s:'결제 완료'}))
 function total(){const price=prices[form.elements.name.selectedIndex],sub=price*form.elements.qty.value,fee=sub>=50000?0:3000;$('#calc').textContent='단가 '+won(price)+' · 배송비 '+won(fee)+' · 합계 '+won(sub+fee);return sub+fee}
 form.oninput=total;total()
 }
 if(act==='ship'){
 if(r.s==='출고 완료')return printForm(r,true)
 else{r.s=r.s==='포장 중'?'출고 완료':'포장 중';save('Y-'+r.id+' '+r.s)}
 }
}
render()

function printForm(r,shipping=false){
 const grid=(cols,items)=>'<table><thead><tr>'+cols.map(c=>'<th>'+esc(c)+'</th>').join('')+'</tr></thead><tbody>'+items.map(row=>'<tr>'+row.map(x=>'<td>'+esc(x)+'</td>').join('')+'</tr>').join('')+'</tbody></table>'
 const fields=items=>'<dl>'+items.map(([k,v])=>'<div><dt>'+esc(k)+'</dt><dd>'+esc(v)+'</dd></div>').join('')+'</dl>'
 const block=(title,value)=>'<h3>'+esc(title)+'</h3><div class="memo">'+esc(value)+'</div>'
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
  body=fields([['문서명',r.name],['시행 버전',v?'v'+v:'없음'],['개정 상태',r.draft?'검토 대기':r.rejected?'반려':'시행 중']])+
   (v?block('현행 절차 · v'+v,r.versions.at(-1)):'')+
   (r.draft?block('검토안 · 시행 전',r.draft):r.rejected?block('반려안 · 적용 불가',r.rejected):'')+
   (v>1?block('직전 절차 · v'+(v-1)+' (참고용)',r.versions.at(-2)):'')
 }else if(key==='lims'){
  const approved=r.s==='승인'&&r.v!=null&&pass(r.v)
  title=approved?'당도 시험 성적서':'품질 시험 기록지';code='QC-'+r.id;roles=['시험자','검토','승인']
  body=fields([['시료 번호',r.name],['품목','사과즙'],['시험 상태',r.s]])+
  '<h3>시험 결과</h3>'+grid(['항목','사내 규격','측정값','판정'],[['당도','12.0 ~ 15.0 °Bx',r.v==null?'미측정':r.v+' °Bx',r.v==null?'미판정':pass(r.v)?'적합':'이탈']])+block('검토 결과',approved?'사내 규격 적합 · 승인 완료':'성적서 발행 전 기록입니다. 승인 후 성적서를 출력할 수 있습니다.')
 }else{
  title=shipping?'모의 운송장':'주문 확인서';code='Y-'+r.id;roles=['포장','출고 확인']
  const price=prices[products.indexOf(r.name)]
  body=fields([['수령처',r.to],['출고 상태',r.s],['발송처','여울과수원']])+
   (shipping?block('배송 번호 · 실제 배송 불가','Y-TEST-'+r.id)+grid(['품목','수량'],[[r.name,n(r.qty)+'개']])+block('인수 확인',''):
   '<h3>주문 명세</h3>'+grid(['품목','수량','단가','상품 금액'],[[r.name,n(r.qty),won(price),won(price*r.qty)]])+fields([['배송비',won(r.amt-price*r.qty)],['모의 결제 수단',r.pay],['총 결제액',won(r.amt)]]))
 }
 const stamp=new Date().toLocaleString('ko-KR',{timeZone:'Asia/Seoul',hour12:false})
 const preview=document.createElement('dialog')
 preview.className='proof'
 preview.setAttribute('aria-label',title+' 미리보기')
 preview.innerHTML='<div class="printTools"><button>닫기</button><button class="primary">인쇄 / PDF 저장</button></div><section class="sheet"><div class="mast"><strong>여울과수원　/　'+meta[0]+'</strong><b>DEMO · 시연용</b></div><h2>'+title+'</h2><div class="mast"><b>'+esc(code)+'</b><span>출력일시 '+esc(stamp)+' KST</span></div>'+body+'<div class="sign">'+grid(roles,[roles.map(()=>'')])+'<div class="mast"><b>TIGER LAB 82</b><span>가상 기업의 체험용 문서로 실제 효력이 없습니다.</span></div></div></section>'
 document.body.append(preview)
 preview.onclose=()=>preview.remove()
 preview.querySelector('button').onclick=()=>preview.close()
 preview.querySelector('.primary').onclick=()=>window.print()
 preview.showModal()
}
