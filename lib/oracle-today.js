import AdmZip from 'adm-zip';
import iconv from 'iconv-lite';
import {parse} from 'csv-parse/sync';

export default async function today(req,res) {
  if(req.method !== 'GET') return res.status(405).end();
  try {
    const day = new Date(Date.now()+9*3600000).toISOString().slice(0,10).replaceAll('-','');
    const response = await fetch('https://www.keiba.go.jp/KeibaWeb/DataDownload/RaceDataDownload?type=daily',
      {signal:AbortSignal.timeout(15000)});
    if(!response.ok) throw Error();
    const zip = new AdmZip(Buffer.from(await response.arrayBuffer()));
    const file = zip.getEntry(day+'_racelist.csv');
    if(!file) throw Error();
    const buffer=file.getData();
    const utf8=buffer.toString('utf8');
    const rows=parse(utf8.includes('競馬場')?utf8:iconv.decode(buffer,'cp932'),{columns:true,bom:true,skip_empty_lines:true});
    const races=rows.filter(row=>row['競走年月日']===day).map(row=>{
      const time=row['発走時刻'].padStart(4,'0');
      return {id:[day,row['競馬場'],row['レース番号']].join('/'),venue:row['競馬場'],
        number:Number(row['レース番号']),time:time.slice(0,2)+':'+time.slice(2)};
    }).sort((a,b)=>a.time.localeCompare(b.time)||a.id.localeCompare(b.id));
    res.setHeader('Cache-Control','public,s-maxage=90');
    return res.json({day,races});
  } catch {
    return res.status(503).json({error:'RACE_CARD_UNAVAILABLE'});
  }
}
