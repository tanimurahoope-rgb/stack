import {createRemoteJWKSet,jwtVerify} from 'jose';

const issuer='https://token.actions.githubusercontent.com';
const keys=createRemoteJWKSet(new URL(issuer+'/.well-known/jwks'));
const repo='tanimurahoope-rgb/stack';
const audience='https://stack-steel-six.vercel.app/oracle-worker';
const targets={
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
  if(!Object.hasOwn(targets,table))return res.status(400).end();
  const reading=table==='oracle_open_picks';
  if(!reading&&(!Array.isArray(rows)||rows.length>500))return res.status(400).end();
  const secret=process.env.SUPABASE_SECRET_KEY;
  const headers={apikey:secret,'Content-Type':'application/json','Prefer':'resolution=ignore-duplicates,return=minimal'};
  if(secret?.startsWith('eyJ')) headers.Authorization='Bearer '+secret;
  try {
    const r=await fetch('https://bzwnsldlyyirbietkhaz.supabase.co/rest/v1/'+targets[table],
      {method:reading?'GET':'POST',redirect:'error',headers,body:reading?undefined:JSON.stringify(rows),signal:AbortSignal.timeout(12000)});
    if(!r.ok)return res.status(503).json({error:'Ledger unavailable',code:(await r.json()).code});
    return res.json(reading?await r.json():{ok:true});
  }catch{return res.status(503).end();}
}
