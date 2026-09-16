export default async function handler(req,res){
  res.setHeader('Cache-Control','s-maxage=60, stale-while-revalidate=120');
  const symbols=(req.query.symbols||'AAPL,MSFT,NVDA,AMZN,META,GOOGL,TSLA,SPY,QQQ').split(',').slice(0,12);
  const key=process.env.ALPHA_VANTAGE_API_KEY;
  if(!key) return res.status(503).json({ok:false,code:'NO_KEY',message:'Vercelの環境変数 ALPHA_VANTAGE_API_KEY を設定してください。',symbols});
  try{
    const out=[];
    for(const symbol of symbols){
      const u=`https://www.alphavantage.co/query?function=TIME_SERIES_DAILY&symbol=${encodeURIComponent(symbol)}&outputsize=compact&apikey=${key}`;
      const j=await fetch(u).then(r=>r.json());
      const ts=j['Time Series (Daily)'];
      if(!ts) continue;
      const dates=Object.keys(ts).sort().reverse();
      const rows=dates.slice(0,100).map(d=>({date:d,open:+ts[d]['1. open'],high:+ts[d]['2. high'],low:+ts[d]['3. low'],close:+ts[d]['4. close'],volume:+ts[d]['5. volume']}));
      const c=rows[0]?.close||0;
      const sma=n=>rows.slice(0,n).reduce((a,x)=>a+x.close,0)/Math.min(n,rows.length);
      const ret=n=>rows[n]?(c/rows[n].close-1):0;
      const ranges=rows.slice(0,14).map((x,i)=>{const prev=rows[i+1]?.close||x.close;return Math.max(x.high-x.low,Math.abs(x.high-prev),Math.abs(x.low-prev))});
      const atr=ranges.reduce((a,b)=>a+b,0)/Math.max(1,ranges.length);
      const avgVol=rows.slice(1,21).reduce((a,x)=>a+x.volume,0)/Math.max(1,Math.min(20,rows.length-1));
      const volRatio=avgVol?rows[0].volume/avgVol:1;
      let score=50;
      if(c>sma(20))score+=10;if(sma(20)>sma(50))score+=10;if(ret(5)>0)score+=8;if(ret(20)>0)score+=8;if(volRatio>1.2)score+=7;if(ret(5)>0.12)score-=10;if(c<sma(50))score-=12;
      score=Math.max(0,Math.min(100,score));
      out.push({symbol,price:c,score,ret5:ret(5),ret20:ret(20),sma20:sma(20),sma50:sma(50),atr,volumeRatio:volRatio,asOf:rows[0]?.date,history:rows.slice(0,30)});
    }
    out.sort((a,b)=>b.score-a.score);
    res.json({ok:true,source:'Alpha Vantage',delayed:true,data:out});
  }catch(e){res.status(500).json({ok:false,message:e.message})}
}
