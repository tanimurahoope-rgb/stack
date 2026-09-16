const FUNDS=[
{name:'eMAXIS Slim 全世界株式（オール・カントリー）',weight:.60,role:'コア｜世界株式へ広く分散'},
{name:'eMAXIS Slim 米国株式（S&P500）',weight:.25,role:'成長枠｜米国大型株を上乗せ'},
{name:'eMAXIS Slim バランス（8資産均等型）',weight:.15,role:'安定化｜株式・債券・REITへ分散'}];
export default async function handler(req,res){const budget=Math.max(0,Number(req.query.budget||0));let used=0;const plan=FUNDS.map((f,i)=>{const amount=i===FUNDS.length-1?budget-used:Math.floor(budget*f.weight/100)*100;used+=amount;return{...f,amount}});res.setHeader('Cache-Control','s-maxage=3600, stale-while-revalidate=86400');res.json({ok:true,source:'PayPay銀行取扱確認済みファンドを使うSTACK標準モデル',budget,plan,note:'全世界株をコア、S&P500を成長枠、8資産均等型を値動き分散枠として組み合わせた長期積立モデルです。将来の利益を保証するものではありません。'})}
