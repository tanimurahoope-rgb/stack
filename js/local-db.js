(()=>{
const KEY='stack_personal_v13';
const empty=()=>({wallets:[],investment_positions:[],trade_plans:[],trade_positions:[],edge_bets:[],monthly_snapshots:[],allocation_settings:[]});
function read(){try{return {...empty(),...JSON.parse(localStorage.getItem(KEY)||'{}')}}catch{return empty()}}
function write(x){localStorage.setItem(KEY,JSON.stringify(x))}
function id(){return crypto.randomUUID?crypto.randomUUID():Date.now()+'-'+Math.random().toString(16).slice(2)}
window.DB={
 session:async()=>({user:{email:'personal'}}), user:async()=>({id:'personal',email:'personal'}),
 list:async(t,o='created_at')=>{const d=read()[t]||[];return [...d].sort((a,b)=>String(b[o]||'').localeCompare(String(a[o]||'')))},
 add:async(t,r)=>{const d=read(),row={id:id(),created_at:new Date().toISOString(),...r};d[t]=d[t]||[];d[t].push(row);write(d);return row},
 upd:async(t,i,r)=>{const d=read(),n=(d[t]||[]).findIndex(x=>x.id===i);if(n<0)throw Error('データが見つかりません');d[t][n]={...d[t][n],...r,updated_at:new Date().toISOString()};write(d);return d[t][n]},
 del:async(t,i)=>{const d=read();d[t]=(d[t]||[]).filter(x=>x.id!==i);write(d)},
 alloc:async(r)=>{const d=read(),row={id:d.allocation_settings[0]?.id||id(),created_at:d.allocation_settings[0]?.created_at||new Date().toISOString(),...r,updated_at:new Date().toISOString()};d.allocation_settings=[row];write(d);return row},
 exportData:()=>JSON.stringify(read(),null,2),
 importData:(text)=>{const v=JSON.parse(text);write({...empty(),...v});return true}
};
})();
