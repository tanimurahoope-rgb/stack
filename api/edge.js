
function edgeStatus(postTimeJst){
  if(!postTimeJst)return {status:'WATCH',minutes:null,buyBy:null};
  const now=Date.now(), post=new Date(postTimeJst).getTime(), mins=Math.floor((post-now)/60000);
  const buyBy=new Date(post-5*60000).toISOString();
  if(mins<=0)return {status:'CLOSED',minutes:mins,buyBy};
  if(mins<=15)return {status:'FINAL',minutes:mins,buyBy};
  return {status:'WATCH',minutes:mins,buyBy};
}
const VENUES=[['門別','36'],['大井','20'],['名古屋','24'],['園田','27']];
const strip=s=>s.replace(/<script[\s\S]*?<\/script>/gi,' ').replace(/<style[\s\S]*?<\/style>/gi,' ').replace(/<[^>]+>/g,' ').replace(/&nbsp;|&#160;/g,' ').replace(/&amp;/g,'&').replace(/\s+/g,' ').trim();
async function text(url){const r=await fetch(url,{headers:{'user-agent':'Mozilla/5.0 STACK-personal-research/2.6'}});if(!r.ok)throw Error('NAR '+r.status);return await r.text()}
function odds(html){const t=strip(html),out=[];const re=/(\d{1,2})\s+([ァ-ヶー一-龠Ａ-ＺA-Za-z0-9・ー]+)\s+(\d+(?:\.\d+)?)\s+(\d+(?:\.\d+)?)\s*[-－]\s*(\d+(?:\.\d+)?)/g;let m;while((m=re.exec(t)))if(!out.some(x=>x.no===+m[1]))out.push({no:+m[1],name:m[2],win:+m[3],placeLow:+m[4],placeHigh:+m[5]});return out}
function model(o){const mid=(o.placeLow+o.placeHigh)/2;const market=Math.min(.88,1/Math.max(1.01,mid));const popularity=o.win<=3?.025:o.win<=6?.012:o.win>=20?-.015:0;const p=Math.max(.05,Math.min(.85,market+popularity));return{prob:p,ev:p*mid}}
export default async function handler(req,res){res.setHeader('Cache-Control','s-maxage=90, stale-while-revalidate=180');const date=(req.query.date||new Date().toISOString().slice(0,10)),d=date.replaceAll('-','/'),all=[],errors=[];for(const [venue,code] of VENUES){for(let race=1;race<=12;race++){try{const u=`https://www.keiba.go.jp/KeibaWeb/TodayRaceInfo/OddsTanFuku?k_babaCode=${code}&k_raceDate=${encodeURIComponent(d)}&k_raceNo=${race}`;const os=odds(await text(u));for(const o of os){const m=model(o);all.push({venue,race,...o,modelProb:m.prob,ev:m.ev})}}catch(e){errors.push(`${venue}${race}R`)}}}
 const candidates=all.filter(x=>x.modelProb>=.55&&x.ev>=1.04&&x.placeHigh<=2.8).sort((a,b)=>b.ev-a.ev).slice(0,3);res.json({ok:true,date,source:'NAR地方競馬情報サイト 単勝・複勝オッズ',scanned:all.length,candidates,reason:candidates.length?'条件通過あり':'現在の複勝オッズでは安全条件を通過する候補なし',note:'複勝100円固定の実証モデル。オッズと市場評価を自動取得して判定します。長期バックテストが未完了のため実験枠として扱います。',errors:errors.slice(0,8)});}
