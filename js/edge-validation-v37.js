(()=>{
const KEY="stack_edge_decisions_v37";
function read(){try{return JSON.parse(localStorage.getItem(KEY)||"[]")}catch{return[]}}
function save(x){localStorage.setItem(KEY,JSON.stringify(x.slice(-20000)))}
function classify(x){if(x.qualified)return"BUY";if((x.edge||0)>=.02||(x.conservativeEv||0)>=1)return"NEAR MISS";if((x.effectiveN||0)<100||(x.brainObs||0)<5000)return"REJECT";return"NO BET"}
function record(candidates,date){const a=read(),seen=new Set(a.map(x=>x.key));for(const x of candidates||[]){const d=classify(x),key=[date,x.venue,x.race,x.no,d].join("|");if(seen.has(key))continue;a.push({key,date,venue:x.venue,race:x.race,no:x.no,name:x.name,decision:d,modelProb:x.modelProb,breakEven:x.breakEven,edge:x.edge,ev:x.ev,conservativeEv:x.conservativeEv,n:x.effectiveN||0,placeLow:x.placeLow,placeHigh:x.placeHigh,status:"OPEN",createdAt:new Date().toISOString()});seen.add(key)}save(a);render()}
function group(a,d){const x=a.filter(v=>v.decision===d&&v.status==="SETTLED"),hit=x.filter(v=>v.placed).length,pay=x.reduce((n,v)=>n+(+v.payout||0),0);return{n:x.length,hitRate:x.length?hit/x.length:0,roi:x.length?pay/(x.length*100):0}}
function render(){
 const e=document.querySelector("#decisionValidation");if(!e)return;
 const a=read(),open=a.filter(x=>x.status==="OPEN").length,rows=["BUY","NEAR MISS","NO BET","REJECT"].map(d=>[d,group(a,d)]);
 e.innerHTML=`<div class="brain-summary"><strong>${a.length}</strong><span>全判定</span><strong>${open}</strong><span>結果待ち</span></div><div class="decision-table"><div class="decision-head"><span>判定</span><span>確定n</span><span>複勝率</span><span>仮想回収率</span></div>${rows.map(([d,x])=>`<div><strong>${d}</strong><span>${x.n}</span><span>${x.n?(x.hitRate*100).toFixed(1)+"%":"—"}</span><span>${x.n?(x.roi*100).toFixed(1)+"%":"—"}</span></div>`).join("")}</div><p class="muted">NO BETも、当たったかだけでなく100円買っていた場合の回収率で検証します。</p>`;
}
window.StackEdgeValidation={record,render,data:read};setTimeout(render,800);
})();