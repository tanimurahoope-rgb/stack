const json=(res,c,o)=>res.status(c).json(o);
async function alpha(symbol,key){
 const r=await fetch(`https://www.alphavantage.co/query?function=GLOBAL_QUOTE&symbol=${encodeURIComponent(symbol)}&apikey=${key}`),j=await r.json();
 const q=j["Global Quote"]||{},p=Number(q["05. price"]||0);if(!p)throw new Error("quote unavailable");return p;
}
export default async function handler(req,res){
 res.setHeader("Cache-Control","no-store");
 const key=process.env.ALPHA_VANTAGE_API_KEY;
 const engine=String(req.query.engine||""),symbol=String(req.query.symbol||"");
 try{
  if(engine==="trade"&&symbol){
   if(!key)throw new Error("ALPHA_VANTAGE_API_KEY missing");
   return json(res,200,{ok:true,engine,price:await alpha(symbol,key),observedAt:new Date().toISOString()});
  }
  if(engine==="crypto"&&symbol){
   const r=await fetch(`https://api.coingecko.com/api/v3/simple/price?ids=${encodeURIComponent(symbol)}&vs_currencies=jpy`),j=await r.json();
   return json(res,200,{ok:true,engine,price:Number(j[symbol]?.jpy||0),observedAt:new Date().toISOString()});
  }
  return json(res,400,{ok:false,message:"unsupported observation"});
 }catch(e){return json(res,502,{ok:false,message:e.message})}
}