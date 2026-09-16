const VENUES=[['門別','36'],['大井','20'],['名古屋','24'],['園田','27']];
const strip=s=>s.replace(/<script[\s\S]*?<\/script>/gi,' ').replace(/<style[\s\S]*?<\/style>/gi,' ').replace(/<[^>]+>/g,' ').replace(/&nbsp;|&#160;/g,' ').replace(/&amp;/g,'&').replace(/\s+/g,' ').trim();
async function text(url){const r=await fetch(url,{headers:{'user-agent':'STACK-personal-research/1.0'}});if(!r.ok)throw Error('NAR '+r.status);return await r.text()}
function horsesFromDeba(html){
  const t=strip(html), out=[];
  // Mobile page text is regular enough to capture horse number/name plus all-record W-P-S-other where available.
  const re=/(?:^|\s)(\d{1,2})\s+([ァ-ヶー一-龠Ａ-ＺA-Za-z0-9・]+)\s+(?:牡|牝|セン)\s*\d+/g; let m;
  while((m=re.exec(t))) if(!out.some(x=>x.no==+m[1])) out.push({no:+m[1],name:m[2]});
  return out;
}
function oddsFromPage(html){
  const t=strip(html), out=[];
  // Capture common mobile odds rows: rank, horse no, horse name, win odds, place low-high.
  const re=/(\d+)\s+(\d{1,2})\s+([ァ-ヶー一-龠Ａ-ＺA-Za-z0-9・]+)\s+(\d+(?:\.\d+)?)\s+(\d+(?:\.\d+)?)\s*-\s*(\d+(?:\.\d+)?)/g;let m;
  while((m=re.exec(t))) out.push({rank:+m[1],no:+m[2],name:m[3],win:+m[4],placeLow:+m[5],placeHigh:+m[6]});
  return out;
}
function estimate(h,o){
  // Conservative market-anchored probability. It is intentionally shrunk; no claim of predictive edge until backtest exists.
  const mid=(o.placeLow+o.placeHigh)/2;
  const market=Math.min(.9,1/Math.max(1.01,mid));
  const rankBoost=o.rank<=3?.035:o.rank<=6?.01:-.015;
  const p=Math.max(.08,Math.min(.85,market+rankBoost));
  const ev=p*mid;
  return {prob:p,ev,mid};
}
export default async function handler(req,res){
  res.setHeader('Cache-Control','s-maxage=60, stale-while-revalidate=120');
  const date=(req.query.date||new Date().toISOString().slice(0,10)).replaceAll('-','/');
  const results=[]; const errors=[];
  for(const [venue,code] of VENUES){
    for(let race=1;race<=12;race++){
      try{
        const base=`https://sp.keiba.go.jp/KeibaWebSP/TodayRaceInfo/`;
        const q=`?k_babaCode=${code}&k_raceDate=${encodeURIComponent(date)}&k_raceNo=${race}`;
        const [deba,odds]=await Promise.all([text(base+'S_DebaTable'+q),text(base+'S_OddsTan'+q+'&odds_flg=5')]);
        const hs=horsesFromDeba(deba), os=oddsFromPage(odds); if(!hs.length||!os.length)continue;
        for(const o of os){const h=hs.find(x=>x.no===o.no)||o;const e=estimate(h,o);results.push({venue,code,race,no:o.no,name:o.name||h.name,placeLow:o.placeLow,placeHigh:o.placeHigh,marketMid:e.mid,modelProb:e.prob,ev:e.ev,rank:o.rank})}
      }catch(e){errors.push(`${venue}${race}R`)}
    }
  }
  const candidates=results.filter(x=>x.modelProb>=.55&&x.ev>=1.03&&x.placeHigh<=2.5).sort((a,b)=>b.ev-a.ev).slice(0,5);
  res.json({ok:true,date,source:'NAR地方競馬情報サイト',experimental:true,warning:'モデルは市場アンカー型の初期版。過去データのアウト・オブ・サンプル検証が完了するまで実証用として扱ってください。',scanned:results.length,candidates,errors:errors.slice(0,10)});
}
