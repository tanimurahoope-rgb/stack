const avg=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:0;
const sd=a=>{if(a.length<2)return 0;const m=avg(a);return Math.sqrt(avg(a.map(x=>(x-m)**2)))};
async function rates(base,quote){
 const start=new Date(Date.now()-20*365.25*864e5).toISOString().slice(0,10);
 const u=`https://api.frankfurter.dev/v2/rates?from=${start}&base=${base.toLowerCase()}&quotes=${quote.toLowerCase()}`;
 const r=await fetch(u,{headers:{accept:"application/json"}});if(!r.ok)throw Error("Frankfurter "+r.status);
 const j=await r.json();return j.filter(x=>String(x.base).toUpperCase()===base&&String(x.quote).toUpperCase()===quote).sort((a,b)=>b.date.localeCompare(a.date));
}
function analyze(base,quote,rows){
 if(rows.length<100)throw Error("履歴不足");
 const rets=[];for(let i=0;i<rows.length-1;i++)rets.push(rows[i].rate/rows[i+1].rate-1);
 const current=rets[0],hist=rets.slice(1),mu=avg(hist),sigma=sd(hist),z=sigma?(current-mu)/sigma:0,abs=Math.abs(z);
 return{pair:`${base}/${quote}`,currentPrice:rows[0].rate,returnToday:current,meanDaily:mu,sigma,z,score:Math.min(100,Math.round(abs/3*100)),type:abs<1.5?"NORMAL":z>0?"OVERREACTION UP":"OVERREACTION DOWN",samples:hist.length,asOf:rows[0].date,historyStart:rows.at(-1).date,source:"Frankfurter blended central-bank rates"};
}
export default async function handler(req,res){
 res.setHeader("Cache-Control","s-maxage=1800, stale-while-revalidate=3600");
 const out=[],errors=[];for(const [a,b]of [["USD","JPY"],["EUR","USD"],["GBP","USD"]]){try{out.push(analyze(a,b,await rates(a,b)))}catch(e){errors.push({pair:`${a}/${b}`,message:e.message})}}
 const top=[...out].sort((a,b)=>b.score-a.score)[0]||null;
 res.status(out.length?200:502).json({ok:!!out.length,mode:"FREE_DAILY_NO_KEY",pairs:out,top,news:[],errors,generatedAt:new Date().toISOString()});
}