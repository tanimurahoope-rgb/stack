(()=>{
const KEY="stack_learning_v1";
const load=()=>{try{return JSON.parse(localStorage.getItem(KEY)||'{"predictions":[],"models":{}}')}catch{return{predictions:[],models:{}}}};
const save=x=>localStorage.setItem(KEY,JSON.stringify(x));
function id(){return "pred_"+Date.now()+"_"+Math.random().toString(36).slice(2,8)}
function record(engine,subject,prediction,input={}){
 const d=load(),p={id:id(),engine,subject,prediction,input,modelVersion:"1.0",createdAt:new Date().toISOString(),status:"OPEN"};
 d.predictions.push(p);save(d);return p;
}
function close(p,outcome,score){
 const d=load(),x=d.predictions.find(v=>v.id===p.id);if(!x)return;x.status="CLOSED";x.outcome=outcome;x.score=score;x.closedAt=new Date().toISOString();save(d)
}
async function observe(){
 const d=load(),open=d.predictions.filter(x=>x.status==="OPEN"),now=Date.now();
 for(const p of open){
  const age=(now-new Date(p.createdAt).getTime())/3600000;
  try{
   if(p.engine==="trade"&&age>=24&&p.subject){
    const r=await fetch(`/api/observe?engine=trade&symbol=${encodeURIComponent(p.subject)}&t=${Date.now()}`),j=await r.json();if(!r.ok||!j.ok)continue;
    const entry=Number(p.prediction.entry||0),ret=entry?j.price/entry-1:0;close(p,{price:j.price,observedAt:j.observedAt},{return:ret,win:ret>0});
   }else if(p.engine==="crypto"&&age>=24&&p.subject){
    const r=await fetch(`/api/observe?engine=crypto&symbol=${encodeURIComponent(p.subject)}&t=${Date.now()}`),j=await r.json();if(!r.ok||!j.ok)continue;
    const entry=Number(p.prediction.price||0),ret=entry?j.price/entry-1:0;close(p,{price:j.price,observedAt:j.observedAt},{return:ret,win:ret>0});
   }
  }catch{}
 }
 summarize();
}
function summarize(){
 const d=load(),closed=d.predictions.filter(x=>x.status==="CLOSED");
 const by={};closed.forEach(x=>{(by[x.engine]??=[]).push(x)});
 d.models={};
 Object.entries(by).forEach(([k,a])=>{const wins=a.filter(x=>x.score?.win).length,rets=a.map(x=>Number(x.score?.return||0));d.models[k]={samples:a.length,winRate:a.length?wins/a.length:0,avgReturn:rets.length?rets.reduce((u,v)=>u+v,0)/rets.length:0,lastUpdated:new Date().toISOString()}});
 save(d);
 const e=document.querySelector("#learningSummary");if(e){const rows=Object.entries(d.models);e.innerHTML=rows.length?rows.map(([k,v])=>`${k.toUpperCase()}：${v.samples}件 / 勝率 ${(v.winRate*100).toFixed(1)}% / 平均 ${(v.avgReturn*100).toFixed(2)}%`).join("<br>"):"提案と結果を自動蓄積中。サンプルが増えると成績を表示します。"}
}
window.StackLearning={record,observe,summarize,data:load};
setTimeout(observe,1200);summarize();
})();