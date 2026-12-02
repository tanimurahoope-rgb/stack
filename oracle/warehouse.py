"""Idempotent NAR race, runner and payout import, one finished month per run."""
import datetime as dt
import re
import tempfile
import zipfile
from pathlib import Path
from cloud import JST, archive, db, offset
from research import key, rows


def numeric(value):
    match=re.fullmatch(r'[△▲☆◇★]?([+-]?\d+(?:\.\d+)?)',value.strip())
    if not match:return None
    value=match[1]
    return float(value) if '.' in value else int(value)


def batches(items,size=300):
    for i in range(0,len(items),size):
        yield items[i:i+size]


def iso(day):
    return dt.date.fromisoformat(day[:4]+'-'+day[4:6]+'-'+day[6:]).isoformat()


def ingest(month,path):
    ids={}
    with zipfile.ZipFile(path) as z:
        cards=[]
        for r in rows(z,'racelist'):
            d,venue,no=key(r)
            if not d.startswith(month.strftime('%Y%m')):continue
            time=r['発走時刻'].zfill(4)
            cards.append(dict(race_date=iso(d),venue_code='name:'+venue,venue_name=venue,race_no=int(no),
                race_name=r['レース名'],distance=numeric(r['距離']),surface=r['芝ダート区分'],weather=r['天候'],
                track_condition=r['馬場'],field_size=numeric(r['頭数']),source='NAR monthly CSV',
                scheduled_at=dt.datetime.strptime(d+time,'%Y%m%d%H%M').replace(tzinfo=JST).isoformat() if re.fullmatch('[0-2][0-9][0-5][0-9]',time) and int(time[:2])<24 else None))
        if not cards:raise ValueError('Monthly archive has no races')
        for batch in batches(cards):
            saved=db('edge_races',batch)
            for r in saved:ids[(r['race_date'].replace('-',''),r['venue_name'],str(r['race_no']))]=r['id']
        if len(ids)!=len(cards):raise ValueError('Race mapping incomplete')
        runners=[]
        for r in rows(z,'horselist'):
            race=ids.get(key(r))
            if race is None:continue
            runners.append(dict(race_id=race,runner_no=int(r['馬番']),gate_no=numeric(r['枠番']),horse_name=r['馬名'],
                age=numeric(r['齢']),sex=r['性'],jockey_name=r['騎手名'],trainer_name=r['調教師'],
                carried_weight=numeric(r['負担重量']),body_weight=numeric(r['馬体重']),body_weight_change=numeric(r['馬体重増減']),
                finish_position=numeric(r['着順']),margin=r['着差'],final_section_time=numeric(r['上がり3F']),popularity=numeric(r['人気'])))
        if not runners:raise ValueError('Monthly archive has no runners')
        for batch in batches(runners):db('edge_runners',batch)
        payouts={}
        for r in rows(z,'payback'):
            race=ids.get(key(r))
            order=[r['３連単組番馬番'+str(i)] for i in (1,2,3)]
            yen=numeric(r['３連単払戻金（円）'].replace(',',''))
            if race is not None and all(n.isdigit() for n in order) and yen:
                k=(race,'-'.join(order))
                payouts[k]=dict(race_id=race,bet_type='trifecta',combination=k[1],payout_yen=yen,popularity=numeric(r['３連単人気']))
        for batch in batches(list(payouts.values())):db('edge_payouts',batch)
    return len(cards),len(runners)


if __name__=='__main__':
    latest=offset(dt.datetime.now(JST).date().replace(day=1),-1)
    state=db('warehouse_state')
    if state['runner_count']<100000:
        done={r['target_month'] for r in state['jobs'] if r['status']=='completed'}
        months=[offset(latest,-n) for n in range(240)]
        month=next((m for m in months if m.isoformat() not in done),None)
        if month:
            job=dict(source='oracle-nar-monthly',target_month=month.isoformat(),started_at=dt.datetime.now(JST).isoformat())
            db('edge_import_jobs',[dict(job,status='running')])
            try:
                with tempfile.TemporaryDirectory() as tmp:
                    n,h=ingest(month,archive(month,Path(tmp)))
                db('edge_import_jobs',[dict(job,status='completed',race_count=n,runner_count=h,error_message=None,completed_at=dt.datetime.now(JST).isoformat())])
                print('Imported',month,n,h)
            except Exception as error:
                db('edge_import_jobs',[dict(job,status='failed',error_message=str(error)[:300])])
                raise
