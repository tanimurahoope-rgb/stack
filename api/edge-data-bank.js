const tables = ['edge_races', 'edge_runners', 'edge_payouts', 'edge_import_jobs', 'edge_model_runs'];

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ ok: false });
  }
  const base = process.env.SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  try {
    if (!secret || new URL(base).origin !== 'https://bzwnsldlyyirbietkhaz.supabase.co') throw Error();
    const counts = await Promise.all(tables.map(async table => {
      const response = await fetch(new URL('/rest/v1/' + table + '?select=*&limit=1', base), {
        method: 'HEAD', redirect: 'error', signal: AbortSignal.timeout(8000),
        headers: { apikey: secret, ...(secret.startsWith('eyJ') ? { Authorization: 'Bearer ' + secret } : {}), Prefer: 'count=exact' }
      });
      const count = response.headers.get('content-range')?.split('/')[1];
      if (!response.ok || !/^\d+$/.test(count || '')) throw Error();
      return [table, Number(count)];
    }));
    res.setHeader('Cache-Control', 'public, s-maxage=300');
    return res.status(200).json({ ok: true, counts: Object.fromEntries(counts) });
  } catch {
    return res.status(503).json({ ok: false, error: 'DATA_BANK_UNAVAILABLE' });
  }
}

