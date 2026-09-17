(()=>{
const $=s=>document.querySelector(s),KEY="stack_fx_distortion_v38";
const read=()=>{try{return JSON.parse(localStorage.getItem(KEY)||"[]")}catch{return[]}},save=x=>localStorage.setItem(KEY,JSON.stringify(x.slice(-3000)));
function pct(x){return(Number(x||0)*100).toFixed(3)+"%"}
function renderHistory(){
 let a=read(),e=$("#fxDistHistory"),l=$("#fxDistLearning");if(e)e.innerHTML=a.length?a.slice(-8).reverse().map(x=>`<div class="position-row"><span>${x.date}｜${x.pair}</span><strong>${x.type}｜${x.score}</strong></div>`).join(""):'まだ履歴なし';
 if(l){let abnormal=a.filter(x=>Math.abs(x.z)>=1.5),extreme=a.filter(x=>Math.abs(x.z)>=2);l.innerHTML=`総観測 <b>${a.length}</b>｜異常検知 <b>${abnormal.length}</b>｜2σ以上 <b>${extreme.length}</b><br><span class="muted">今後、検知後1h/3h/6h/24hの値動きを保存して、有効な歪みだけ残します。</span>`}
}
async function run(){
 let state=$("#fxDistState");if(state)state.textContent="SCANNING";
 try{
  let r=await fetch("/api/fx-distortion?t="+Date.now(),{cache:"no-store"}),j=await r.json();if(!r.ok||!j.ok)throw Error(j.message||((j.errors||[]).map(x=>x.pair+":"+x.message).join(" / "))||"取得失敗");
  let x=j.top;if(!x)throw Error("為替データなし");
  let hasEvent=(j.news||[]).length>0,abs=Math.abs(x.z),type=x.type;
  if(hasEvent&&abs<0.5)type="UNDERREACTION";else if(abs<1.5)type="NORMAL";
  let action=abs>=2.5?"RE-ANALYZE":abs>=1.5?"WATCH":"NORMAL";
  $("#fxDistState").textContent=action;$("#fxDistScore").textContent=x.score;$("#fxZ").textContent=x.z.toFixed(2)+"σ";$("#fxDistType").textContent=type;$("#fxSamples").textContent=x.samples;
  $("#fxDistSub").textContent=`${x.pair}｜${x.asOf||""}｜FREE DAILY / NO KEY`;
  if(j.errors?.length) console.warn("FX partial errors",j.errors);
  $("#fxDistAdvice").innerHTML=`<b>${x.pair}｜${action}</b><br>現在 ${x.currentPrice}<br>本日 ${pct(x.returnToday)} / 日次平均 ${pct(x.meanDaily)}<br><b>歪み ${x.z.toFixed(2)}σ</b><br><span class="muted">${action==="NORMAL"?"重大な歪みなし。何もしない。":action==="WATCH"?"異常値を検知。まだ売買せず監視。":"強い異常値。イベント・金利・ニュースを再確認してから判断。"}</span>`;
  $("#fxDistEvents").innerHTML=(j.news||[]).slice(0,5).map(n=>`<p><b>${n.title}</b><br><span class="muted">${n.time||""}</span></p>`).join("")||"重要ニュース取得なし";
  let a=read(),date=new Date().toISOString();a.push({date,pair:x.pair,z:x.z,score:x.score,type,action,price:x.currentPrice,ret1h:x.returnToday});save(a);renderHistory();
 }catch(e){if(state)state.textContent="DATA ERROR";$("#fxDistAdvice").innerHTML=`<b>NO ACTION</b><br>${e.message}`}
}
window.StackFXDistortion={run,history:read};let b=$("#fxDistRefresh");if(b)b.onclick=run;setTimeout(run,1400);renderHistory();
})();