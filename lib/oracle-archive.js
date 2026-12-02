import AdmZip from 'adm-zip';
const base='https://bzwnsldlyyirbietkhaz.supabase.co/storage/v1';
const bucket='oracle-nar-archives';
const maxBytes=450*1024*1024;

function auth(){
  const secret=process.env.SUPABASE_SECRET_KEY;
  return {apikey:secret,...(secret?.startsWith('eyJ')?{Authorization:'Bearer '+secret}:{})};
}
async function request(path,options={}){
  return fetch(base+path,{...options,redirect:'error',signal:AbortSignal.timeout(20000),
    headers:{...auth(),...options.headers}});
}
async function catalogue(create=false){
  let bucketInfo=await request('/bucket/'+bucket);
  if(!bucketInfo.ok && create){
    const err=await bucketInfo.json();
    if(!['404','NoSuchBucket'].includes(String(err.statusCode||err.code)) && !/not found/i.test(err.message||''))throw Error('bucket inspection');
    const created=await request('/bucket',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({id:bucket,name:bucket,public:false,file_size_limit:12*1024*1024,allowed_mime_types:['application/zip']})});
    if(!created.ok)throw Error('bucket creation');
    bucketInfo=await request('/bucket/'+bucket);
  }
  if(!bucketInfo.ok || (await bucketInfo.json()).public!==false)throw Error('private bucket required');
  const r=await request('/object/list/'+bucket,{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({prefix:'',limit:1000,sortBy:{column:'name',order:'asc'}})});
  if(!r.ok)throw Error('archive listing');
  const files=await r.json();
  return files.map(f=>{
    const size=Number(f.metadata?.size);
    if(!/^\d{4}-\d\d\.zip$/.test(f.name)||!Number.isSafeInteger(size)||size<1)throw Error('unknown object');
    return {month:f.name.slice(0,7),size};
  });
}
export async function archiveStatus(req,res){
  if(req.method!=='GET')return res.status(405).end();
  try{
    const files=await catalogue();
    res.setHeader('Cache-Control','public,s-maxage=90');
    return res.json({months:files.map(f=>f.month),bytes:files.reduce((n,f)=>n+f.size,0)});
  }catch{return res.status(503).json({error:'Archive unavailable'});}
}
export async function storeMonth(res){
  try{
    const files=await catalogue(true);
    const known=new Set(files.map(f=>f.month));
    const now=new Date(Date.now()+9*3600000);
    let month;
    for(let ago=1;ago<=240;ago++){
      const candidate=new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth()-ago,1)).toISOString().slice(0,7);
      if(!known.has(candidate)){month=candidate;break;}
    }
    if(!month)return res.json({complete:true});
    const sizeUsed=files.reduce((n,f)=>n+f.size,0);
    if(sizeUsed>=maxBytes)return res.json({capacity:true});
    const [year,number]=month.split('-');
    const nar=await fetch('https://www.keiba.go.jp/KeibaWeb/DataDownload/RaceDataDownload?type=monthly&k_year='+year+'&k_month='+Number(number),{signal:AbortSignal.timeout(20000)});
    if(!nar.ok)throw Error('source response');
    const data=Buffer.from(await nar.arrayBuffer());
    if(data.length>12*1024*1024 || data.length+sizeUsed>maxBytes)return res.json({capacity:true});
    const zip=new AdmZip(data);
    for(const name of ['racelist','horselist','payback']){
      const entry=zip.getEntry(year+number+'_'+name+'.csv');
      if(!entry || entry.header.size>50*1024*1024 || entry.getData().length===0)throw Error('archive validation');
    }
    const upload=await request('/object/'+bucket+'/'+month+'.zip',{method:'POST',
      headers:{'Content-Type':'application/zip','x-upsert':'false'},body:data});
    if(!upload.ok)throw Error('private archive upload');
    return res.json({month,bytes:data.length});
  }catch(e){return res.status(503).json({error:'Archive unavailable',stage:e.message});}
}
