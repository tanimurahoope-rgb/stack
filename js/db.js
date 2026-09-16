(()=>{
const C=window.STACK_CONFIG||{};
const base=(C.supabaseUrl||'').replace(/\/$/,'')+'/rest/v1';
const key=C.supabaseKey||'';
const headers=()=>({'apikey':key,'Authorization':'Bearer '+key,'Content-Type':'application/json','Prefer':'return=representation'});
async function req(path,opt={}){
 if(!C.supabaseUrl||!key) throw new Error('Supabase設定がありません');
 const r=await fetch(base+path,{...opt,headers:{...headers(),...(opt.headers||{})},cache:'no-store'});
 const text=await r.text();let data;try{data=text?JSON.parse(text):[]}catch{data=text}
 if(!r.ok) throw new Error((data&&data.message)||('DB HTTP '+r.status));
 return data;
}
const DB={
 async list(table,order){
  const q='?select=*'+(order?'&order='+encodeURIComponent(order)+'.desc':'');
  const x=await req('/'+table+q);return Array.isArray(x)?x:[];
 },
 async add(table,row){
  const x=await req('/'+table,{method:'POST',body:JSON.stringify(row)});return Array.isArray(x)?x[0]:x;
 },
 async upd(table,id,patch){
  const x=await req('/'+table+'?id=eq.'+encodeURIComponent(id),{method:'PATCH',body:JSON.stringify(patch)});return Array.isArray(x)?x[0]:x;
 },
 async del(table,id){return req('/'+table+'?id=eq.'+encodeURIComponent(id),{method:'DELETE'});},
 async alloc(row){
  const current=await this.list('allocation_settings');
  if(current[0]?.id)return this.upd('allocation_settings',current[0].id,row);
  return this.add('allocation_settings',row);
 }
};
window.DB=DB;
})();