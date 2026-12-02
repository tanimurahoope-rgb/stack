import {archiveStatus} from '../lib/oracle-archive.js';
import worker from '../lib/oracle-worker.js';
import today from '../lib/oracle-today.js';
import ledger from '../lib/oracle-ledger.js';
import dataBank from '../lib/edge-data-bank.js';
import AdmZip from"adm-zip";import iconv from"iconv-lite";import{parse}from"csv-parse/sync";
const c=v=>String(v??"").trim(),n=v=>Number(String(v??"").replace(/[^\d.-]/g,""))||0,add=(m,k,t,w)=>{if(!k)return;let x=m[k]||(m[k]={n:0,top3:0,wins:0});x.n++;if(t)x.top3++;if(w)x.wins++};
function csv(z,q){let e=z.getEntries().find(x=>x.entryName.toLowerCase().includes(q));if(!e)return[];let b=e.getData(),s=iconv.decode(b,"utf8");if(!s.includes("競馬場"))s=iconv.decode(b,"shift_jis");return parse(s,{columns:true,skip_empty_lines:true,relax_quotes:true,relax_column_count:true,bom:true})}
export default async function handler(req,res){
  if (req.query.view === 'oracle-archive') return archiveStatus(req,res);
  if (req.query.view === 'oracle-worker') return worker(req,res);
  if (req.query.view === 'oracle-today') return today(req,res);
  if (req.query.view === 'oracle-ledger') return ledger(req,res);
  if (req.query.view === 'data-bank') return dataBank(req, res);
  let y=+req.query.year,m=+req.query.month;if(y<1998||m<1||m>12)return res.status(400).json({ok:false});try{let r=await fetch(`https://www.keiba.go.jp/KeibaWeb/DataDownload/RaceDataDownload?k_month=${m}&k_year=${y}&type=monthly`);if(!r.ok)throw Error("NAR ZIP "+r.status);let z=new AdmZip(Buffer.from(await r.arrayBuffer())),rl=csv(z,"racelist"),hl=csv(z,"horselist"),rm=new Map();rl.forEach(x=>rm.set(`${c(x["競馬場"])}|${c(x["競走年月日"])}|${c(x["レース番号"])}`,x));let S={venue:{},course:{},frame:{},jockey:{},weather:{},track:{}},obs=0;hl.forEach(x=>{let rank=n(x["着順"]);if(!rank)return;let q=rm.get(`${c(x["競馬場"])}|${c(x["競走年月日"])}|${c(x["レース番号"])}`)||{},v=c(x["競馬場"]),d=c(q["距離"]),w=c(q["天候"]),t=c(q["馬場"]),f=c(x["枠番"]),j=c(x["騎手名"]),top=rank<=3,win=rank===1;obs++;add(S.venue,v,top,win);add(S.course,`${v}|${d}`,top,win);add(S.frame,`${v}|${d}|${f}`,top,win);add(S.jockey,`${j}|${v}`,top,win);add(S.jockey,`${j}|${v}|${d}`,top,win);add(S.weather,`${v}|${d}|${w}`,top,win);add(S.track,`${v}|${d}|${t}`,top,win)});res.json({ok:true,year:y,month:m,observations:obs,stats:S})}catch(e){res.status(502).json({ok:false,message:e.message})}}