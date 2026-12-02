export default async function ledger(req,res) {
  if(req.method !== 'GET') return res.status(405).end();
  const secret = process.env.SUPABASE_SECRET_KEY;
  const headers = {apikey:secret};
  if(secret?.startsWith('eyJ')) headers.Authorization = 'Bearer '+secret;
  async function read(query) {
    const r = await fetch('https://bzwnsldlyyirbietkhaz.supabase.co/rest/v1/'+query,
      {headers,redirect:'error',signal:AbortSignal.timeout(9000)});
    if(!r.ok) throw Error();
    return r.json();
  }
  try {
    const today = new Date(Date.now()+9*3600000).toISOString().slice(0,10);
    const midnight = Date.parse(today+'T00:00:00+09:00');
    const start = new Date(midnight).toISOString();
    const end = new Date(midnight+86400000).toISOString();
    const [history,performance,tickets] = await Promise.all([
      read('oracle_history?order=post_time.desc,race_id.asc&limit=100'),
      read('oracle_performance?select=*'),
      read('oracle_history?order=post_time.asc,race_id.asc&post_time=gte.'+start+'&post_time=lt.'+end)
    ]);
    res.setHeader('Cache-Control','public,s-maxage=30');
    return res.json({history,performance:performance[0],tickets});
  } catch {
    return res.status(503).json({error:'LEDGER_UNAVAILABLE'});
  }
}
