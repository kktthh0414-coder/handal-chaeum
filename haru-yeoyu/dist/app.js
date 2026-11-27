'use strict';
const KEY='haru-yeoyu-v1', $=s=>document.querySelector(s), app=$('#app'), modal=$('#modal');
const won=n=>Math.round(n).toLocaleString('ko-KR')+'원', esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const actualToday=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const uid=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);
const icons=['◒','↗','▧','♧','·'];let tab='home',filter='',state=null,storageFailed=false,invalidStorage=null;
const CHANGE_KEY=KEY+'-budget-changes';
let budgetChanges=new Map(),budgetChangesUntil=0,budgetChangesTimer;
function cacheBudgetChanges(){try{if(budgetChanges.size)sessionStorage.setItem(CHANGE_KEY,JSON.stringify({until:budgetChangesUntil,changes:[...budgetChanges]}));else sessionStorage.removeItem(CHANGE_KEY);}catch{}}
function restoreBudgetChanges(){
 try{
  const cached=JSON.parse(sessionStorage.getItem(CHANGE_KEY)||'null');
  if(!state||!cached||!Number.isFinite(cached.until)||cached.until<=Date.now()||cached.until>Date.now()+60000||!Array.isArray(cached.changes))return clearBudgetChanges();
  const changes=new Map(cached.changes);
  for(const [id,x] of changes){if(!x||!BudgetCore.money(x.before)||!BudgetCore.money(x.after)||x.before===x.after||state.categories.find(c=>c.id===id)?.budget!==x.after)changes.delete(id);}
  budgetChanges=changes;budgetChangesUntil=cached.until;
  if(changes.size)budgetChangesTimer=setTimeout(clearBudgetChanges,cached.until-Date.now());else clearBudgetChanges();
 }catch{clearBudgetChanges();}
}
function rememberBudgetChanges(previous,next){
 clearTimeout(budgetChangesTimer);budgetChanges=new Map();budgetChangesUntil=0;
 if(previous&&next){const budgets=new Map(previous.categories.map(x=>[x.id,x.budget]));for(const x of next.categories){const before=budgets.get(x.id);if(before!==undefined&&before!==x.budget)budgetChanges.set(x.id,{before,after:x.budget});}}
 if(!budgetChanges.size){cacheBudgetChanges();return;}
 budgetChangesUntil=Date.now()+60000;
 budgetChangesTimer=setTimeout(clearBudgetChanges,60000);cacheBudgetChanges();
}
function clearBudgetChanges(){
 clearTimeout(budgetChangesTimer);budgetChanges=new Map();budgetChangesUntil=0;
 document.querySelectorAll('[data-budget-change]').forEach(el=>el.remove());cacheBudgetChanges();
}
function budgetChangeNote(id){
 const change=budgetChanges.get(id);if(!change||Date.now()>=budgetChangesUntil)return '';
 const difference=change.after-change.before;
 return `<span class="budget-change" data-budget-change>예산 ${won(change.before)} → ${won(change.after)} · ${won(Math.abs(difference))} ${difference>0?'늘렸어요':'줄였어요'}</span>`;
}
try{const raw=localStorage.getItem(KEY);try{const parsed=JSON.parse(raw||'null');if(parsed!==null&&!BudgetCore.validState(parsed))throw new Error('invalid');state=parsed;}catch{invalidStorage=raw;}}catch{storageFailed=true;}
restoreBudgetChanges();
const today=()=>state?.testDate||actualToday();
const saveFailureMessage='브라우저에 저장하지 못했어요. 현재 변경은 이 창에서만 유지돼요. 기록 백업으로 보관해 주세요.';
function save(){try{localStorage.setItem(KEY,JSON.stringify(state));storageFailed=false;invalidStorage=null;return true;}catch{storageFailed=true;return false;}}
function finishSave(message){const stored=save();close();render();toast(stored?message:saveFailureMessage);}
function toast(t){$('#toast').textContent=t;$('#toast').style.display='block';clearTimeout(toast.timer);toast.timer=setTimeout(()=>$('#toast').style.display='none',2800);}
function open(html){modal.innerHTML=html;modal.showModal();}
function close(){modal.close();refreshDate();}
const cat=id=>state.categories.find(x=>x.id===id);
function header(title,sub,action=''){return `<div class="page-head"><div><div class="eyebrow">MY EVERYDAY BUDGET</div><h1>${title}</h1><div class="muted">${sub}</div></div>${action}</div>`;}
function bar(amount,total){const pct=total>0?amount/total*100:amount>0?100:0;return `<div class="bar"><i class="${pct>100?'over':''}" style="width:${Math.min(100,pct)}%"></i></div>`;}
function render(){
 document.querySelectorAll('[data-tab]').forEach(b=>{b.classList.toggle('active',b.dataset.tab===tab);b.setAttribute('aria-current',b.dataset.tab===tab?'page':'false');});
 const storageWarning=invalidStorage!==null?'<div class="notice error" role="alert">저장된 기록의 형식에 문제가 있어 불러오지 못했어요. 기존 원본은 보존되어 있어요. 새 예산을 저장하기 전에 원본을 백업해 주세요. <button class="quiet small" data-action="export-original">기존 원본 백업</button></div>':storageFailed?'<div class="notice error" role="alert">브라우저 저장소에 접근할 수 없어요. 저장 설정을 확인해 주세요.</div>':'';
 if(!state){app.innerHTML=storageWarning+`<section class="welcome"><div class="hero card"><span class="pill">한달채움에 오신 것을 환영해요</span><h1>오늘의 소비에,<br>내일의 여유를.</h1><p>남은 생활비를 나누고, 내 속도로 생활해요.</p></div><div class="card"><h2>생활비 계획, 가볍게 시작해요</h2><ul><li>원하는 기간과 생활비를 정해요.</li><li>고정비와 예비비는 미리 따로 챙겨요.</li><li>기록할 때마다 오늘 쓸 수 있는 금액을 알려드려요.</li></ul><button class="wide" data-action="settings">나의 첫 예산 만들기 →</button><p class="muted" style="text-align:center;margin:14px 0 0">가입 없이 시작 · 이 브라우저에 저장</p><button class="quiet wide" data-action="restore">백업 불러오기</button></div></section>`;return;}
 const c=BudgetCore.calculate(state,today()),p=BudgetCore.plan(state);
 const period=`${esc(state.start)} — ${esc(state.end)} · ${c.before?'시작까지 '+(BudgetCore.day(state.start)-BudgetCore.day(today()))+'일':c.ended?'기간 종료':c.days+'일 남음'}`;
 let warning=storageFailed?'<div class="notice error">저장 상태를 확인해 주세요. 현재 기록이 브라우저에 저장되지 않을 수 있습니다.</div>':'';
 if(state.testDate)warning+=`<div class="notice warn">테스트 날짜 ${esc(today())}로 보고 있어요. <button class="quiet small" data-action="real-date">실제 날짜로 돌아가기</button></div>`;
 if(c.usage>=1)warning+='<div class="notice error">전체 생활비를 모두 사용했어요. 추가 지출 전에 예산을 확인해 주세요.</div>';
 else if(c.usage>=.9)warning+='<div class="notice error">생활비의 90% 이상을 사용했어요. 남은 고정비와 하루 예산을 확인해 주세요.</div>';
 else if(c.usage>=.8)warning+='<div class="notice warn">생활비의 80% 이상을 사용했어요. 남은 금액을 살펴볼 시간이에요.</div>';
 if(c.available<0)warning+=`<div class="notice error">사용 가능한 생활비가 ${won(-c.available)} 부족해요. 분야 간 이동만으로 전체 부족액은 줄어들지 않아요. 예비비 사용이나 총예산 변경을 검토해 주세요.</div>`;
 if(tab==='home'){
 app.innerHTML=header('작은 기록이, 큰 여유로',period)+warning+`<div class="overview-grid">${dailyBudget(c,true)}${budgetStatus(c,p)}</div><div class="grid"><section><div class="card"><div class="row"><h2>나의 생활비 현황</h2><span class="pill">${Math.round(c.usage*100)}% 사용</span></div><div class="stats"><div class="stat"><span class="label">전체 예산</span><strong>${won(state.total)}</strong></div><div class="stat"><span class="label">지금까지 쓴 돈</span><strong>${won(c.spent)}</strong></div><div class="stat"><span class="label">전체 남은 돈</span><strong>${won(c.remaining)}</strong></div></div>${bar(c.spent,state.total)}<p class="muted" style="margin-bottom:0">남은 돈에는 미납 고정비(${won(c.fixed-c.paid)})와 예비비(${won(state.reserve)})가 포함돼요.</p></div><div class="card"><div class="row"><h2>최근 지출</h2><button class="quiet small" data-tab="records">전체 보기 →</button></div>${entries([...state.expenses].sort(sortExpenses).slice(0,3))}</div></section><aside><div class="card"><div class="row"><h2>분야별 남은 예산</h2><button class="quiet small" data-tab="budget">보기</button></div>${categoryRows(true)}</div><div class="card" style="background:#ecefdf"><div class="row"><div><div class="label">혹시 모를 날을 위한</div><h3>예비비 ${won(state.reserve)}</h3></div><span style="font-size:30px">♧</span></div><p class="muted">필요할 때만, 확인하고 꺼내 써요.</p><button class="quiet small" data-action="reserve">예비비 옮기기</button></div></aside></div>`;
 }else if(tab==='records'){
 app.innerHTML=header('나의 지출 기록',period,'<button data-action="expense">＋ 지출 기록</button>')+warning+`${budgetStatus(c,p)}`+`<div class="card"><div class="row"><h2>생활비 지출 ${won(c.variable)}</h2><span class="muted">${state.expenses.length}건 · 고정비는 고정비 탭에서 확인</span></div><select class="filter" id="category-filter" aria-label="분야별 지출 필터"><option value="">모든 분야</option>${state.categories.map(x=>`<option value="${x.id}" ${filter===x.id?'selected':''}>${esc(x.name)}</option>`).join('')}</select>${entries(state.expenses.filter(x=>!filter||x.category===filter).sort(sortExpenses))}</div>`;
 }else if(tab==='budget'){
 app.innerHTML=header('분야마다 알맞은 여유',period,'<button data-action="settings">예산 수정</button>')+warning+`${budgetStatus(c,p)}<div class="card"><div class="row"><h2>분야별 예산과 사용액</h2><button class="outline small" data-action="category">＋ 분야 추가</button></div>${categoryRows(false)}</div><div class="notice">분야 간 예산을 옮기면 전체 생활비는 그대로 유지돼요. 오늘의 사용 가능 금액은 실제 지출과 예비비에 따라 계산됩니다.</div>`;
 }else{
 app.innerHTML=header('미리 챙겨두는 고정비',period,'<button data-action="settings">고정비 편집</button>')+warning+`${budgetStatus(c,p)}`+`<div class="card"><div class="stats"><div class="stat"><span class="label">확보한 고정비</span><strong>${won(c.fixed)}</strong></div><div class="stat"><span class="label">납부 완료</span><strong>${won(c.paid)}</strong></div><div class="stat"><span class="label">납부 예정</span><strong>${won(c.fixed-c.paid)}</strong></div></div><div class="divider"></div>${state.fixed.length?state.fixed.map(x=>`<div class="entry"><div class="icon">${x.paid?'✓':'▣'}</div><div class="detail"><strong>${esc(x.name)}</strong><div class="muted">${esc(x.memo||'메모 없음')}</div><span class="pill">${x.paid?'납부 완료':'납부 예정'}</span></div><div><strong class="money">${won(x.amount)}</strong><div style="margin-top:8px"><button class="${x.paid?'quiet':'outline'} small" data-action="pay" data-id="${x.id}">${x.paid?'납부 취소':'납부 완료 표시'}</button></div></div></div>`).join(''):'<div class="empty"><b>등록한 고정비가 없어요</b>예산 설정에서 월세, 통신비 등을 추가해 보세요.</div>'}</div><div class="notice">고정비는 처음부터 따로 확보해 두었어요. 납부 완료로 표시하면 누적 지출에 반영되며, 하루 사용 가능 금액에서 다시 빠지지 않아요.</div>`;
 }
 app.innerHTML+=`<div class="test-tools"><span class="muted" style="width:100%">이 브라우저에 자동 저장 · 기준일 ${esc(today())}</span><button data-action="next-day">테스트: 다음 날로 이동</button><button data-action="export">기록 백업</button><button data-action="restore">백업 불러오기</button><button data-action="reset">처음부터 다시</button></div>`;
}
function sortExpenses(a,b){return b.date.localeCompare(a.date)||b.created-a.created;}
function entries(xs){return xs.length?xs.map(x=>`<div class="entry"><span class="icon">${icons[state.categories.findIndex(c=>c.id===x.category)%icons.length]||'·'}</span><div class="detail"><strong>${esc(cat(x.category)?.name||'기타')}</strong><div class="muted">${esc(x.date)}${x.memo?' · '+esc(x.memo):''}</div></div><strong class="money">−${won(x.amount)}</strong><button class="quiet small" data-action="edit-expense" data-id="${x.id}" aria-label="${esc(x.date)} 지출 수정">수정</button></div>`).join(''):'<div class="empty"><b>아직 기록이 없어요</b>첫 지출을 기록하면 남은 예산이 바로 바뀌어요.</div>';}
function categoryRows(compact){return state.categories.map((x,i)=>{const spent=state.expenses.filter(e=>e.category===x.id).reduce((a,e)=>a+e.amount,0),left=x.budget-spent;return `<div class="category"><div class="row"><div class="row"><span class="icon">${icons[i%icons.length]}</span><div><h3>${esc(x.name)}</h3><span class="muted">${compact?'사용 '+won(spent):won(spent)+' / '+won(x.budget)}</span></div></div><div style="text-align:right"><strong class="${left<0?'danger':''}">${won(Math.abs(left))}</strong><div class="muted">${left<0?'초과':'남음'}</div></div></div>${budgetChangeNote(x.id)}${bar(spent,x.budget)}</div>`;}).join('');}
function settings(){
 const d=state?JSON.parse(JSON.stringify(state)):{start:actualToday(),end:actualToday().slice(0,8)+String(new Date(Date.UTC(Number(actualToday().slice(0,4)),Number(actualToday().slice(5,7)),0)).getUTCDate()).padStart(2,'0'),total:0,reserve:0,categories:['식비','교통','생활용품','취미·여가','기타'].map(name=>({id:uid(),name,budget:0})),fixed:[],expenses:[]};
 open(`<form id="settings-form"><div class="row"><h2>${state?'나의 예산 수정':'나의 첫 예산 만들기'}</h2><button type="button" class="quiet small" data-action="close">닫기</button></div><p class="muted">기간을 정하고, 고정비와 예비비를 먼저 챙겨요.</p><div class="form-grid"><div><label for="start">시작일</label><input id="start" name="start" type="date" required value="${d.start}"></div><div><label for="end">종료일</label><input id="end" name="end" type="date" required value="${d.end}"></div><div><label for="total">전체 생활비 (원)</label><input id="total" name="total" type="number" min="1" max="1000000000" step="1" required value="${d.total||''}" placeholder="예: 700000"></div><div><label for="reserve">따로 둘 예비비 (원)</label><input id="reserve" name="reserve" type="number" min="0" step="1" required value="${d.reserve}"></div></div><div class="divider"></div><h3>고정비</h3><p class="muted">항목별로 금액과 메모를 남길 수 있어요.</p><div id="fixed-fields"></div><button type="button" class="outline small" id="add-fixed">＋ 고정비 추가</button><div class="divider"></div><h3>분야별 생활비</h3><p class="muted">고정비 + 예비비 + 분야별 예산 = 전체 생활비</p><div id="category-fields"></div><button type="button" class="outline small" id="add-cat">＋ 분야 추가</button><div class="form-note" id="balance" style="margin-top:18px" aria-live="polite"></div><div id="form-error" class="error-text" role="alert"></div><div class="actions"><button type="button" class="quiet" data-action="close">취소</button><button type="submit">${state?'수정한 예산 저장':'예산 만들기'}</button></div></form>`);
 const fixedHTML=x=>`<div class="fixed-line" data-id="${x.id}"><div class="form-grid"><div><label>항목명<input class="fixed-name" maxlength="30" required value="${esc(x.name)}" placeholder="월세, 통신비 등"></label></div><div><label>금액 (원)<input class="fixed-amount" type="number" min="0" step="1" required value="${x.amount}"></label></div></div><label>메모 (선택)<input class="fixed-memo" maxlength="120" value="${esc(x.memo||'')}" placeholder="예: 매달 25일 자동이체"></label><div class="row"><label class="check"><input class="fixed-paid" type="checkbox" ${x.paid?'checked':''}> 이미 납부했어요</label><button type="button" class="quiet small remove-fixed">삭제</button></div></div>`;
 const categoryHTML=x=>`<div class="budget-line" data-id="${x.id}"><input class="cat-name" aria-label="분야 이름" maxlength="30" required value="${esc(x.name)}"><input class="cat-budget" aria-label="분야 예산 원" type="number" min="0" step="1" required value="${x.budget}"><button type="button" class="quiet small remove-cat" aria-label="분야 삭제">×</button></div>`;
 $('#fixed-fields').innerHTML=d.fixed.map(fixedHTML).join('');$('#category-fields').innerHTML=d.categories.map(categoryHTML).join('');
 function balance(){const total=+$('#total').value,reserve=+$('#reserve').value,fixed=[...modal.querySelectorAll('.fixed-amount')].reduce((a,e)=>a+(+e.value),0),categories=[...modal.querySelectorAll('.cat-budget')].reduce((a,e)=>a+(+e.value),0),diff=total-reserve-fixed-categories;$('#balance').textContent=diff===0?'예산이 딱 맞게 나뉘었어요.':diff>0?`${won(diff)}을 분야별 예산 또는 예비비에 더 배정해 주세요.`:`배정 금액이 ${won(-diff)} 초과해요. 금액을 줄여 주세요.`;return diff;}
 $('#settings-form').addEventListener('input',balance);balance();
 $('#add-fixed').onclick=()=>{$('#fixed-fields').insertAdjacentHTML('beforeend',fixedHTML({id:uid(),name:'',amount:0,memo:'',paid:false}));balance();};
 $('#add-cat').onclick=()=>{$('#category-fields').insertAdjacentHTML('beforeend',categoryHTML({id:uid(),name:'',budget:0}));balance();};
 $('#settings-form').addEventListener('click',e=>{if(e.target.classList.contains('remove-fixed')){e.target.closest('.fixed-line').remove();balance();}if(e.target.classList.contains('remove-cat')){const line=e.target.closest('.budget-line');if(d.expenses.some(x=>x.category===line.dataset.id)){toast('기록이 있는 분야는 삭제할 수 없어요. 이름을 바꿀 수는 있어요.');return;}line.remove();balance();}});
 $('#settings-form').onsubmit=e=>{e.preventDefault();const fail=t=>$('#form-error').textContent=t,start=$('#start').value,end=$('#end').value;if(!BudgetCore.validDate(start)||!BudgetCore.validDate(end))return fail('올바른 시작일과 종료일을 입력해 주세요.');if(end<start)return fail('종료일은 시작일 이후여야 해요.');if(d.expenses.some(x=>x.date<start||x.date>end))return fail('기존 지출 날짜가 포함되도록 기간을 정해 주세요.');if(balance()!==0)return fail('전체 생활비와 배정한 예산의 합계를 맞춰 주세요.');
 const categories=[...modal.querySelectorAll('.budget-line')].map(l=>({id:l.dataset.id,name:l.querySelector('.cat-name').value.trim(),budget:+l.querySelector('.cat-budget').value}));if(!categories.length||categories.some(x=>!x.name))return fail('분야를 하나 이상 만들고 이름을 입력해 주세요.');if(new Set(categories.map(x=>x.name)).size!==categories.length)return fail('분야 이름은 서로 다르게 적어 주세요.');
 const fixed=[...modal.querySelectorAll('.fixed-line')].map(l=>({id:l.dataset.id,name:l.querySelector('.fixed-name').value.trim(),amount:+l.querySelector('.fixed-amount').value,memo:l.querySelector('.fixed-memo').value.trim(),paid:l.querySelector('.fixed-paid').checked}));if(fixed.some(x=>!x.name))return fail('고정비 항목명을 입력해 주세요.');
 const next={...d,start,end,total:+$('#total').value,reserve:+$('#reserve').value,categories,fixed};if(!BudgetCore.validState(next))return fail('금액은 0 이상 10억 원 이하의 정수로 입력하고 전체 예산 합계를 확인해 주세요.');if(invalidStorage!==null&&!confirm('새 예산을 저장하면 불러오지 못한 기존 원본을 덮어씁니다. 원본을 백업했는지 확인해 주세요. 계속할까요?'))return;rememberBudgetChanges(state,next);state=next;if(!categories.some(x=>x.id===filter))filter='';finishSave('예산을 저장했어요');};
}
function expense(id){
 if(!state)return settings();const x=state.expenses.find(x=>x.id===id),date=today()<state.start?state.start:today()>state.end?state.end:today();
 open(`<form id="expense-form"><div class="row"><h2>${x?'지출 수정':'오늘의 지출 기록'}</h2><button type="button" class="quiet small" data-action="close">닫기</button></div><label for="expense-amount">얼마를 썼나요? (원)</label><input id="expense-amount" type="number" inputmode="numeric" min="1" max="1000000000" step="1" required value="${x?.amount||''}" placeholder="예: 8500"><div class="form-grid"><div><label for="expense-cat">분야</label><select id="expense-cat">${state.categories.map(c=>`<option value="${c.id}" ${x?.category===c.id?'selected':''}>${esc(c.name)}</option>`).join('')}</select></div><div><label for="expense-date">날짜</label><input id="expense-date" type="date" min="${state.start}" max="${state.end}" required value="${x?.date||date}"></div></div><label for="expense-memo">메모 (선택)</label><input id="expense-memo" maxlength="120" placeholder="예: 친구와 점심" value="${esc(x?.memo||'')}"><p class="muted">월세·통신비 등 이미 확보한 고정비는 고정비 탭에서 납부 표시해 주세요.</p><div id="expense-error" class="error-text" role="alert"></div><div class="actions">${x?`<button type="button" class="quiet danger" data-action="delete-expense" data-id="${x.id}">삭제</button>`:''}<button type="button" class="quiet" data-action="close">취소</button><button type="submit">기록 저장</button></div></form>`);
 $('#expense-form').onsubmit=e=>{e.preventDefault();const record={id:x?.id||uid(),amount:+$('#expense-amount').value,category:$('#expense-cat').value,date:$('#expense-date').value,memo:$('#expense-memo').value.trim(),created:x?.created??Date.now()};if(!BudgetCore.money(record.amount,1)||!cat(record.category)||!BudgetCore.validDate(record.date)||record.date<state.start||record.date>state.end||record.memo.length>120){$('#expense-error').textContent='금액은 1원 이상 10억 원 이하의 정수로, 날짜는 예산 기간 안으로 입력해 주세요.';return;}if(x)state.expenses[state.expenses.findIndex(r=>r.id===id)]=record;else state.expenses.push(record);finishSave('지출을 기록했어요. 남은 예산을 확인해 보세요.');};
}
function dailyBudget(c,hero=false){
 const explanation=c.ended?'설정한 기간이 끝나 하루 사용 가능 금액은 0원이에요.':c.available<=0?'남은 생활비가 없어 하루 사용 가능 금액은 0원이에요.':('남은 생활비 '+won(c.available)+' ÷ 남은 '+c.days+'일 = '+won(Math.floor(c.daily)));
 return '<section class="'+(hero?'card hero':'daily-inline')+'" aria-label="남은 기간의 하루 사용 가능 금액"><div class="row"><span>하루 사용 가능 금액</span><span class="pill">'+(c.ended?'기간 종료':c.before?'시작일 기준':'오늘 포함 '+c.days+'일')+'</span></div><div class="'+(hero?'big':'daily-number')+'">'+Math.floor(c.daily).toLocaleString('ko-KR')+'<small> 원 / 하루</small></div><div class="'+(hero?'muted':'daily-formula')+'">'+explanation+'</div><div class="'+(hero?'divider':'daily-divider')+'"></div><div class="'+(hero?'muted':'daily-formula')+'">고정비와 예비비를 제외한 생활비를 나눠 계산해요.'+(c.before?' 시작일부터 종료일까지의 일수를 사용해요.':c.ended?'':' 오늘부터 종료일까지, 오늘도 포함해요.')+' 원 단위 미만은 버려요.</div></section>';
}
function budgetStatus(c,p,review=false){
const totalDays=BudgetCore.day(state.end)-BudgetCore.day(state.start)+1;
const baseline=Math.floor(state.categories.reduce((a,x)=>a+x.budget,0)/totalDays);
const tight=!c.before&&!c.ended&&c.daily<baseline*.9;
const severity=p.shortfall?'error':p.total||c.available<=0||tight?'warn':'good';
const title=p.shortfall?'전체 예산이 부족해요':p.total?'분야별 예산 조정이 필요해요':c.ended?'예산 기간이 끝났어요':c.available<=0?'생활비를 모두 사용했어요':tight?'남은 기간은 조금 아껴 써요':'현재 예산 안에서 잘 쓰고 있어요';
const after=c.days?Math.max(0,Math.floor((c.available+p.reserve)/c.days)):0;
const statusText=p.total?('초과 분야 '+p.targets.length+'개 · 총 '+won(p.total)):c.ended?'기록을 확인하고 다음 예산을 준비해 보세요.':c.before?'시작일부터 쓸 수 있는 하루 예산이에요.':('분야 예산 기준 하루 '+won(baseline)+' · 현재 '+won(c.daily));
return (!review&&tab!=='home'?dailyBudget(c):'')+'<section class="card live-budget '+severity+'" aria-label="실시간 예산 상황" aria-live="polite"><div class="row"><span class="eyebrow">'+(review?'BUDGET REVIEW':'LIVE BUDGET')+'</span><span class="pill">'+(review?'적용 전 확인':'기록할 때마다 자동 갱신')+'</span></div><h2>'+title+'</h2><p class="muted">'+statusText+'</p>'+
(p.total?'<div class="live-lines">'+p.targets.map(x=>'<div class="row"><span>'+esc(x.name)+' 초과</span><strong class="danger">'+won(x.amount)+'</strong></div>').join('')+'</div><h3 class="plan-label">이렇게 조정하면 좋아요</h3><div class="live-lines">'+p.cuts.map(x=>'<div class="row"><span>'+esc(x.name)+'에서 줄이기</span><strong>'+won(x.amount)+'</strong></div>').join('')+(p.reserve?'<div class="row"><span>예비비에서 가져오기</span><strong>'+won(p.reserve)+'</strong></div>':'')+'</div>'+ 
(p.shortfall?'<div class="notice error">예비비까지 써도 <strong>'+won(p.shortfall)+'</strong> 부족해요. 전체 예산을 수정해 주세요.</div>':'<div class="plan-result"><span>하루 사용 가능 금액</span><div><strong>'+won(c.daily)+'</strong><span aria-hidden="true"> → </span><strong>'+won(after)+'</strong></div><small>예비비 '+won(state.reserve)+' → '+won(state.reserve-p.reserve)+'</small></div><p class="muted">'+(p.reserve?'예비비에서 옮긴 만큼 생활비가 늘어요.':'다른 분야의 예산만 옮겨서 하루 금액은 같아요.')+'</p>')+
(review?'':p.shortfall?'<button class="wide" data-action="settings">전체 예산 수정</button>':'<button class="wide" data-action="adjust">제안대로 조정하기</button><p class="muted approval-note">확인 후 적용돼요. 아직 예산을 바꾸지 않았어요.</p>'):
'<div class="plan-result"><span>지금 쓸 수 있는 생활비</span><strong>'+won(c.available)+'</strong><small>예비비 '+won(state.reserve)+'은 따로 보관 중이에요.</small></div>'+(review?'':'<p class="muted" style="margin-bottom:0">'+(c.ended?'예산 설정에서 새 기간을 정할 수 있어요.':c.available<=0?'예비비 사용 또는 전체 예산 변경을 검토해 주세요.':tight?'현재 하루 금액에 맞춰 쓰면 남은 기간을 나눠 쓸 수 있어요.':'지출을 기록하면 남은 금액과 조정 제안이 바로 바뀌어요.')+'</p>'))+'</section>';
}
function adjust(){
if(!state)return settings();const p=BudgetCore.plan(state),c=BudgetCore.calculate(state,today());
open('<h2>예산 변경 전 확인</h2>'+budgetStatus(c,p,true)+'<div class="actions"><button class="quiet" data-action="close">취소</button>'+(p.total&&!p.shortfall?'<button data-action="apply-plan">확인하고 적용</button>':'')+'</div>');
}
function addCategory(){if(!state)return settings();open(`<form id="new-cat-form"><h2>새로운 분야 추가</h2><label for="new-name">분야 이름</label><input id="new-name" required maxlength="30" placeholder="예: 반려동물"><p class="muted">예산 0원으로 추가돼요. 예산 설정에서 기존 분야의 금액을 나눠 배정할 수 있어요.</p><div class="actions"><button class="quiet" type="button" data-action="close">취소</button><button>분야 추가</button></div><div id="new-error" class="error-text" role="alert"></div></form>`);$('#new-cat-form').onsubmit=e=>{e.preventDefault();const name=$('#new-name').value.trim();if(!name||name.length>30||state.categories.some(x=>x.name===name)){$('#new-error').textContent='비어 있지 않은 새로운 분야 이름을 적어 주세요.';return;}state.categories.push({id:uid(),name,budget:0});finishSave('분야를 추가했어요. 예산 설정에서 금액을 배정해 주세요.');};}
function reserve(){open(`<form id="reserve-form"><h2>예비비를 생활비로 옮기기</h2><p class="muted">현재 예비비 ${won(state.reserve)} · 전체 생활비는 그대로예요.</p><label for="reserve-category">옮길 분야</label><select id="reserve-category">${state.categories.map(x=>`<option value="${x.id}">${esc(x.name)}</option>`).join('')}</select><label for="reserve-amount">옮길 금액 (원)</label><input id="reserve-amount" type="number" min="1" max="${state.reserve}" step="1" required ${state.reserve===0?'disabled':''}><div class="actions"><button type="button" class="quiet" data-action="close">취소</button><button ${state.reserve===0?'disabled':''}>확인 후 옮기기</button></div></form>`);$('#reserve-form').onsubmit=e=>{e.preventDefault();const amount=+$('#reserve-amount').value;const target=cat($('#reserve-category').value);if(!BudgetCore.money(amount,1)||amount>state.reserve||!target)return;const previous=structuredClone(state);state.reserve-=amount;target.budget+=amount;rememberBudgetChanges(previous,state);finishSave('예비비를 생활비로 옮겼어요');};}
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;if(modal.open&&!modal.contains(b))return;
 if(b.dataset.action==='export-original'&&invalidStorage!==null){download(invalidStorage,'한달채움-복구원본.json');return;}
 if(b.dataset.tab){tab=b.dataset.tab;render();window.scrollTo({top:0,behavior:'smooth'});return;}
 const action=b.dataset.action,id=b.dataset.id;
 if(action==='restore')return restoreBackup();if(action==='close')return close();if(action==='settings')return settings();if(action==='expense')return expense();if(action==='edit-expense')return expense(id);if(action==='category')return addCategory();if(action==='adjust')return adjust();if(!state)return;
 if(action==='reserve')return reserve();
 if(action==='apply-plan'){try{const next=BudgetCore.applyPlan(state);rememberBudgetChanges(state,next);state=next;}catch{close();render();toast('예산 상황이 바뀌었어요. 현재 제안을 다시 확인해 주세요.');return;}finishSave('조정안을 적용했어요. 현재 예산 상황을 다시 계산했어요.');return;}
 if(action==='delete-expense'){if(!confirm('이 지출 기록을 삭제할까요?'))return;state.expenses=state.expenses.filter(x=>x.id!==id);close();}
 else if(action==='pay'){const f=state.fixed.find(x=>x.id===id);if(!f)return;f.paid=!f.paid;}
 else if(action==='next-day'){const d=new Date(today()+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+1);state.testDate=d.toISOString().slice(0,10);}
 else if(action==='real-date')delete state.testDate;
 else if(action==='reset'){if(!confirm('예산과 모든 지출 기록을 지우고 처음부터 시작할까요? 필요하면 먼저 기록을 백업해 주세요.'))return;clearBudgetChanges();state=null;tab='home';filter='';}
 else if(action==='export'){download(JSON.stringify(state,null,2),`한달채움-백업-${today()}.json`);toast('기록 백업 파일을 내려받았어요');return;}
 else return;const stored=save();render();if(!stored)toast(saveFailureMessage);
});
function restoreBackup(){
 open('<form id="restore-form"><h2>백업 불러오기</h2><p class="muted">한달채움에서 받은 JSON 백업 파일을 선택해 주세요. 파일을 확인한 후 현재 예산과 지출 기록을 교체해요.</p><label for="backup-file">백업 파일</label><input id="backup-file" type="file" accept=".json,application/json" required><div id="restore-error" class="error-text" role="alert"></div><div class="actions"><button type="button" class="quiet" data-action="close">취소</button><button type="submit">확인 후 불러오기</button></div></form>');
 const form=$('#restore-form'),fileInput=$('#backup-file'),error=$('#restore-error');let busy=false;
 form.onsubmit=async e=>{
  e.preventDefault();if(busy)return;error.textContent='';const file=fileInput.files[0];if(!file){error.textContent='백업 파일을 선택해 주세요.';return;}
  if(file.size>5*1024*1024){error.textContent='5MB 이하의 백업 파일을 선택해 주세요.';return;}
  busy=true;const button=form.querySelector('[type="submit"]');button.disabled=true;
  try{
   const next=JSON.parse((await file.text()).replace(/^\uFEFF/,''));
   if(!BudgetCore.validState(next)){error.textContent='올바른 한달채움 백업이 아니에요. 예산 합계, 날짜 또는 지출 기록을 확인해 주세요.';return;}
   if(!modal.open||!form.isConnected)return;
   if(!confirm(next.start+' ~ '+next.end+' · 전체 예산 '+won(next.total)+' · 지출 '+next.expenses.length+'건을 불러올까요?'+(state||invalidStorage!==null?' 현재 기록을 교체하므로 필요하면 먼저 백업해 주세요.':'')))return;
   try{localStorage.setItem(KEY,JSON.stringify(next));}catch{error.textContent='브라우저에 저장하지 못해 불러오기를 중단했어요. 저장 공간이나 설정을 확인해 주세요.';return;}
   state=next;storageFailed=false;invalidStorage=null;filter='';tab='home';clearBudgetChanges();close();render();toast('백업을 불러왔어요. 예산과 지출 기록을 확인해 주세요.');
  }catch{error.textContent='파일을 읽을 수 없거나 JSON 형식이 올바르지 않아요.';}
  finally{busy=false;button.disabled=false;}
 };
}
function download(content,name){const blob=new Blob([content],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
modal.addEventListener('close',refreshDate);
document.querySelector('.brand').addEventListener('click',e=>{e.preventDefault();tab='home';render();window.scrollTo({top:0,behavior:'smooth'});});
let renderedDate=today();
function refreshDate(){const now=today();if(now!==renderedDate&&!modal.open){renderedDate=now;render();}}
setInterval(refreshDate,30000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden){if(budgetChangesUntil&&Date.now()>=budgetChangesUntil)clearBudgetChanges();refreshDate();}});
document.addEventListener('change',e=>{if(e.target.id==='category-filter'){filter=e.target.value;render();}});
render();
