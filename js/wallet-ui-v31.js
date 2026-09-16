(()=>{
const $=s=>document.querySelector(s),yen=n=>"¥"+Math.round(Number(n||0)).toLocaleString("ja-JP");
let last=null;
const b=$("#mwCalc"),out=$("#mwResult");if(!b||!out)return;
b.onclick=async()=>{
 const kind=$("#mwKind").value,symbol=$("#mwSymbol").value.trim(),qty=Number($("#mwQty").value||0),cost=Number($("#mwCost").value||0);
 if(!symbol||qty<=0){out.innerHTML="<b>銘柄と保有数量を入力してください。</b>";return}
 out.innerHTML="時価取得中…";
 try{
  const j=await StackMarketWallet.value(kind,symbol,qty),p=j.value-cost;
  last={kind,symbol,qty,cost,price:j.price,value:j.value,source:j.source};
  out.innerHTML=`<div class="position-row"><span>現在価値</span><strong>${yen(j.value)}</strong></div>
  <div class="position-row"><span>1単位価格</span><strong>${yen(j.price)}</strong></div>
  <div class="position-row"><span>取得総額との差</span><strong class="${p>=0?"plus":"minus"}">${p>=0?"+":""}${yen(p)}</strong></div>
  <button id="mwSave" class="btn primary">この資産をWALLETに保存</button>
  <p class="muted">${j.source}から取得。保存後はページ更新時に時価を再取得します。</p>`;
  $("#mwSave").onclick=saveMarket;
 }catch(err){out.innerHTML=`<b>取得失敗</b><p class="muted">${err.message}</p>`}
};
async function saveMarket(){
 if(!last)return;
 const name=last.kind==="crypto"?(last.symbol==="bitcoin"?"Bitcoin":last.symbol==="ethereum"?"Ethereum":last.symbol):last.symbol;
 const category=last.kind==="crypto"?"crypto":last.kind;
 const row={name,category,balance:last.value,as_of_date:new Date().toISOString().slice(0,10),mode:"market",symbol:last.symbol,quantity:last.qty,cost_basis:last.cost,market_value:last.value,last_price:last.price,last_market_update:new Date().toISOString()};
 try{
  await window.DB.add("wallets",row);
  out.innerHTML=`<b>WALLETへ保存しました。</b><div class="position-row"><span>${name}</span><strong>${yen(last.value)}</strong></div><p class="muted">次回から時価を自動更新します。</p>`;
  if(typeof window.stackReload==="function")await window.stackReload();
 }catch(err){out.innerHTML=`<b>保存失敗</b><p class="muted">${err.message}</p>`}
}
})();