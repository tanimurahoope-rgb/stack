const content = document.querySelector('#content');
const tabs = ['TODAY','ORACLE','BRAIN','EVOLUTION','HISTORY','PERFORMANCE'];
const titles = ['今日の発走前予測','研究結果','蓄積状況','実験履歴','固定予測と確定結果','仮想運用成績'];
const fmt = n => Number(n).toLocaleString('ja-JP');
const money = n => fmt(n)+'円';
async function read(url){
  const r=await fetch(url);
  if(!r.ok) throw Error();
  return r.json();
}
let view=0, serial=0;
function line(text,style='row'){
  const el=document.createElement('div');el.className=style;el.textContent=text;content.append(el);
}
function renderReport(r){
  const h=r.holdout;
  line('学習 '+r.train_start+' – '+r.train_end+' ｜ '+fmt(r.train_n)+'レース');
  line('候補選定 '+r.selection_start+' – '+r.selection_end+' ｜ '+r.candidates.length+'候補');
  line('独立検証 '+r.test_start+' – '+r.test_end+' ｜ '+fmt(h.races)+'レース');
  line(({jockey:'騎手別',venue_frame:'競馬場・枠別',venue_jockey:'競馬場・騎手別'}[r.method])+'勝率のベイズ推定 → 3頭の順序確率。事前分布の強さ '+r.prior);
  line('全順序を等確率とした場合に対する平均対数スコア改善 '+h.mean_day_gain.toFixed(3)+'（日単位）。改善した日 '+h.positive_days+' / '+h.days);
  line('過去検証：的中 '+h.hits+'件 ／ 仮想投票 '+money(h.stake)+' ／ 払戻 '+money(h.payout)+' ／ 回収率 '+(100*h.payout/h.stake).toFixed(1)+'%');
  line('検証対象は着順と3連単払戻が一致したレース。取消・同着等を除外。各レース1点100円。');
  if(r.laboratory){
    const l=r.laboratory;
    line('時系列モデルと統合モデル','value');
    line('馬ごとの直近4走を2層ニューラルネットで学習。騎手・枠の推定と統合し、検証前に配分を固定。');
    line('構成比（時系列／騎手／枠） '+Object.values(l.weights).map(w=>Math.round(100*w)+'%').join(' ／ '));
    line('選定期間の最良単体モデル比：平均対数スコア差 '+l.gain.toFixed(3)+'、3日ブロック再標本化95%区間 '+l.interval.map(v=>v.toFixed(3)).join(' ～ '));
    line('確率シミュレーション '+fmt(l.simulations)+'回 ／ 実際の着順との一致 '+fmt(l.simulated_matches)+'回');
    line('強さに対数標準偏差0.05の変動を加えると、最有力3連単が変化する割合 '+(100*l.sensitivity_flip).toFixed(1)+'%');
    if(l.expert_disagreements!=null)line('3モデルの第一候補が分かれたレース '+fmt(l.expert_disagreements)+'件。各候補を相互評価した回数 '+fmt(l.cross_reviews)+'回、合議の3連単的中 '+fmt(l.committee_hits)+'件。');
    if(l.causal?.adjusted_difference!=null)line('内外馬番の二重ロバスト推定 '+(100*l.causal.adjusted_difference).toFixed(2)+'ポイント（共通条件内の延べ'+fmt(l.causal.overlap)+'頭・日平均）。未観測の交絡や馬同士の干渉があり得るため、因果関係は未確定。');
    if(l.draw_association!==null)line('競馬場・頭数・直近成績で層別した内外馬番の勝率差 '+(100*l.draw_association).toFixed(2)+'ポイント。観察上の関連で、因果効果は未確認。');
  }
  if(r.gate)line('挑戦モデルと固定基準（騎手・事前強度50）の独立検証差 '+r.gate.mean_gain.toFixed(3)+'。本採用の判定は2027年1月開始の連続3か月単位。');

}
async function draw(i){
  view=i; const id=++serial;
  document.querySelector('#title').textContent=titles[i];
  document.querySelectorAll('nav button').forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
  content.textContent='読み込み中…';
  try{
    if(i===0){
      const [card,ledger]=await Promise.allSettled([read('/api/edge-history-month?view=oracle-today'),read('/api/edge-history-month?view=oracle-ledger')]);
      if(id!==serial)return;content.replaceChildren();
      if(card.status!=='fulfilled'){line('当日番組の取得に失敗しました。');return;}
      line(card.value.day+' ｜ '+card.value.races.length+'レース','value');
      const picks=new Map((ledger.value?.tickets||[]).map(r=>[r.race_id,r]));
      if(ledger.status==='rejected')line('予測台帳は接続待ちです。');
      for(const race of card.value.races){
        const pick=picks.get(race.id);
        const label=pick?' ｜ 3連単 '+pick.pick.join(' → ')+' ｜ モデル確率 '+(100*pick.probability).toFixed(2)+'%':ledger.status==='fulfilled'?' ｜ 固定予測なし':'';
        line(race.time+'　'+race.venue+' '+race.number+'R'+label);
      }
    }else if([4,5].includes(i)){
      const d=await read('/api/edge-history-month?view=oracle-ledger'); if(id!==serial)return;content.replaceChildren();
      if(i===5){
        const p=d.performance;
        line('固定 '+fmt(p.fixed)+'件 ／ 結果照合 '+fmt(p.settled)+'件');
        if(p.settled){line('的中 '+fmt(p.hits)+'件 ／ 的中率 '+(100*p.hits/p.settled).toFixed(1)+'%');line('仮想投票 '+money(p.stake)+' ／ 払戻 '+money(p.payout)+' ／ 回収率 '+(100*p.payout/p.stake).toFixed(1)+'%');}
        else line('精度・回収率は結果照合後に表示されます。');
        line('取消・返還等で判定できないレースは照合待ちとして集計対象から除外します。');
      }else{
        const list=i===0?d.tickets:d.history;
        if(!list.length)line('発走前に固定した予測はまだありません。');
        for(const r of list){line(r.race_id+' ｜ '+new Date(r.post_time).toLocaleTimeString('ja-JP',{timeZone:'Asia/Tokyo',hour:'2-digit',minute:'2-digit'})+' 発走 ｜ '+r.pick.join(' → ')+' ｜ '+(r.probability*100).toFixed(2)+'%');if(r.outcomes)line('確定 '+r.outcomes.map(o=>o.order.join(' → ')).join(' / ')+' ｜ 仮想払戻 '+money(r.hit_payout||0));}
      }
    }else{
      const months=await read('./months.json');if(id!==serial)return;
      if(i===2){
        const [d,archive]=await Promise.all([read('/api/edge-data-bank'),read('/api/edge-history-month?view=oracle-archive').catch(()=>null)]);if(id!==serial)return;content.replaceChildren();
        line('検証済み月 '+months.length+'か月','value');if(archive)line('保存済み公式ZIP '+archive.months.length+' / 240か月 ｜ '+(archive.bytes/1048576).toFixed(1)+' MiB');
        line('対象 '+months.map(m=>m.slice(0,7)).join('、'));
        line('Supabase保存件数：レース '+fmt(d.counts.edge_races)+' ／ 出走馬記録 '+fmt(d.counts.edge_runners)+' ／ 払戻 '+fmt(d.counts.edge_payouts));return;
      }
      content.replaceChildren();
      if(i===3){
        const ev=await read('./evolution.json');if(id!==serial)return;
        line('仮想運用モデル '+ev.champion,'value');
        line('昇格条件：事前登録後の連続3か月で各300レース以上、日単位の3日ブロック検証で差の95%区間下限が正、かつ再計算一致。');
        if(ev.evidence.length)line('昇格を支持した検証月 '+ev.evidence.join('、'));
        for(const entry of ev.history.slice(-6))line(entry.month.slice(0,7)+' ｜ '+(entry.eligible?'採用判定対象':'登録前の参考実験')+' ｜ 区間下限 '+entry.lower.toFixed(3)+' ｜ '+(entry.reproduced?'再計算一致':'再現未確認'));
      }
      const sel=document.createElement('select');sel.setAttribute('aria-label','検証月');
      months.slice().reverse().forEach(m=>sel.add(new Option(m.slice(0,7),m)));content.append(sel);
      async function show(){
        const month=sel.value;
        const r=await read('./experiments/'+month+'.json');if(id!==serial||month!==sel.value)return;
        while(sel.nextSibling)sel.nextSibling.remove();
        renderReport(r);
      }
      sel.onchange=()=>show().catch(()=>line('研究記録を取得できませんでした。'));await show();
    }
  }catch{if(id===serial)content.textContent=[0,4,5].includes(i)?'予測台帳に接続できません。固定予測・成績は未確認です。':'研究データを取得できませんでした。';}
}
tabs.forEach((name,i)=>{const b=document.createElement('button');b.textContent=name;b.onclick=()=>draw(i);document.querySelector('#tabs').append(b);});draw(0);
