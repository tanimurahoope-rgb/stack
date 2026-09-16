const json=(res,c,o)=>res.status(c).json(o);
export default async function handler(req,res){
res.setHeader("Cache-Control","no-store");
const kind=String(req.query.kind||""),symbol=String(req.query.symbol||"").trim();
if(!symbol)return json(res,400,{ok:false,message:"symbol required"});
try{
if(kind==="crypto"){
 const r=await fetch("https://api.coingecko.com/api/v3/simple/price?ids="+encodeURIComponent(symbol)+"&vs_currencies=jpy&include_24hr_change=true");
 const j=await r.json(),x=j[symbol];if(!x)throw new Error("CoinGeckoで銘柄が見つかりません");
 return json(res,200,{ok:true,price:x.jpy,currency:"JPY",change24:x.jpy_24h_change,source:"CoinGecko"});
}
if(kind==="stock"||kind==="etf"){
 const key=process.env.ALPHA_VANTAGE_API_KEY;if(!key)throw new Error("ALPHA_VANTAGE_API_KEY 未設定");
 const [q,fx]=await Promise.all([
 fetch("https://www.alphavantage.co/query?function=GLOBAL_QUOTE&symbol="+encodeURIComponent(symbol)+"&apikey="+key).then(r=>r.json()),
 fetch("https://api.frankfurter.app/latest?from=USD&to=JPY").then(r=>r.json())
 ]);
 const z=q["Global Quote"]||{},usd=Number(z["05. price"]||0);if(!usd)throw new Error("株価を取得できません");
 const rate=Number(fx.rates?.JPY||0);return json(res,200,{ok:true,price:usd*rate,priceNative:usd,currency:"JPY",fx:rate,source:"Alpha Vantage"});
}
return json(res,400,{ok:false,message:"この資産タイプは自動時価未対応"});
}catch(e){return json(res,502,{ok:false,message:e.message})}}
