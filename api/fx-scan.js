
const AV='https://www.alphavantage.co/query';
const json=(res,code,obj)=>res.status(code).json(obj);
async function av(params,key){
  const u=new URL(AV);Object.entries({...params,apikey:key}).forEach(([k,v])=>u.searchParams.set(k,v));
  const r=await fetch(u,{cache:'no-store'});const j=await r.json();
  if(j.Note||j.Information||j['Error Message']) throw new Error(j.Note||j.Information||j['Error Message']);
  return j;
}
function avg(a){return a.length?a.reduce((x,y)=>x+y,0)/a.length:0}
function eventRisk(now=new Date()){
  // Conservative recurring macro calendar guardrails. Exact releases are supplemented by NEWS_SENTIMENT.
  const d=now.getUTCDay(), hour=now.getUTCHours();
  const windows=[];
  // FOMC/CPI/NFP exact dates vary; we do not invent them. This only marks common US release hours as caution windows.
  if([2,3,4,5].includes(d) && hour>=12 && hour<=15) windows.push('米国主要指標が集中しやすい時間帯');
  return windows;
}
export default async function handler(req,res){
  res.setHeader('Cache-Control','no-store');
  const key=process.env.ALPHA_VANTAGE_API_KEY;
  if(!key)return json(res,500,{ok:false,message:'ALPHA_VANTAGE_API_KEY が未設定です'});
  const budget=Math.max(0,Number(req.query.budget||20000)), risk=Math.max(0,Number(req.query.risk||200));
  try{
    const [fx,news]=await Promise.all([
      av({function:'FX_DAILY',from_symbol:'USD',to_symbol:'JPY',outputsize:'compact'},key),
      av({function:'NEWS_SENTIMENT',topics:'economy_monetary,economy_macro',limit:'50',sort:'LATEST'},key).catch(()=>({feed:[]}))
    ]);
    const ts=fx['Time Series FX (Daily)'];if(!ts)throw new Error('USD/JPYの日足データを取得できません');
    const rows=Object.entries(ts).map(([date,x])=>({date,open:+x['1. open'],high:+x['2. high'],low:+x['3. low'],close:+x['4. close']})).sort((a,b)=>b.date.localeCompare(a.date));
    const cur=rows[0], sma5=avg(rows.slice(0,5).map(x=>x.close)), sma20=avg(rows.slice(0,20).map(x=>x.close));
    const atr=avg(rows.slice(0,14).map((x,i)=>{const pc=rows[i+1]?.close||x.close;return Math.max(x.high-x.low,Math.abs(x.high-pc),Math.abs(x.low-pc))}));
    const ret5=rows[5]?cur.close/rows[5].close-1:0, ret20=rows[20]?cur.close/rows[20].close-1:0;
    let score=50;if(cur.close>sma5)score+=8;if(sma5>sma20)score+=12;if(ret5>0)score+=8;if(ret20>0)score+=8;
    if(cur.close<sma20)score-=15;if(Math.abs(ret5)>.035)score-=8;
    const recent=(news.feed||[]).slice(0,8).map(x=>({title:x.title,time:x.time_published,url:x.url,summary:x.summary||''}));
    const guard=eventRisk();
    // News sentiment is context only; it is never treated as deterministic direction.
    let action='NO TRADE',dir=null;
    if(!guard.length && score>=72) {action='候補';dir='LONG'}
    else if(!guard.length && score<=32) {action='候補';dir='SHORT'}
    const stopDist=Math.max(atr*.8,cur.close*.0025);
    const entry=cur.close, stop=dir==='LONG'?entry-stopDist:dir==='SHORT'?entry+stopDist:null;
    const take=dir==='LONG'?entry+stopDist*1.8:dir==='SHORT'?entry-stopDist*1.8:null;
    // Position size expressed as notional JPY equivalent. Cap at budget; risk calculation is indicative until broker lot rules are connected.
    const riskPct=stopDist/entry;
    const notional=dir?Math.min(budget,riskPct?risk/riskPct:0):0;
    const exit=new Date(Date.now()+6*60*60*1000).toISOString();
    return json(res,200,{ok:true,pair:'USD/JPY',asOf:cur.date,current:cur.close,score,ret5,ret20,atr,guard,news:recent,
      advice:{action,direction:dir,notional:Math.round(notional),maxLoss:risk,entry,stop,take,timeExit:exit},
      note:'日足トレンド＋ボラティリティ＋マクロニュース文脈で判定。重要イベント時間帯は新規ENTRYを抑制します。'});
  }catch(e){return json(res,502,{ok:false,message:e.message})}
}
