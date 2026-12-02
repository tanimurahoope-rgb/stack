import {storeMonth} from './oracle-archive.js';
import {createRemoteJWKSet,jwtVerify} from 'jose';

const issuer='https://token.actions.githubusercontent.com';
const keys=createRemoteJWKSet(new URL(issuer+'/.well-known/jwks'));
const repo='tanimurahoope-rgb/stack';
const audience='https://stack-steel-six.vercel.app/oracle-worker';
const targets={
  warehouse_state:'edge_import_jobs?source=eq.oracle-nar-monthly&select=target_month,status',
  edge_races:'edge_races?on_conflict=race_date,venue_code,race_no&select=id,race_date,venue_name,race_no',
  edge_runners:'edge_runners?on_conflict=race_id,runner_no',
  edge_payouts:'edge_payouts?on_conflict=race_id,bet_type,combination',
  edge_import_jobs:'edge_import_jobs?on_conflict=source,target_month',
  oracle_picks:'oracle_picks?on_conflict=race_id',
  oracle_results:'oracle_results?on_conflict=race_id',
  oracle_open_picks:'oracle_open_picks?select=race_id&order=post_time.asc&limit=500'
};
export default async function worker(req,res){
  res.setHeader('Cache-Control','no-store');
  if(req.method!=='POST') return res.status(405).end();
  try{
    const token=(req.headers.authorization||'').match(/^Bearer ([\w.-]+)$/)?.[1];
    if(!token) return res.status(401).end();
    const {payload}=await jwtVerify(token,keys,{issuer,audience,algorithms:['RS256'],requiredClaims:['exp','nbf','iat'],maxTokenAge:'5m'});
    if(payload.repository_id!=='1372458955'||payload.repository_owner_id!=='329809563'||
       payload.repository!==repo||payload.ref!=='refs/heads/main'||
       payload.workflow_ref!==repo+'/.github/workflows/oracle.yml@refs/heads/main'||
       !['schedule','workflow_dispatch','push'].includes(payload.event_name))return res.status(403).end();
  }catch{return res.status(401).end();}
  const {table,rows}=req.body||{};
  if(table==='archive_next')return storeMonth(res);
  if(!Object.hasOwn(targets,table))return res.status(400).end();
  const reading=table==='oracle_open_picks'||table==='warehouse_state';
  if(!reading&&(!Array.isArray(rows)||rows.length>500))return res.status(400).end();
  const secret=process.env.SUPABASE_SECRET_KEY;
  const headers={apikey:secret,'Content-Type':'application/json','Prefer':'resolution=ignore-duplicates,return=minimal'};
  if(secret?.startsWith('eyJ')) headers.Authorization='Bearer '+secret;
  if(table.startsWith('edge_'))headers.Prefer='resolution=merge-duplicates,return='+(table==='edge_races'?'representation':'minimal');
  try {
    const url='https://bzwnsldlyyirbietkhaz.supabase.co/rest/v1/';
    const r=await fetch(url+targets[table],
      {method:reading?'GET':'POST',redirect:'error',headers,body:reading?undefined:JSON.stringify(rows),signal:AbortSignal.timeout(12000)});
    if(!r.ok)return res.status(503).json({error:'Ledger unavailable',code:(await r.json()).code});
    if(table==='warehouse_state'){
      const count=await fetch(url+'edge_runners?limit=1',{method:'HEAD',headers:{...headers,Prefer:'count=exact'},signal:AbortSignal.timeout(8000)});
      const n=count.headers.get('content-range')?.split('/')[1];
      if(!count.ok||!/^\d+$/.test(n||''))throw Error();
      return res.json({runner_count:Number(n),jobs:await r.json()});
    }
    return res.json(reading||table==='edge_races'?await r.json():{ok:true});
  }catch{return res.status(503).end();}
}
