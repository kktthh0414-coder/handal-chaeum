(function(root){
const day=s=>Math.floor(Date.parse(s+'T00:00:00Z')/86400000);
const validDate=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(day(s))&&new Date(day(s)*86400000).toISOString().slice(0,10)===s;
const money=(n,min=0)=>Number.isSafeInteger(n)&&n>=min&&n<=1000000000;
function validState(s){
 if(!s||typeof s!=='object'||!validDate(s.start)||!validDate(s.end)||s.end<s.start||!money(s.total,1)||!money(s.reserve)||s.testDate!==undefined&&!validDate(s.testDate))return false;
 if(!['categories','fixed','expenses'].every(k=>Array.isArray(s[k]))||!s.categories.length)return false;
 const ids=xs=>xs.every(x=>x&&typeof x.id==='string'&&/^[\w-]+$/.test(x.id))&&new Set(xs.map(x=>x.id)).size===xs.length;
 const name=x=>typeof x.name==='string'&&x.name.trim().length>0&&x.name.length<=30;
 const memo=x=>x.memo===undefined||typeof x.memo==='string'&&x.memo.length<=120;
 if(!['categories','fixed','expenses'].every(k=>ids(s[k])))return false;
 if(!s.categories.every(x=>name(x)&&money(x.budget))||new Set(s.categories.map(x=>x.name.trim())).size!==s.categories.length)return false;
 if(!s.fixed.every(x=>name(x)&&money(x.amount)&&typeof x.paid==='boolean'&&memo(x)))return false;
 if(!s.expenses.every(x=>money(x.amount,1)&&validDate(x.date)&&x.date>=s.start&&x.date<=s.end&&s.categories.some(c=>c.id===x.category)&&memo(x)&&Number.isFinite(x.created)))return false;
 return s.fixed.reduce((a,x)=>a+x.amount,0)+s.reserve+s.categories.reduce((a,x)=>a+x.budget,0)===s.total;
}
function calculate(s,today){
 const start=day(s.start),end=day(s.end),now=day(today);
 const fixed=s.fixed.reduce((a,x)=>a+x.amount,0),paid=s.fixed.filter(x=>x.paid).reduce((a,x)=>a+x.amount,0);
 const variable=s.expenses.reduce((a,x)=>a+x.amount,0),available=s.total-fixed-s.reserve-variable;
 const days=now>end?0:end-Math.max(now,start)+1;
 const spent=variable+paid,usage=s.total?spent/s.total:0;
 return {fixed,paid,variable,available,days,spent,usage,remaining:s.total-spent,daily:days?Math.max(0,Math.floor(available/days)):0,ended:now>end,before:now<start};
}
function plan(s){
 const used=id=>s.expenses.filter(x=>x.category===id).reduce((a,x)=>a+x.amount,0);
 const targets=s.categories.filter(x=>used(x.id)>x.budget).map(x=>({id:x.id,name:x.name,amount:used(x.id)-x.budget}));
 let need=targets.reduce((a,x)=>a+x.amount,0);
 const donors=s.categories.map(x=>({...x,free:Math.max(0,x.budget-used(x.id))})).filter(x=>x.free>0).sort((a,b)=>b.free-a.free);
 const cuts=[];for(const x of donors){const take=Math.min(x.free,need);if(take){cuts.push({id:x.id,name:x.name,amount:take});need-=take;}}
 const reserve=Math.min(need,s.reserve);need-=reserve;
 return {targets,cuts,reserve,shortfall:need,total:targets.reduce((a,x)=>a+x.amount,0)};
}
function applyPlan(s){
 const p=plan(s);
 if(!p.total||p.shortfall)throw new Error('적용할 수 없는 조정안입니다.');
 const next=JSON.parse(JSON.stringify(s));
 p.targets.forEach(t=>next.categories.find(x=>x.id===t.id).budget+=t.amount);
 p.cuts.forEach(t=>next.categories.find(x=>x.id===t.id).budget-=t.amount);
 next.reserve-=p.reserve;
 return next;
}
root.BudgetCore={calculate,plan,applyPlan,day,validDate,money,validState};
})(globalThis);
