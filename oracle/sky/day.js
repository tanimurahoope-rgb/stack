'use strict';
const A = globalThis.Astronomy;
const el = id => document.getElementById(id);
const bodies = {Sun:'太陽', Moon:'月', Mercury:'水星', Venus:'金星', Mars:'火星', Jupiter:'木星', Saturn:'土星', Uranus:'天王星', Neptune:'海王星'};
const themes = {
  Moon:['気持ちを確かめる','予定を一つ決める前に、今どう感じているかを短く書いてみる。'],
  Mercury:['言葉を交わす','気になっていた相手に質問を一つして、その答えを最後まで聞いてみる。'],
  Venus:['好きなものに時間を使う','好きで続けていることを一つ選び、今日はそこに時間を取ってみる。'],
  Mars:['最初の一歩を決める','後回しにしてきたことを一つ選び、最初の10分だけ手を付けてみる。'],
  Jupiter:['経験から学ぶ','最近うまくいったことを一つ振り返り、次に試せる形にしてみる。'],
  Saturn:['習慣を整える','続けたい習慣を一つ選び、明日もできる小ささに整えてみる。']
};
const aspects = [[0,'合'],[60,'セクスタイル'],[90,'スクエア'],[120,'トライン'],[180,'オポジション']];
const observer = A && new A.Observer(35.68,139.76,0);
function jstDay(){return new Date(Date.now()+9*3600000).toISOString().slice(0,10);}
function noon(day){return new Date(day+'T12:00:00+09:00');}
function longitude(body,time){return A.Ecliptic(A.GeoVector(body,time,true)).elon;}
function stored(k){try{return localStorage.getItem(k);}catch{return null;}}
function persist(k,v){try{localStorage.setItem(k,v);return true;}catch{return false;}}
function update(){
  if(!A){el('moon').textContent='天体計算を読み込めませんでした。再読み込みしてください。';return;}
  const time=noon(el('day').value);
  if(!Number.isFinite(+time))return;
  const angles={};
  el('sky').replaceChildren();
  for(const [body,name] of Object.entries(bodies)){
    const angle=angles[body]=longitude(body,time);
    const eq=A.Equator(body,time,observer,true,true);
    const horizon=A.Horizon(time,observer,eq.ra,eq.dec,'normal');
    const tr=el('sky').insertRow();
    for(const value of [name,angle.toFixed(1)+'°',horizon.altitude.toFixed(1)+'°'])tr.insertCell().textContent=value;
  }
  const phase=A.MoonPhase(time);
  const lit=A.Illumination('Moon',time).phase_fraction;
  el('moon').textContent='月の照らされている割合 '+(lit*100).toFixed(1)+'% ｜ '+(phase<180?'満ちていく月':'欠けていく月');
  const birth=noon(el('birth').value);
  el('theme').textContent='';el('why').textContent='';
  if(!Number.isFinite(+birth)||birth>time){el('reading').textContent='表示日以前の生年月日を入力してください。';return;}
  const natal=longitude('Sun',birth);
  let closest;
  for(const body of Object.keys(themes)){
    const distance=Math.abs(((angles[body]-natal+540)%360)-180);
    for(const [angle,label] of aspects){
      const difference=Math.abs(distance-angle);
      if(!closest||difference<closest.difference)closest={body,label,difference};
    }
  }
  if(closest.difference>5){
    el('theme').textContent='自分の予定を軸にする日';
    el('reading').textContent='設定した主要角度の5°以内に天体がありません。今日は自分で一日のテーマを選んでみてください。';return;
  }
  const [theme,reading]=themes[closest.body];
  el('theme').textContent=theme;el('reading').textContent=reading;
  el('why').textContent='占星術の解釈 ｜ 出生日の太陽と今日の'+bodies[closest.body]+'が'+closest.label+'（角度差 '+closest.difference.toFixed(1)+'°）。実際の出来事や着順を予測する確率ではありません。';
}
function entryKey(){return 'oracle.sky.day.'+el('day').value;}
function loadDay(){
  update();let entry={};try{entry=JSON.parse(stored(entryKey())||'{}')||{};}catch{}
  el('plan').value=entry.plan||'';el('actual').value=entry.actual||'';el('status').textContent='';
}
el('day').value=jstDay();el('birth').value=stored('oracle.sky.birth')||'';
el('day').onchange=loadDay;el('today').onclick=()=>{el('day').value=jstDay();loadDay();};
el('birth').onchange=()=>{persist('oracle.sky.birth',el('birth').value);update();};
el('save').onclick=()=>{el('status').textContent=persist(entryKey(),JSON.stringify({plan:el('plan').value,actual:el('actual').value}))?'保存しました':'この端末には保存できませんでした';};
loadDay();
