"""Publish one completed-month experiment and advance the paper ledger."""
import datetime as dt
import json
import os
import tempfile
import urllib.parse
import urllib.request
import zipfile
from collections import defaultdict
from pathlib import Path

from research import feature, key, probability, races, research, rows, score

ROOT = Path(__file__).resolve().parent
JST = dt.timezone(dt.timedelta(hours=9))
SOURCE = 'https://www.keiba.go.jp/KeibaWeb/DataDownload/RaceDataDownload?'


def download(query, target):
    with urllib.request.urlopen(SOURCE + query, timeout=60) as response:
        data = response.read(40_000_001)
    if len(data) > 40_000_000:
        raise ValueError('Archive exceeds size limit')
    target.write_bytes(data)
    return target


def offset(month, delta):
    index = month.year * 12 + month.month - 1 + delta
    return dt.date(index // 12, index % 12 + 1, 1)


def archive(month, folder):
    path = folder / month.isoformat()
    if not path.exists():
        download(f'k_month={month.month}&k_year={month.year}&type=monthly', path)
    return path


def db(table, payload=None):
    audience = 'https://stack-steel-six.vercel.app/oracle-worker'
    url = os.environ['ACTIONS_ID_TOKEN_REQUEST_URL'] + '&' + urllib.parse.urlencode({'audience': audience})
    auth = {'Authorization':'Bearer ' + os.environ['ACTIONS_ID_TOKEN_REQUEST_TOKEN']}
    with urllib.request.urlopen(urllib.request.Request(url, headers=auth),timeout=15) as r:
        token=json.load(r)['value']
    endpoint='https://stack-steel-six.vercel.app/api/edge-history-month?view=oracle-worker'
    request=urllib.request.Request(endpoint, data=json.dumps({'table':table,'rows':payload}).encode(),
        headers={'Authorization':'Bearer '+token,'Content-Type':'application/json'})
    with urllib.request.urlopen(request,timeout=30) as r:
        return json.load(r)


def settlements(path, day):
    settled = []
    with zipfile.ZipFile(path) as z:
        # Official refunds can apply to cancelled runners. Keep incomplete
        # or exceptional fields pending instead of charging a virtual loss.
        ranks = defaultdict(list)
        for row in rows(z, 'horselist'):
            ranks[key(row)].append(row['着順'].strip())
        for row in rows(z, 'payback'):
            field = ranks[key(row)]
            if not field or not all(rank.isdigit() and int(rank)>0 for rank in field):
                continue
            when, venue, number = key(row)
            if when != day:
                continue
            order = [row['３連単組番馬番'+str(i)].strip() for i in (1,2,3)]
            pay = row['３連単払戻金（円）'].replace(',', '').strip()
            if all(x.isdigit() for x in order) and pay.isdigit() and int(pay)>0:
                settled.append((venue, number, order, int(pay)))
    return settled


def choose_champion(as_of):
    # Prospective, non-overlapping three-month gates. Never promote from
    # pre-registration backfills or skip failed months in a validation block.
    evidence = []
    for path in sorted((ROOT/'experiments').glob('*.json')):
        date = dt.date.fromisoformat(path.stem)
        if date < dt.date(2027,1,1) or offset(date,1)>as_of:
            continue
        result=json.loads(path.read_text())
        gate=result.get('gate') or {}
        evidence.append((date,gate.get('recipe')=='adaptive-pooling-v2' and
                         gate.get('lower',-1)>0 and result['holdout']['races']>=300 and
                         result.get('reproduced') is True))
    start=dt.date(2027,1,1)
    passed=[]
    values=dict(evidence)
    while offset(start,3)<=as_of:
        window=[offset(start,j) for j in range(3)]
        if all(d in values for d in window):
            passed=[d.isoformat() for d in window] if all(values[d] for d in window) else []
        start=offset(start,3)
    return ('adaptive-pooling-v2' if passed else 'jockey/50'),passed


def live(today, folder):
    recent = offset(today.replace(day=1), -1)
    training = archive(recent, folder)
    previous = archive(offset(recent, -1), folder)
    model = research(previous, training)
    champion, evidence = choose_champion(today)
    if champion == 'jockey/50':
        model.update(method='jockey',prior=50)
    counts = defaultdict(lambda: [0, 0])
    for _, field, order, _ in races(training):
        for r in field:
            s = counts[feature(r, model['method'])]
            s[0] += r['馬番'] == order[0]
            s[1] += 1
    daily = download('type=daily', folder/'daily')
    predictions = []
    with zipfile.ZipFile(daily) as z:
        cards = {key(r):r for r in rows(z, 'racelist')}
        fields = defaultdict(list)
        for row in rows(z, 'horselist'):
            fields[key(row)].append(row)
        for k, field in fields.items():
            day, venue, number = k
            if day != today.strftime('%Y%m%d') or k not in cards:
                continue
            card = cards[k]
            if any(r['着順'].strip() for r in field) or len(field)<3:
                continue
            post = dt.datetime.strptime(day + card['発走時刻'].zfill(4), '%Y%m%d%H%M').replace(tzinfo=JST)
            if post <= dt.datetime.now(JST) + dt.timedelta(minutes=3):
                continue
            scores = score(field, counts, model['method'], model['prior'])
            if len(scores) != len(field):
                continue
            order = sorted(scores, key=lambda n: (-scores[n], int(n)))[:3]
            predictions.append(dict(race_id=f'{day}/{venue}/{number}',post_time=post.isoformat(),
                model=f"{model['version']}/{model['method']}/{model['prior']}/{recent}/{champion}",
                pick=order, probability=probability(scores,order)))
    if predictions:
        db('oracle_picks', predictions)
    # Reconcile open picks across restarts, including cancellations and late publication.
    pending = db('oracle_open_picks')
    by_day = defaultdict(set)
    for item in pending:
        day = item['race_id'].split('/')[0]
        by_day[day].add(item['race_id'])
    for day, ids in by_day.items():
        date = dt.datetime.strptime(day,'%Y%m%d').date()
        path = daily if date == today else archive(date.replace(day=1), folder)
        grouped = defaultdict(list)
        for venue, number, order, payout in settlements(path,day):
            grouped[f'{day}/{venue}/{number}'].append(dict(order=order,payout=payout))
        results = [dict(race_id=i,outcomes=grouped[i]) for i in sorted(ids & grouped.keys())]
        if results:
            db('oracle_results',results)


def backfill(today, folder):
    directory = ROOT/'experiments'
    directory.mkdir(exist_ok=True)
    latest = offset(today.replace(day=1),-1)
    newest_path = directory/(latest.isoformat()+'.json')
    months = [latest] if not newest_path.exists() else []
    cursor = offset(latest,-239)
    while cursor < latest:
        if not (directory/(cursor.isoformat()+'.json')).exists():
            months.append(cursor)
            break
        cursor = offset(cursor,1)
    for m in months:
        from laboratory import study
        inputs = archive(offset(m,-1),folder),archive(m,folder)
        result = research(*inputs)
        result['reproduced'] = result == research(*inputs)
        result['laboratory'] = study(*inputs)
        from calendar_study import study as calendar_study
        result['calendar_cycle'] = calendar_study(*inputs)
        from day_signals import study as day_study
        result['day_signals'] = day_study(*inputs)
        from podium_study import study as podium_study
        result['podium_positions'] = podium_study(*inputs)
        (directory/(m.isoformat()+'.json')).write_text(json.dumps(result,indent=2)+'\n')
    index = [p.stem for p in sorted(directory.glob('*.json'))]
    (ROOT/'months.json').write_text(json.dumps(index)+'\n')
    champion,evidence=choose_champion(today)
    gate_history=[]
    for month in index:
        report=json.loads((directory/(month+'.json')).read_text())
        if 'gate' in report:
            gate_history.append(dict(month=month,lower=report['gate']['lower'],
                reproduced=report.get('reproduced',False),eligible=month>='2027-01-01'))
    (ROOT/'evolution.json').write_text(json.dumps(dict(champion=champion,evidence=evidence,history=gate_history),indent=2)+'\n')


if __name__ == '__main__':
    import sys
    with tempfile.TemporaryDirectory() as tmp:
        {'backfill':backfill,'live':live}[sys.argv[1]](dt.datetime.now(JST).date(), Path(tmp))
