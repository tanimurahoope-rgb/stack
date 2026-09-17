(()=>{
const K="stack_historical_brain_v34",$=s=>document.querySelector(s);
const live=()=>window.StackDailyLearning?.history?.()||[];
function hist(){try{return JSON.parse(localStorage.getItem(K)||"null")}catch{return null}}
function aggregate(raw){
 let obs=0,buy=0,buyWins=0,buyRet=0,testObs=0,testWins=0;
 (raw.symbols||[]).forEach(s=>(s.rows||[]).forEach(x=>{obs++;if(x.score>=72){buy++;buyRet+=x.future.d5;if(x.future.d5>0)buyWins++}if(x.date>="2024-01-01"){testObs++;if(x.score>=72&&x.future.d5>0)testWins++}}));
 return{obs,buy,buyWinRate:buy?buyWins/buy:0,buyAvg5:buy?buyRet/buy:0,testObs,testWins};
}
async function build(force=false){
 let d=hist();if(force||!d){const r=await fetch("/api/historical-brain?t="+Date.now(),{cache:"no-store"}),j=await r.json();if(!r.ok||!j.ok)throw new Error(j.message||"historical failed");d={builtAt:new Date().toISOString(),raw:j,agg:aggregate(j)};localStorage.setItem(K,JSON.stringify(d))}
 render(d);return d;
}
function render(d=hist()){
 const l=live(),liveObs=l.reduce((n,x)=>n+(x.trade?.length||0)+(x.crypto?.length||0),0),a=d?.agg||{obs:0,buy:0,buyWinRate:0,buyAvg5:0,testObs:0};
 if($("#histObs"))$("#histObs").textContent=a.obs.toLocaleString("ja-JP");if($("#liveObs"))$("#liveObs").textContent=liveObs.toLocaleString("ja-JP");if($("#brainObs"))$("#brainObs").textContent=(a.obs+liveObs).toLocaleString("ja-JP");
 if($("#brainStatus"))$("#brainStatus").textContent=`Historical ${a.obs.toLocaleString("ja-JP")} + Live ${liveObs.toLocaleString("ja-JP")} observations`;
 if($("#validationStatus"))$("#validationStatus").textContent=a.testObs?"検証中":"準備中";
 if($("#brainTrade"))$("#brainTrade").innerHTML=`過去観測 <b>${a.obs.toLocaleString("ja-JP")}</b><br>BUY判定 <b>${a.buy.toLocaleString("ja-JP")}</b><br>BUYの5日後プラス率 <b>${(a.buyWinRate*100).toFixed(1)}%</b><br>平均5日リターン <b>${(a.buyAvg5*100).toFixed(2)}%</b>`;
 const ed=JSON.parse(localStorage.getItem("stack_edge_v3_bets")||"[]"),settled=ed.filter(x=>x.status==="SETTLED"),hits=settled.filter(x=>+x.payout>0).length,pay=settled.reduce((n,x)=>n+(+x.payout||0),0);
 if($("#brainEdge"))$("#brainEdge").innerHTML=`LIVE BET <b>${ed.length}</b><br>結果確定 <b>${settled.length}</b><br>的中率 <b>${settled.length?(hits/settled.length*100).toFixed(1):"—"}%</b><br>回収率 <b>${settled.length?(pay/(settled.length*100)*100).toFixed(1):"—"}%</b>`;
 const crypto=l.reduce((n,x)=>n+(x.crypto?.length||0),0);if($("#brainCrypto"))$("#brainCrypto").innerHTML=`日次観測 <b>${crypto}</b><br>BTC / ETH / SOLを継続追跡`;
 if($("#brainFx"))$("#brainFx").innerHTML=`EVENT ENGINEのLIVE結果を今後イベント別に集計`;
 if($("#brainQuality"))$("#brainQuality").innerHTML=`学習・検証を時系列で分離。過去の同一データで作って同一データで評価しない。<br>2024年以降の観測候補：<b>${a.testObs.toLocaleString("ja-JP")}</b>`;
}
const b=$("#brainRefresh");if(b)b.onclick=()=>build(true).catch(e=>{if($("#brainStatus"))$("#brainStatus").textContent="過去学習取得失敗："+e.message});
window.StackBrain={build,render};setTimeout(()=>build(false).catch(e=>console.warn(e)),2200);render();
})();