import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {Blob} from 'node:buffer';
import {URL} from 'node:url';

const source=new URL('./dist/',import.meta.url);
const core=fs.readFileSync(new URL('core.js',source),'utf8');
const app=fs.readFileSync(new URL('app.js',source),'utf8');
const checks=[];
function test(name,fn){fn();checks.push(name);}
const base=()=>({start:'2026-11-01',end:'2026-11-30',testDate:'2026-11-17',total:1000000,reserve:100000,fixed:[{id:'rent',name:'월세',amount:300000,memo:'월세 메모',paid:false}],categories:[{id:'food',name:'식비',budget:200000},{id:'other',name:'기타',budget:400000}],expenses:[{id:'e1',category:'food',amount:250000,date:'2026-11-17',memo:'점심',created:1}]});
const events={},nodes=new Map(),memory=new Map();
function node(id){if(!nodes.has(id))nodes.set(id,{innerHTML:'',textContent:'',style:{},value:'',open:false,contains:()=>true,addEventListener(type,fn){if(type==="close")this.onclose=fn;else this[type]=fn;},showModal(){this.open=true;},close(){this.open=false;},click(){}});return nodes.get(id);}
const nav=['home','records','budget','fixed'].map(tab=>({dataset:{tab},classList:{toggle(){}},setAttribute(){}}));
const sandbox={console,Intl,Date,JSON,Math,Blob,URL,structuredClone:x=>JSON.parse(JSON.stringify(x)),setTimeout:()=>1,clearTimeout(){},setInterval(fn){sandbox.tick=fn;},alert(){},confirm:()=>true,localStorage:{getItem:k=>memory.get(k)||null,setItem:(k,v)=>memory.set(k,v)},window:{scrollTo(){}},document:{hidden:false,querySelector:s=>node(s),querySelectorAll:selector=>selector==='[data-tab]'?nav:[],addEventListener:(type,fn)=>events[type]=fn,createElement:()=>node('download')}};
memory.set('haru-yeoyu-v1',JSON.stringify(base()));
vm.createContext(sandbox);vm.runInContext(core,sandbox);vm.runInContext(app,sandbox);
const run=s=>vm.runInContext(s,sandbox);
const state=()=>JSON.parse(run('JSON.stringify(state)'));
const html=()=>node('#app').innerHTML;
function load(s){run('state='+JSON.stringify(s)+';tab="home";filter="";render();');}
function click(action,id){events.click({target:{closest:()=>({dataset:{action,id}})}});}
function submitExpense(amount,category='food',id){run('expense('+JSON.stringify(id)+')');node('#expense-amount').value=String(amount);node('#expense-cat').value=category;node('#expense-date').value='2026-11-17';node('#expense-memo').value='입력 테스트';node('#expense-form').onsubmit({preventDefault(){}});}
const B=sandbox.BudgetCore;
test('오늘 포함 일수 및 고정비·예비비 제외',()=>{const c=B.calculate(base(),'2026-11-17');assert.equal(c.days,14);assert.equal(c.available,350000);assert.equal(c.daily,25000);});
test('고정비 납부 시 중복 차감 없음',()=>{const s=base(),before=B.calculate(s,s.testDate);s.fixed[0].paid=true;const after=B.calculate(s,s.testDate);assert.equal(after.daily,before.daily);assert.equal(after.spent-before.spent,300000);});
test('시작 전·종료일·종료 후 일수',()=>{assert.equal(B.calculate(base(),'2026-10-01').days,30);assert.equal(B.calculate(base(),'2026-11-30').days,1);assert.equal(B.calculate(base(),'2026-12-01').daily,0);});
test('조정안이 클릭 없이 홈에 보임',()=>{load(base());assert.ok(html().includes('식비 초과'));assert.ok(html().includes('기타에서 줄이기'));assert.ok(html().includes('50,000원'));assert.ok(!html().includes('예산 조정 살펴보기'));assert.ok(html().indexOf('실시간 예산 상황')<html().indexOf('최근 지출'));});
test('모든 탭에서 조정안 상시 표시',()=>{for(const tab of ['home','records','budget','fixed']){run('tab='+JSON.stringify(tab)+';render()');assert.ok(html().includes('식비 초과'),tab);assert.ok(html().includes('기타에서 줄이기'),tab);}});
test('다른 분야 우선 및 조정 후 전체 예산 보존',()=>{const s=base(),before=JSON.stringify(s),next=B.applyPlan(s);assert.equal(next.categories[0].budget,250000);assert.equal(next.categories[1].budget,350000);assert.equal(next.reserve,100000);assert.equal(JSON.stringify(s),before);assert.equal(B.plan(next).total,0);assert.equal(next.fixed[0].amount+next.reserve+next.categories.reduce((a,x)=>a+x.budget,0),next.total);});
test('확인 전에는 실제 예산 불변',()=>{load(base());const before=state();click('adjust');assert.equal(node('#modal').open,true);assert.deepEqual(state(),before);assert.ok(node('#modal').innerHTML.includes('확인하고 적용'));click('close');assert.deepEqual(state(),before);});
test('확인 적용 직후 초과 제안 사라짐 및 저장',()=>{click('apply-plan');assert.equal(state().categories[0].budget,250000);assert.ok(!html().includes('식비 초과'));assert.equal(JSON.parse(memory.get('haru-yeoyu-v1')).categories[1].budget,350000);});
test('이미 적용한 조정안 중복 적용 차단',()=>{const before=state();click('apply-plan');assert.deepEqual(state(),before);assert.throws(()=>B.applyPlan(state()));});
test('기록 추가 후 초과 제안 즉시 갱신',()=>{const s=base();s.expenses=[];load(s);assert.ok(!html().includes('식비 초과'));submitExpense(250000);assert.ok(html().includes('식비 초과'));assert.ok(html().includes('기타에서 줄이기'));assert.equal(state().expenses.length,1);});
test('기록 수정 후 초과 해제',()=>{const id=state().expenses[0].id;submitExpense(150000,'food',id);assert.ok(!html().includes('식비 초과'));assert.equal(state().expenses.length,1);assert.equal(B.calculate(state(),'2026-11-17').available,450000);});
test('기록 삭제 후 현황 및 저장 갱신',()=>{click('delete-expense',state().expenses[0].id);assert.equal(state().expenses.length,0);assert.equal(B.calculate(state(),'2026-11-17').available,600000);assert.ok(!html().includes('식비 초과'));assert.equal(JSON.parse(memory.get('haru-yeoyu-v1')).expenses.length,0);});
test('고정비 납부/취소 후 상태 갱신',()=>{load(base());click('pay','rent');assert.equal(state().fixed[0].paid,true);assert.ok(html().includes('550,000원'));assert.equal(B.calculate(state(),'2026-11-17').daily,25000);click('pay','rent');assert.equal(state().fixed[0].paid,false);});
test('예비비 필요 및 적용 후 하루 금액 변화',()=>{const s=base();s.expenses.push({id:'e2',category:'other',amount:420000,date:'2026-11-17',created:2});load(s);assert.ok(html().includes('예비비에서 가져오기'));assert.ok(html().includes('70,000원'));const p=B.plan(s);assert.equal(p.reserve,70000);assert.equal(p.shortfall,0);click('apply-plan');assert.equal(state().reserve,30000);assert.equal(B.calculate(state(),'2026-11-17').daily,0);assert.equal(B.plan(state()).total,0);});
test('부족 상태에서는 전체 예산 수정 안내 및 적용 차단',()=>{const s=base();s.expenses.push({id:'e2',category:'other',amount:600000,date:'2026-11-17',created:2});load(s);assert.ok(html().includes('전체 예산이 부족해요'));assert.ok(html().includes('150,000원'));assert.ok(!html().includes('제안대로 조정하기'));const before=state();click('apply-plan');assert.deepEqual(state(),before);});
test('예비비 수동 이동 후 하루 금액 자동 갱신',()=>{const s=base();s.expenses=[];load(s);click('reserve');node('#reserve-amount').value='50000';node('#reserve-category').value='food';node('#reserve-form').onsubmit({preventDefault(){}});assert.equal(state().reserve,50000);assert.equal(state().categories[0].budget,250000);assert.ok(html().includes('50,000원'));assert.equal(B.calculate(state(),'2026-11-17').available,650000);});
test('다음 날 이동 시 하루 예산 자동 재계산',()=>{load(base());click('next-day');assert.equal(state().testDate,'2026-11-18');assert.equal(B.calculate(state(),state().testDate).days,13);assert.ok(html().includes('26,923'));});
test('정상·빠른소비·소진 상태 안내',()=>{const s=base();s.expenses=[];load(s);assert.ok(html().includes('현재 예산 안에서 잘 쓰고 있어요'));s.categories=[{id:'food',name:'식비',budget:600000}];s.expenses=[{id:'e1',category:'food',amount:500000,date:'2026-11-17',created:1}];load(s);assert.ok(html().includes('조금 아껴 써요'));s.expenses[0].amount=600000;load(s);assert.ok(html().includes('생활비를 모두 사용했어요'));});
test('사용자 입력 문자열 안전 출력',()=>{const s=base();s.categories[0].name='<img src=x onerror=alert(1)>';load(s);assert.ok(!html().includes('<img src=x'));assert.ok(html().includes('&lt;img'));});
test('홈 로고 클릭 동작',()=>{run('tab="fixed";render()');node('.brand').click({preventDefault(){}});assert.equal(run('tab'),'home');});
test('재시작 시 브라우저 저장된 기록 복원',()=>{load(base());run('save();');const next={...sandbox};vm.createContext(next);vm.runInContext(core,next);vm.runInContext(app,next);assert.equal(vm.runInContext('state.expenses[0].amount',next),250000);});
test('100개 무작위 초과 조합에서 예산 보존·음수 방지',()=>{for(let i=0;i<100;i++){const s=base();s.expenses=[{category:'food',amount:200000+i*1000},{category:'other',amount:400000-i*500}];const p=B.plan(s);if(!p.total||p.shortfall)continue;const next=B.applyPlan(s);assert.ok(next.reserve>=0);assert.ok(next.categories.every(x=>x.budget>=0));assert.equal(next.categories.reduce((a,x)=>a+x.budget,0)+next.reserve+300000,1000000);assert.equal(B.plan(next).total,0);}});

