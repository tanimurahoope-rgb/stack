const json=(res,c,o)=>res.status(c).json(o);
async function crypto(symbol){
 try{const r=await fetch(`https://api.coingecko.com/api/v3/simple/price?ids=${encodeURIComponent(symbol)}&vs_currencies=jpy&include_24hr_change=true`,{headers:{accept:"application/json"}});if(!r.ok)throw Error("CG "+r.status);const j=await r.json(),x=j[symbol];if(!x?.jpy)throw Error("CG empty");return{price:x.jpy,change24:x.jpy_24h_change,source:"CoinGecko Public"}}catch(e){
  const key=process.env.ALPHA_VANTAGE_API_KEY,map={bitcoin:"BTC",ethereum:"ETH",solana:"SOL"},s=map[symbol];if(!key||!s)throw e;
  const j=await fetch(`https://www.alphavantage.co/query?function=CURRENCY_EXCHANGE_RATE&from_currency=${s}&to_currency=JPY&apikey=${key}`).then(r=>r.json()),q=j["Realtime Currency Exchange Rate"]||{},p=+q["5. Exchange Rate"];if(!p)throw e;return{price:p,change24:null,source:"Alpha Vantage fallback"}}
}
export default async function handler(req,res){
 res.setHeader("Cache-Control","s-maxage=120, stale-while-revalidate=600");const kind=String(req.query.kind||""),symbol=String(req.query.symbol||"").trim();if(!symbol)return json(res,400,{ok:false,message:"symbol required"});
 try{
  if(kind==="crypto"){const x=await crypto(symbol);return json(res,200,{ok:true,currency:"JPY",...x})}
  if(kind==="stock"||kind==="etf"){
   const key=process.env.ALPHA_VANTAGE_API_KEY;if(!key)throw Error("ALPHA_VANTAGE_API_KEY 未設定");
   const [q,fx]=await Promise.all([fetch(`https://www.alphavantage.co/query?function=GLOBAL_QUOTE&symbol=${encodeURIComponent(symbol)}&apikey=${key}`).then(r=>r.json()),fetch("https://api.frankfurter.dev/v2/rate/usd/jpy").then(r=>r.json())]);
   const usd=+(q["Global Quote"]||{})["05. price"],rate=+fx.rate;if(!usd||!rate)throw Error("株価または為替を取得できません");return json(res,200,{ok:true,price:usd*rate,priceNative:usd,currency:"JPY",fx:rate,source:"Alpha Vantage + Frankfurter"});
  }return json(res,400,{ok:false,message:"未対応"});
 }catch(e){return json(res,502,{ok:false,message:e.message})}
}