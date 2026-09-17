const AV="https://www.alphavantage.co/query";
const avg=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:0;
const sd=a=>{if(a.length<2)return 0;const m=avg(a);return Math.sqrt(avg(a.map(x=>(x-m)**2)))};
async function av(params,key){const u=new URL(AV);Object.entries({...params,apikey:key}).forEach(([k,v])=>u.searchParams.set(k,v));const r=await fetch(u,{cache:"no-store"}),j=await r.json();if(j.Note||j.Information||j["Error Message"])throw Error(j.Note||j.Information||j["Error Message"]);return j}
async function pair(from,to,key){
 const [hist,spot]=await Promise.all([
  av({function:"FX_DAILY",from_symbol:from,to_symbol:to,outputsize:"full"},key),
  av({function:"CURRENCY_EXCHANGE_RATE",from_currency:from,to_currency:to},key)
 ]);
 const ts=hist["Time Series FX (Daily)"];if(!ts)throw Error("FX_DAILY unavailable");
 const rows=Object.entries(ts).map(([date,x])=>({date,open:+x["1. open"],close:+x["4. close"]})).sort((a,b)=>b.date.localeCompare(a.date));
 const q=spot["Realtime Currency Exchange Rate"]||{},price=+q["5. Exchange Rate"]||rows[0]?.close||0;
 const rets=[];for(let i=0;i<Math.min(rows.length-1,5000);i++)rets.push(rows[i].close/rows[i+1].close-1);
 const mu=avg(rets.slice(1)),sigma=sd(rets.slice(1));
 const ref=rows[1]?.close||rows[0]?.open||price,current=ref?price/ref-1:0,z=sigma?(current-mu)/sigma:0,abs=Math.abs(z);
 return{pair:`${from}/${to}`,currentPrice:price,referenceClose:ref,returnToday:current,meanDaily:mu,sigma,z,score:Math.min(100,Math.round(abs/3*100)),type:abs<1.5?"NORMAL":z>0?"OVERREACTION UP":"OVERREACTION DOWN",samples:rets.length-1,asOf:q["6. Last Refreshed"]||rows[0]?.date,historyStart:rows.at(-1)?.date};
}
export default async function handler(req,res){
 res.setHeader("Cache-Control","no-store");const key=process.env.ALPHA_VANTAGE_API_KEY;if(!key)return res.status(500).json({ok:false,message:"ALPHA_VANTAGE_API_KEY missing"});
 const out=[],errors=[];for(const [a,b]of [["USD","JPY"],["EUR","USD"],["GBP","USD"]]){try{out.push(await pair(a,b,key))}catch(e){errors.push({pair:`${a}/${b}`,message:e.message})}}
 let news=[];try{const n=await av({function:"NEWS_SENTIMENT",topics:"economy_monetary,economy_macro",limit:"10",sort:"LATEST"},key);news=(n.feed||[]).slice(0,5).map(x=>({title:x.title,time:x.time_published}))}catch{}
 const top=[...out].sort((a,b)=>b.score-a.score)[0]||null;res.status(out.length?200:502).json({ok:!!out.length,mode:"FREE_DAILY",generatedAt:new Date().toISOString(),pairs:out,top,news,errors});
}