test('모든 탭에 남은 생활비와 남은 일수의 하루 계산식 표시',()=>{load(base());for(const tab of ['home','records','budget','fixed']){run('tab='+JSON.stringify(tab)+';render()');assert.ok(html().includes('하루 사용 가능 금액'),tab);assert.ok(html().includes('남은 생활비 350,000원 ÷ 남은 14일 = 25,000원'),tab);}});
test('기간 종료 또는 생활비 부족 시 잘못된 나눗셈 대신 0원 안내',()=>{const s=base();s.testDate='2026-12-01';load(s);assert.ok(html().includes('설정한 기간이 끝나'));assert.ok(!html().includes('÷ 남은 0일'));s.testDate='2026-11-17';s.expenses[0].amount=800000;load(s);assert.ok(html().includes('남은 생활비가 없어'));assert.ok(!html().includes('NaN'));assert.ok(!html().includes('Infinity'));});
test('한달채움 이름과 집 안의 네잎클로버 로고',()=>{const index=fs.readFileSync(new URL('index.html',source),'utf8');assert.ok(index.includes('한달채움'));assert.ok(!index.includes('하루여유'));assert.ok(index.includes('집 안의 네잎클로버'));assert.equal((index.match(/rotate\(/g)||[]).length,3);});

test('저장 데이터의 날짜·금액·중복 ID·분야 연결·합계 검증',()=>{
 assert.ok(B.validState(base()));
 for(const mutate of [s=>s.start='2026-02-30',s=>s.end='invalid',s=>s.total='1000000',s=>s.reserve=-1,s=>s.reserve=0.5,s=>s.categories[0].budget=NaN,s=>s.categories.push({...s.categories[0]}),s=>s.expenses[0].category='missing',s=>s.expenses[0].amount=-10,s=>s.expenses[0].date='2026-12-01',s=>s.categories[0].id='" onclick="alert(1)',s=>s.fixed[0]=null,s=>s.expenses[0].created=null]){const s=base();mutate(s);assert.equal(B.validState(s),false);}
 assert.equal(B.validDate('2024-02-29'),true);assert.equal(B.validDate('2026-02-29'),false);
});
test('잘못된 지출 입력이 기록과 저장소를 변경하지 않음',()=>{
 load(base());const before=state(),stored=memory.get('haru-yeoyu-v1');
 for(const amount of [-1,0,0.5,NaN,Infinity,1000000001]){submitExpense(amount);assert.deepEqual(state(),before);}
 submitExpense(100,'missing');assert.deepEqual(state(),before);
 run('expense()');node('#expense-amount').value='100';node('#expense-cat').value='food';node('#expense-date').value='2026-02-30';node('#expense-form').onsubmit({preventDefault(){}});assert.deepEqual(state(),before);assert.equal(memory.get('haru-yeoyu-v1'),stored);click('close');
});
test('잘못된 예비비 이동이 금액을 손상시키지 않음',()=>{
 load(base());const before=state();for(const amount of ['NaN','Infinity','0.5','-1','100001']){click('reserve');node('#reserve-amount').value=amount;node('#reserve-category').value='food';node('#reserve-form').onsubmit({preventDefault(){}});assert.deepEqual(state(),before);}node('#reserve-amount').value='100';node('#reserve-category').value='missing';node('#reserve-form').onsubmit({preventDefault(){}});assert.deepEqual(state(),before);click('close');
});
test('잘못된 저장 데이터와 깨진 JSON에서 앱이 멈추지 않고 원본 유지',()=>{
 const saved=memory.get('haru-yeoyu-v1');
 for(const raw of ['{broken',JSON.stringify({...base(),start:'bad'}),JSON.stringify({...base(),categories:[null]}),'false']){memory.set('haru-yeoyu-v1',raw);const next={...sandbox};vm.createContext(next);vm.runInContext(core,next);vm.runInContext(app,next);assert.equal(vm.runInContext('state',next),null);assert.ok(html().includes('기존 원본 백업'));assert.equal(memory.get('haru-yeoyu-v1'),raw);}memory.set('haru-yeoyu-v1',saved);load(base());
});
test('모달 바깥 버튼이 입력 중인 화면을 교체하지 않음',()=>{load(base());run('expense()');const before=node('#modal').innerHTML;node('#modal').contains=()=>false;click('settings');assert.equal(node('#modal').innerHTML,before);node('#modal').contains=()=>true;click('close');});
test('입력 창을 닫는 즉시 변경된 기준일이 반영됨',()=>{load(base());run('renderedDate="2026-11-16";expense();state.testDate="2026-11-18";close();');assert.equal(run('renderedDate'),'2026-11-18');assert.ok(html().includes('26,923'));});
test('예산 설정에서 음수·소수 금액 차단 및 올바른 예산 저장',()=>{
 const s=base();load(s);
 const row=(x,kind)=>({dataset:{id:x.id},querySelector(selector){const fields=kind==='cat'?{'.cat-name':x.name,'.cat-budget':x.budget}:{'.fixed-name':x.name,'.fixed-amount':x.amount,'.fixed-memo':x.memo};return selector==='.fixed-paid'?{checked:x.paid}:{value:String(fields[selector])};}});
 const rows=s.categories.map(x=>row(x,'cat')),fixed=s.fixed.map(x=>row(x,'fixed'));
 node('#modal').querySelectorAll=selector=>selector==='.budget-line'?rows:selector==='.fixed-line'?fixed:selector==='.fixed-amount'?[{value:'300000'}]:selector==='.cat-budget'?s.categories.map(x=>({value:String(x.budget)})):[];
 run('settings()');for(const [id,value] of [['#start',s.start],['#end',s.end],['#total','1000000'],['#reserve','100000']])node(id).value=value;
 const before=state();node('#reserve').value='-1';node('#settings-form').onsubmit({preventDefault(){}});assert.deepEqual(state(),before);node('#reserve').value='100000.5';node('#settings-form').onsubmit({preventDefault(){}});assert.deepEqual(state(),before);
 node('#reserve').value='100000';node('#settings-form').onsubmit({preventDefault(){}});assert.deepEqual(state(),before);assert.equal(node('#modal').open,false);assert.ok(B.validState(state()));
});
test('빈 저장소 및 접근 불가 저장소에서 초기 화면과 안내 표시',()=>{
 const saved=memory.get('haru-yeoyu-v1');memory.delete('haru-yeoyu-v1');const fresh={...sandbox};vm.createContext(fresh);vm.runInContext(core,fresh);vm.runInContext(app,fresh);assert.ok(html().includes('나의 첫 예산 만들기'));assert.ok(!html().includes('기존 원본 백업'));
 const blocked={...sandbox,localStorage:{getItem(){throw Error('denied');}}};vm.createContext(blocked);vm.runInContext(core,blocked);vm.runInContext(app,blocked);assert.ok(html().includes('저장소에 접근할 수 없어요'));memory.set('haru-yeoyu-v1',saved);
});
test('단일 HTML이 검증한 분리 소스와 일치',()=>{const bundled=fs.readFileSync(new URL('../한달채움.html',import.meta.url),'utf8');const scripts=[...bundled.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(x=>x[1]);assert.equal(scripts.length,2);assert.equal(scripts[0],core);assert.equal(scripts[1],app);});

export const results={passed:checks.length,checks};
console.log(JSON.stringify(results,null,2));

