'use strict';
(function(){
  const venues = '桐生 戸田 江戸川 平和島 多摩川 浜名湖 蒲郡 常滑 津 三国 びわこ 住之江 尼崎 鳴門 丸亀 児島 宮島 徳山 下関 若松 芦屋 福岡 唐津 大村'.split(' ');
  const dataKey=()=>entryKey()+'.boat';
  function list(){try{return JSON.parse(stored(dataKey())||'[]');}catch{return [];}}
  function order(value){
    const parts=value.normalize('NFKC').trim().split(/[\s,→\-]+/);
    return parts.length===3&&parts.every(n=>/^[1-6]$/.test(n))&&new Set(parts).size===3?parts.join('-'):null;
  }
  function draw(){
    const items=list(), area=el('boatList');area.replaceChildren();el('boatStatus').textContent='';
    for(const item of items){
      const box=document.createElement('p');box.textContent=item.venue+' '+item.race+'R ｜ '+item.pick+' ｜ '+item.theme+' ';
      if(item.result)box.append('確定 '+item.result+'（'+(item.pick===item.result?'的中':'不的中')+'）');
      else{
        const input=document.createElement('input');input.placeholder='確定した着順';input.setAttribute('aria-label','確定した着順');
        const btn=document.createElement('button');btn.textContent='照合';
        btn.onclick=()=>{
          const result=order(input.value);
          if(!result){el('boatStatus').textContent='異なる3艇を着順どおり入力してください。';return;}
          const updated=list().map(r=>r.venue===item.venue&&r.race===item.race&&!r.result?{...r,result}:r);
          if(persist(dataKey(),JSON.stringify(updated)))draw();
        };box.append(input,btn);
      }
      area.append(box);
    }
  }
  el('record').onclick=()=>{
    const venue=el('venue').value.trim(),race=Number(el('race').value),pick=order(el('pick').value),items=list();
    if(el('day').value!==jstDay()||!venues.includes(venue)||!Number.isInteger(race)||race<1||race>12||!pick){
      el('boatStatus').textContent='今日の日付で、正式な場名・1〜12R・異なる3艇を指定してください。';return;
    }
    if(items.some(r=>r.venue===venue&&r.race===race)){el('boatStatus').textContent='このレースの予測は登録済みです。';return;}
    items.push({venue,race,pick,recorded:new Date().toISOString(),moon:el('moon').textContent,theme:el('theme').textContent||'個人設定なし'});
    if(persist(dataKey(),JSON.stringify(items)))draw();else el('boatStatus').textContent='保存できませんでした。';
  };
  el('day').addEventListener('change',draw);el('today').addEventListener('click',draw);draw();
})();
