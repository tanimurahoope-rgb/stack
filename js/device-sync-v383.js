(()=>{
const KEYS=[
"stack_personal_db_v306","stack_edge_v3_bets","stack_edge_decisions_v37",
"stack_learning_v1","stack_daily_history_v33","stack_daily_stamp_v33",
"stack_historical_brain_v34","stack_edge_20y_brain_v36","stack_edge20_v36",
"stack_edge20_prog_v36","stack_fx_distortion_v38"
];
const $=s=>document.querySelector(s);
function pack(){
 const data={v:"3.8.3",at:new Date().toISOString(),storage:{}};
 for(const k of KEYS){const v=localStorage.getItem(k);if(v!==null)data.storage[k]=v}
 const json=JSON.stringify(data);
 const bytes=new TextEncoder().encode(json);let bin="";bytes.forEach(b=>bin+=String.fromCharCode(b));
 return btoa(bin).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
}
function unpack(s){
 s=s.replace(/-/g,"+").replace(/_/g,"/");while(s.length%4)s+="=";
 const bin=atob(s),bytes=Uint8Array.from(bin,c=>c.charCodeAt(0));
 return JSON.parse(new TextDecoder().decode(bytes));
}
function importHash(){
 const m=location.hash.match(/^#stack-sync=(.+)$/);if(!m)return;
 try{
  const d=unpack(m[1]);if(!d?.storage)throw Error("invalid sync");
  for(const [k,v] of Object.entries(d.storage))localStorage.setItem(k,v);
  history.replaceState(null,"",location.pathname+location.search);
  const st=$("#deviceSyncStatus");if(st)st.textContent=`スマホ同期完了｜${Object.keys(d.storage).length}項目`;
  setTimeout(()=>location.reload(),700);
 }catch(e){const st=$("#deviceSyncStatus");if(st)st.textContent="同期データを読み込めませんでした。"}
}
function make(){
 const url=location.origin+location.pathname+location.search+"#stack-sync="+pack();
 const out=$("#deviceSyncUrl"),cp=$("#copyDeviceSync");if(out)out.value=url;if(cp)cp.disabled=false;
 const st=$("#deviceSyncStatus");if(st)st.textContent="このリンクをスマホで開くと、PCのWALLET・BET・学習履歴をコピーします。";
}
async function copy(){
 const v=$("#deviceSyncUrl")?.value;if(!v)return;
 try{await navigator.clipboard.writeText(v);$("#deviceSyncStatus").textContent="コピーしました。スマホへ送って開いてください。"}catch{$("#deviceSyncUrl")?.select()}
}
document.addEventListener("click",e=>{if(e.target.closest("#makeDeviceSync"))make();if(e.target.closest("#copyDeviceSync"))copy()});
importHash();
})();