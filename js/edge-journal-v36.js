(()=>{
const KEY="stack_edge_v3_bets", $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const yen=n=>"¥"+Math.round(Number(n||0)).toLocaleString("ja-JP");
let candidates=[],filter="all";
const bets=()=>{try{return JSON.parse(localStorage.getItem(KEY)||"[]")}catch{return[]}};
const save=x=>localStorage.setItem(KEY,JSON.stringify(x));
const raceDate=x=>String(x.date||x.race_date||x.boughtAt||x.bought_at||"").slice(0,10);
function normalize(x){
 const payout=Number(x.payout||0),settled=x.status==="SETTLED"||x.result==="HIT"||x.result==="MISS";
 return {...x,date:raceDate(x),race:x.race??x.race_no,no:x.no??x.runner_no,name:x.name??x.runner_name??"",boughtAt:x.boughtAt||x.bought_at||new Date().toISOString(),status:settled?"SETTLED":"BOUGHT",result:settled?(payout>0?"HIT":"MISS"):"OPEN",payout};
}
function migrate(){const a=bets().map(normalize);save(a);return a}
function stats(a){
 const settled=a.filter(x=>x.status==="SETTLED"),hits=settled.filter(x=>x.payout>0),stake=a.length*100,pay=settled.reduce((n,x)=>n+x.payout,0),profit=pay-stake;
 if($("#edgeBetCount"))$("#edgeBetCount").textContent=a.length;
 if($("#edgeHits"))$("#edgeHits").textContent=hits.length;
 if($("#edgeHitRate"))$("#edgeHitRate").textContent=settled.length?(hits.length/settled.length*100).toFixed(1)+"%":"—";
 if($("#edgeRoi"))$("#edgeRoi").textContent=stake?(pay/stake*100).toFixed(1)+"%":"—";
 if($("#edgeProfit")){$("#edgeProfit").textContent=(profit>=0?"+":"")+yen(profit);$("#edgeProfit").className=profit>=0?"plus":"minus"}
}
function journal(){
 const root=$("#myBetsJournal");if(!root)return;let a=migrate().sort((x,y)=>(y.date||"").localeCompare(x.date||"")||new Date(y.boughtAt)-new Date(x.boughtAt));stats(a);
 if(filter==="open")a=a.filter(x=>x.result==="OPEN");if(filter==="hit")a=a.filter(x=>x.result==="HIT");if(filter==="miss")a=a.filter(x=>x.result==="MISS");
 if(!a.length){root.innerHTML='<div class="empty">該当するBETはありません。</div>';return}
 const groups={};a.forEach(x=>(groups[x.date||"日付不明"]??=[]).push(x));
 root.innerHTML=Object.entries(groups).map(([date,rows])=>`<section class="bet-day"><div class="bet-day-head"><strong>${date}</strong><span>${rows.length} BET</span></div>${rows.map(x=>{const all=migrate(),i=all.findIndex(v=>v.boughtAt===x.boughtAt&&v.venue===x.venue&&String(v.race)===String(x.race)&&String(v.no)===String(x.no));const badge=x.result==="HIT"?'<span class="result-badge hit">的中</span>':x.result==="MISS"?'<span class="result-badge miss">ハズレ</span>':'<span class="result-badge open">結果待ち</span>';return `<article class="bet-row"><div class="bet-main"><div>${badge}<strong>${esc(x.venue)} ${x.race}R #${x.no} ${esc(x.name)}</strong></div><div class="muted">複勝100円｜購入時EV ${Number(x.ev||x.expected_value||0).toFixed(2)}｜推定 ${(Number(x.modelProb||x.model_probability||0)*100).toFixed(1)}%</div></div><div class="bet-outcome">${x.result==="OPEN"?`<button class="btn hit-btn" data-hit="${i}">的中</button><button class="btn miss-btn" data-miss="${i}">ハズレ</button>`:`<strong>${x.result==="HIT"?"払戻 "+yen(x.payout):"−¥100"}</strong><button class="text-btn" data-edit="${i}">修正</button>`}</div></article>`}).join("")}</section>`).join("");
}
async function run(){
 const e=$("#edgeEngine");if(!e)return;e.innerHTML="<b>地方競馬を自動解析中…</b>";
 try{const r=await fetch("/api/edge?t="+Date.now(),{cache:"no-store"}),j=await r.json();if(!r.ok)throw new Error(j.message||"取得失敗");candidates=(j.candidates||[]).map(x=>window.StackEdgeBrain?window.StackEdgeBrain.evaluate({...x,date:j.date}):({...x,date:j.date}));if(window.StackEdgeValidation)window.StackEdgeValidation.record(candidates,j.date);if(!candidates.length){e.innerHTML=`<div class="engine-main">NO BET</div><p class="muted">${esc(j.reason||"条件通過なし")}</p>`;return}candidates.sort((a,b)=>(Number(b.qualified)-Number(a.qualified))||(Number(b.conservativeEv||0)-Number(a.conservativeEv||0))||(Number(b.ev)-Number(a.ev)));e.innerHTML=candidates.map((x,i)=>`<div class="edge-rank"><div class="rank-no">${i+1}</div><div class="edge-main"><strong>${esc(x.venue)} ${x.race}R #${x.no} ${esc(x.name)}</strong><div class="edge-meta">推定 ${(Number(x.modelProb)*100).toFixed(1)}%｜損益分岐 ${(Number(x.breakEven||0)*100).toFixed(1)}%｜EDGE ${((Number(x.edge||0))*100).toFixed(1)}pt｜期待回収 ${(Number(x.ev)*100).toFixed(1)}%｜保守期待回収 ${(Number(x.conservativeEv||0)*100).toFixed(1)}%｜n=${Number(x.effectiveN||0)}</div></div><div class="edge-action">${x.qualified?`<button class="btn primary" data-edgebuy="${i}">BUY｜購入した</button>`:`<button class="btn secondary" disabled>NO BET｜${x.gateReason||"条件不足"}</button>`}</div></div>`).join("")}catch(err){e.innerHTML=`<div class="engine-main">NO BET</div><p class="muted">${esc(err.message)}</p>`}
}
document.addEventListener("click",ev=>{
 const buy=ev.target.closest("[data-edgebuy]");if(buy){const x=candidates[+buy.dataset.edgebuy];if(!x)return;const a=migrate();a.push(normalize({...x,boughtAt:new Date().toISOString(),status:"BOUGHT",payout:0}));save(a);journal();return}
 const hit=ev.target.closest("[data-hit]");if(hit){const i=+hit.dataset.hit,a=migrate(),v=prompt("払戻額を入力（例：180）","180");if(v===null)return;a[i].payout=Math.max(0,Number(v)||0);a[i].status="SETTLED";a[i].result=a[i].payout>0?"HIT":"MISS";save(a);journal();return}
 const miss=ev.target.closest("[data-miss]");if(miss){const i=+miss.dataset.miss,a=migrate();a[i].payout=0;a[i].status="SETTLED";a[i].result="MISS";save(a);journal();return}
 const edit=ev.target.closest("[data-edit]");if(edit){const i=+edit.dataset.edit,a=migrate();a[i].status="BOUGHT";a[i].result="OPEN";a[i].payout=0;save(a);journal();return}
 const f=ev.target.closest("[data-betfilter]");if(f){filter=f.dataset.betfilter;$$("[data-betfilter]").forEach(x=>x.classList.toggle("active",x===f));journal()}
});
window.StackEdgeV3={run,mybets:journal};journal();setTimeout(run,250);const rb=$("#edgeRefresh");if(rb)rb.onclick=run;
})();