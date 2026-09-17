async function cg(){
 const u="https://api.coingecko.com/api/v3/coins/markets?vs_currency=jpy&ids=bitcoin,ethereum,solana&price_change_percentage=24h,7d";
 const r=await fetch(u,{headers:{accept:"application/json"}});if(!r.ok)throw Error("CoinGecko "+r.status);
 const j=await r.json();if(!Array.isArray(j)||!j.length)throw Error("CoinGecko empty");return j;
}
async function alpha(){
 const key=process.env.ALPHA_VANTAGE_API_KEY;if(!key)throw Error("no fallback key");
 const ids=[["bitcoin","BTC"],["ethereum","ETH"],["solana","SOL"]],out=[];
 for(const [id,s]of ids){const u=`https://www.alphavantage.co/query?function=CURRENCY_EXCHANGE_RATE&from_currency=${s}&to_currency=JPY&apikey=${key}`,r=await fetch(u),j=await r.json(),q=j["Realtime Currency Exchange Rate"]||{},p=+q["5. Exchange Rate"];if(p)out.push({id,symbol:s.toLowerCase(),name:s,current_price:p,price_change_percentage_24h:null})}
 if(!out.length)throw Error("crypto fallback failed");return out;
}
export default async function handler(req,res){
 res.setHeader("Cache-Control","s-maxage=180, stale-while-revalidate=900");
 try{let data,source;try{data=await cg();source="CoinGecko Public"}catch(e){data=await alpha();source="Alpha Vantage fallback"}return res.json({ok:true,source,data})}
 catch(e){return res.status(502).json({ok:false,message:e.message})}
}