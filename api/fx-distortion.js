const AV="https://www.alphavantage.co/query";
const avg=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:0;
const sd=a=>{if(a.length<2)return 0;let m=avg(a);return Math.sqrt(avg(a.map(x=>(x-m)**2)))};
async function av(p,key){let u=new URL(AV);Object.entries({...p,apikey:key}).forEach(([k,v])=>u.searchParams.set(k,v));let r=await fetch(u,{cache:"no-store"}),j=await r.json();if(j.Note||j.Information||j["Error Message"])throw Error(j.Note||j.Information||j["Error Message"]);return j}
function analyze(pair,j){
 let ts=j["Time Series FX (60min)"];if(!ts)throw Error("60分足を取得できません");
 let rows=Object.entries(ts).map(([time,x])=>({time,close:+x["4. close"]})).sort((a,b)=>b.time.localeCompare(a.time));
 let rets=[];for(let i=0;i<Math.min(rows.length-1,500);i++)rets.push(rows[i].close/rows[i+1].close-1);
 let current=rets[0]||0,mu=avg(rets.slice(1)),sigma=sd(rets.slice(1)),z=sigma?(current-mu)/sigma:0;
 let abs=Math.abs(z),score=Math.min(100,Math.round(abs/3*100)),type=abs<1.5?"NORMAL":z>0?"OVERREACTION UP":"OVERREACTION DOWN";
 return{pair,currentPrice:rows[0]?.close,return1h:current,mean1h:mu,sigma,z,score,type,samples:rets.length-1,asOf:rows[0]?.time};
}
export default async function handler(req,res){
 res.setHeader("Cache-Control","no-store");let key=process.env.ALPHA_VANTAGE_API_KEY;if(!key)return res.status(500).json({ok:false,message:"ALPHA_VANTAGE_API_KEY missing"});
 let pairs=[["USD","JPY"],["EUR","USD"],["GBP","USD"]],out=[],news=[];
 for(const [a,b]of pairs){try{out.push(analyze(`${a}/${b}`,await av({function:"FX_INTRADAY",from_symbol:a,to_symbol:b,interval:"60min",outputsize:"full"},key)))}catch(e){out.push({pair:`${a}/${b}`,error:e.message})}}
 try{let n=await av({function:"NEWS_SENTIMENT",topics:"economy_monetary,economy_macro",limit:"20",sort:"LATEST"},key);news=(n.feed||[]).slice(0,8).map(x=>({title:x.title,time:x.time_published,summary:x.summary||""}))}catch{}
 let valid=out.filter(x=>!x.error).sort((a,b)=>b.score-a.score),top=valid[0]||null;
 res.json({ok:true,generatedAt:new Date().toISOString(),pairs:out,top,news,note:"歪み検出は売買命令ではなく再解析トリガー。"})
}