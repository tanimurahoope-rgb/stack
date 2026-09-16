(()=>{
const C=window.STACK_CONFIG||{}, base=(C.supabaseUrl||'').replace(/\/$/,'')+'/rest/v1', key=C.supabaseKey||'';
const LK='stack_personal_db_v306';
const local=()=>{try{return JSON.parse(localStorage.getItem(LK)||'{}')}catch{return{}}};
const put=x=>localStorage.setItem(LK,JSON.stringify(x));
const hdr=()=>({'apikey':key,'Authorization':'Bearer '+key,'Content-Type':'application/json','Prefer':'return=representation'});
async function remote(path,opt={}){
 if(!C.supabaseUrl||!key)throw new Error('NO_REMOTE');
 const r=await fetch(base+path,{...opt,headers:{...hdr(),...(opt.headers||{})},cache:'no-store'});
 const text=await r.text();let data;try{data=text?JSON.parse(text):[]}catch{data=text}
 if(!r.ok){const e=new Error((data&&data.message)||('DB HTTP '+r.status));e.status=r.status;throw e}
 return data;
}
function llist(t){const d=local();return Array.isArray(d[t])?d[t]:[]}
function ladd(t,row){const d=local(),a=Array.isArray(d[t])?d[t]:[];const x={...row,id:row.id||('local_'+crypto.randomUUID()),_local:true,created_at:new Date().toISOString()};a.push(x);d[t]=a;put(d);return x}
function lupd(t,id,p){const d=local(),a=Array.isArray(d[t])?d[t]:[],i=a.findIndex(x=>x.id===id);if(i>=0)a[i]={...a[i],...p};d[t]=a;put(d);return a[i]}
function ldel(t,id){const d=local();d[t]=(d[t]||[]).filter(x=>x.id!==id);put(d)}
window.DB={
 mode:'hybrid',
 async list(t,o){try{const q='?select=*'+(o?'&order='+encodeURIComponent(o)+'.desc':'');const x=await remote('/'+t+q);const remoteRows=Array.isArray(x)?x:[];const localRows=llist(t);const ids=new Set(remoteRows.map(x=>x.id));return [...remoteRows,...localRows.filter(x=>!ids.has(x.id))]}catch{return llist(t)}},
 async add(t,row){try{const x=await remote('/'+t,{method:'POST',body:JSON.stringify(row)});return Array.isArray(x)?x[0]:x}catch(e){console.warn('Supabase write blocked; local fallback',e.message);return ladd(t,row)}},
 async upd(t,id,p){if(String(id).startsWith('local_'))return lupd(t,id,p);try{const x=await remote('/'+t+'?id=eq.'+encodeURIComponent(id),{method:'PATCH',body:JSON.stringify(p)});return Array.isArray(x)?x[0]:x}catch{return lupd(t,id,p)}},
 async del(t,id){try{await remote('/'+t+'?id=eq.'+encodeURIComponent(id),{method:'DELETE'})}catch{}ldel(t,id)},
 async alloc(row){const a=await this.list('allocation_settings');return a[0]?this.upd('allocation_settings',a[0].id,row):this.add('allocation_settings',row)}
};
})();