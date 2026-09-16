
(()=>{const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)],yen=n=>'¥'+Math.round(Number(n||0)).toLocaleString('ja-JP');const S={wallets:[],invest:[],trades:[],edge:[],alloc:null};const today=()=>new Date().toISOString().slice(0,10);function toast(m,b=false){let e=$('#toast');e.textContent=m;e.className='toast show'+(b?' bad':'');setTimeout(()=>e.className='toast',2500)}function esc(s){return String(s??'').replace(/[&<>'"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]))}function type(t){return({cash:'現金・預金',fund:'投資信託',stock:'株式',etf:'ETF',crypto:'暗号資産',property:'不動産',debt:'負債',other:'その他'})[t]||t}function dates(){['allocationDate','wdate','tradeDate','investDate','edgeRaceDate'].forEach(id=>{let e=$('#'+id);if(e&&!e.value)e.value=today()})}
function home(){let a={cash:0,inv:0,prop:0,debt:0};S.wallets.forEach(w=>{let v=+w.balance;if(w.category==='cash')a.cash+=v;else if(['fund','stock','etf','crypto'].includes(w.category))a.inv+=v;else if(w.category==='property')a.prop+=v;else if(w.category==='debt')a.debt+=v});$('#cashTotal').textContent=yen(a.cash);$('#investTotal').textContent=yen(a.inv);$('#propertyTotal').textContent=yen(a.prop);$('#debtTotal').textContent='−'+yen(a.debt);$('#networth').textContent=yen(a.cash+a.inv+a.prop-a.debt);$('#investBadge').textContent=yen(a.inv)}
function wallets(){let r=$('#walletRows');r.innerHTML=S.wallets.length?'':'<div class="empty">まだウォレットがありません。</div>';S.wallets.forEach(w=>{let d=document.createElement('div');d.className='wallet-row';d.innerHTML=`<div><strong>${esc(w.name)}</strong><div class="muted">${type(w.category)}・${w.as_of_date}</div></div><div class="wallet-actions"><input type="number" value="${+w.balance}"><input type="date" value="${w.as_of_date}"><button class="btn secondary save">保存</button><button class="icon-btn del">×</button></div>`;d.querySelector('.save').onclick=async()=>{let i=d.querySelectorAll('input');try{await DB.upd('wallets',w.id,{balance:+i[0].value,as_of_date:i[1].value});await load();toast('更新しました')}catch(e){toast(e.message,true)}};d.querySelector('.del').onclick=async()=>{if(confirm('削除しますか？')){await DB.del('wallets',w.id);await load()}};r.appendChild(d)});home()}
function invest(){let r=$('#investRows');r.innerHTML=S.invest.length?'':'<div class="empty">投資ポジションはまだありません。</div>';S.invest.forEach(p=>{let pnl=+p.current_value-+p.invested_amount,d=document.createElement('div');d.className='position-row';d.innerHTML=`<div><strong>${esc(p.name)}</strong><div class="muted">${type(p.asset_type)} ${esc(p.symbol||'')}・${p.as_of_date}</div></div><div class="right"><strong>${yen(p.current_value)}</strong><div class="${pnl>=0?'plus':'minus'}">${pnl>=0?'+':''}${yen(pnl)}</div></div>`;r.appendChild(d)})}
function trades(){let r=$('#savedTrades');if(!r)return;r.innerHTML=S.trades.length?'':'<div class="empty">保存した計画はありません。</div>';S.trades.slice(0,8).forEach(t=>{let d=document.createElement('div');d.className='position-row';d.innerHTML=`<div><strong>${esc(t.symbol)} ${esc(t.name||'')}</strong><div class="muted">${t.trade_date}・${t.status}</div></div><div class="right"><strong>${yen(t.allocation_amount)}</strong></div>`;r.appendChild(d)})}
function edge(){let r=$('#edgeHistory'),st=0,pa=0;r.innerHTML=S.edge.length?'':'<div class="empty">EDGE記録はまだありません。</div>';S.edge.forEach(x=>{st+=+x.stake;pa+=+x.payout});$('#edgeRoi').textContent=st?(pa/st*100).toFixed(1)+'%':'—';S.edge.slice(0,8).forEach(x=>{let d=document.createElement('div');d.className='position-row';d.innerHTML=`<div><strong>${esc(x.venue)} ${x.race_no}R ${x.runner_no??''} ${esc(x.runner_name||'')}</strong><div class="muted">${x.race_date}・複勝</div></div><div class="right"><strong>${yen(x.stake)}</strong><div class="muted">払戻 ${yen(x.payout)}</div></div>`;r.appendChild(d)})}
function alloc(){if(!S.alloc)return;$('#available').value=+S.alloc.monthly_capacity;$('#emergencyTarget').value=+S.alloc.emergency_target;$('#debtTarget').value=+S.alloc.debt_monthly_target;$('#cashTarget').value=+S.alloc.cash_monthly_target;$('#investFloor').value=+S.alloc.invest_monthly_floor}
async function load(){try{let [w,i,t,e,a]=await Promise.all([DB.list('wallets'),DB.list('investment_positions'),DB.list('trade_plans','trade_date'),DB.list('edge_bets','race_date'),DB.list('allocation_settings')]);S.wallets=w;S.invest=i;S.trades=t;S.edge=e;S.alloc=a[0]||null;wallets();invest();trades();edge();alloc()}catch(e){toast(e.message,true)}}
async function auth(){await load()}
$$('#nav button').forEach(b=>b.onclick=()=>{$$('#nav button').forEach(x=>x.classList.remove('active'));$$('.page').forEach(x=>x.classList.remove('active'));b.classList.add('active');$('#'+b.dataset.page).classList.add('active')});
$('#walletForm').onsubmit=async e=>{e.preventDefault();try{await DB.add('wallets',{name:$('#wname').value.trim(),category:$('#wtype').value,balance:+$('#wamount').value,as_of_date:$('#wdate').value});e.target.reset();dates();await load();toast('ウォレットを追加しました')}catch(x){toast(x.message,true)}};
$('#investForm').onsubmit=async e=>{e.preventDefault();try{await DB.add('investment_positions',{asset_type:$('#itype').value,name:$('#iname').value.trim(),symbol:$('#isymbol').value.trim()||null,invested_amount:+$('#iinvested').value,current_value:+$('#icurrent').value,target_ratio:+$('#itarget').value,as_of_date:$('#investDate').value});e.target.reset();dates();await load();toast('投資を保存しました')}catch(x){toast(x.message,true)}};
$('#saveAllocation').onclick=async()=>{try{S.alloc=await DB.alloc({monthly_capacity:+$('#available').value,emergency_target:+$('#emergencyTarget').value,debt_monthly_target:+$('#debtTarget').value,cash_monthly_target:+$('#cashTarget').value,invest_monthly_floor:+$('#investFloor').value});toast('ルールを保存しました')}catch(e){toast(e.message,true)}};
dates();auth()})();




// Ver.2.3 automatic data layer
(()=>{
 const $=s=>document.querySelector(s), yen=n=>'¥'+Math.round(Number(n||0)).toLocaleString('ja-JP');
 let cryptoCache=null;
 async function crypto(){
   const el=$('#cryptoEngine'); if(el)el.innerHTML='<b>取得中…</b>';
   try{
     const r=await fetch('https://api.coingecko.com/api/v3/coins/markets?vs_currency=jpy&ids=bitcoin,ethereum,solana&price_change_percentage=24h');
     if(!r.ok)throw new Error('CoinGecko '+r.status);
     cryptoCache=await r.json();
     const rows=cryptoCache.map(x=>`<div class="position-row"><div><strong>${x.name}</strong><div class="muted">24h ${x.price_change_percentage_24h>=0?'+':''}${x.price_change_percentage_24h.toFixed(2)}% / 出来高 ${yen(x.total_volume)}</div></div><div class="right"><strong>${yen(x.current_price)}</strong></div></div>`).join('');
     if(el)el.innerHTML='<b>CRYPTO ENGINE｜LIVE</b>'+rows+'<p class="muted">価格・24h変動・出来高を自動取得。売買指示はせず、長期配分判断の材料として使用します。</p>';
     const btc=cryptoCache.find(x=>x.id==='bitcoin'),eth=cryptoCache.find(x=>x.id==='ethereum');
     if($('#marketBtc')&&btc)$('#marketBtc').textContent=yen(btc.current_price)+' ('+(btc.price_change_percentage_24h>=0?'+':'')+btc.price_change_percentage_24h.toFixed(2)+'%)';
     if($('#marketEth')&&eth)$('#marketEth').textContent=yen(eth.current_price)+' ('+(eth.price_change_percentage_24h>=0?'+':'')+eth.price_change_percentage_24h.toFixed(2)+'%)';
   }catch(e){if(el)el.innerHTML='<b>CoinGecko取得失敗</b><p class="muted">更新ボタンで再試行してください。</p>'}
 }
 function trade(){
   const el=$('#tradeEngine'),b=Number($('#tradeBudget')?.value||0); if(!el)return;
   el.innerHTML=`<b>TRADE ENGINE</b><div class="main">今日の上限 ${yen(b)}</div><div class="watch"><strong>株価データコネクタ：未接続</strong><p class="muted">ここは入力させません。株価・出来高・過去OHLCVをAPIから自動取得して、候補・ENTRY・利確・損切・時間EXITを計算する場所です。データAPI接続まではNO TRADEとします。</p></div><div class="main">NO TRADE</div>`;
 }
 function edge(){
   const el=$('#edgeEngine'); if(!el)return;
   el.innerHTML='<b>EDGE ENGINE</b><div class="watch"><strong>地方競馬データコネクタ：構築中</strong><p class="muted">開催・出走馬・過去走・オッズをシステム側で取得するまで、ユーザー入力による疑似判定は行いません。</p></div><div class="main">NO BET</div>';
 }
 async function fx(){try{const r=await fetch('https://api.frankfurter.app/latest?from=USD&to=JPY').then(r=>r.json());if($('#marketFx'))$('#marketFx').textContent=Number(r.rates.JPY).toFixed(2)}catch(e){}}
 async function refresh(kind){if(kind==='crypto'||kind==='home')await crypto();if(kind==='trade')trade();if(kind==='edge')edge();if(kind==='home')await fx();const s=$('#lastUpdated');if(s)s.textContent='更新 '+new Date().toLocaleString('ja-JP')}
 document.querySelectorAll('.page-reload').forEach(b=>b.onclick=()=>refresh(b.dataset.kind));
 $('#scanCrypto')?.addEventListener('click',()=>crypto());
 $('#scanTrade')?.addEventListener('click',()=>trade());
 $('#scanEdge')?.addEventListener('click',()=>edge());
 setTimeout(()=>{crypto();fx();trade();edge()},400);
})();
