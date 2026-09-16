(()=>{
const $=s=>document.querySelector(s),yen=n=>"¥"+Math.round(Number(n||0)).toLocaleString("ja-JP");
window.StackMarketWallet={
 async quote(kind,symbol){const r=await fetch(`/api/quote?kind=${encodeURIComponent(kind)}&symbol=${encodeURIComponent(symbol)}&t=${Date.now()}`,{cache:"no-store"});const j=await r.json();if(!r.ok||j.ok===false)throw new Error(j.message||"取得失敗");return j},
 async value(kind,symbol,qty){const q=await this.quote(kind,symbol);return {...q,value:Number(qty||0)*Number(q.price||0)}}
};
})();