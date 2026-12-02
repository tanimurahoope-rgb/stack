"""Walk-forward NAR trifecta experiments using only prior-month observations."""
import csv
import hashlib
import io
import json
import math
import statistics
import sys
import zipfile
from collections import defaultdict
from pathlib import Path


def rows(archive, suffix):
    name, = [n for n in archive.namelist() if n.endswith('_' + suffix + '.csv')]
    data = archive.read(name)
    try:
        text = data.decode('utf-8-sig')
    except UnicodeDecodeError:
        text = data.decode('cp932')
    return csv.DictReader(io.StringIO(text))


def key(row):
    return row['競走年月日'], row['競馬場'], row['レース番号']


def races(path):
    with zipfile.ZipFile(path) as z:
        groups = defaultdict(list)
        for row in rows(z, 'horselist'):
            groups[key(row)].append(row)
        payouts = defaultdict(list)
        for row in rows(z, 'payback'):
            order = tuple(row['３連単組番馬番' + str(i)].strip() for i in (1, 2, 3))
            amount = row['３連単払戻金（円）'].replace(',', '').strip()
            if all(order) and amount.isdigit():
                payouts[key(row)].append((order, int(amount)))
        for race, field in sorted(groups.items()):
            # Exclude scratches, unresolved races and ties from both samples.
            ranks = [r['着順'].strip() for r in field]
            if len(field) < 3 or not all(r.isdigit() for r in ranks):
                continue
            if sorted(map(int, ranks)) != list(range(1, len(field)+1)):
                continue
            ordered = sorted(field, key=lambda r: int(r['着順']))
            order = tuple(r['馬番'] for r in ordered[:3])
            if len(payouts[race]) == 1 and payouts[race][0][0] == order:
                yield race, field, order, payouts[race][0][1]


def feature(row, method):
    if method == 'jockey':
        return row['騎手名']
    if method == 'venue_jockey':
        return row['競馬場'] + '/' + row['騎手名']
    return row['競馬場'] + '/' + row['枠番']


def score(field, counts, method, prior):
    # Beta posterior mean win rate with a field-size prior.
    out = {}
    for r in field:
        wins, starts = counts.get(feature(r, method), (0, 0))
        out[r['馬番']] = (wins + prior / len(field)) / (starts + prior)
    return out


def probability(scores, order):
    remaining = sum(scores.values())
    p = 1
    for no in order:
        p *= scores[no] / remaining
        remaining -= scores[no]
    return p


def evaluate(sample, counts, method, prior):
    days = defaultdict(list)
    hits = paid = 0
    for race, field, order, payout in sample:
        scores = score(field, counts, method, prior)
        pick = tuple(sorted(scores, key=lambda n: (-scores[n], int(n)))[:3])
        if pick == order:
            hits += 1
            paid += payout
        n = len(field)
        gain = math.log(probability(scores, order) * n * (n-1) * (n-2))
        days[race[0]].append(gain)
    daily = [statistics.mean(values) for values in days.values()]
    return dict(races=len(sample), days=len(daily), hits=hits, stake=100*len(sample),
                payout=paid, mean_day_gain=statistics.mean(daily),
                positive_days=sum(x > 0 for x in daily))


def research(train, validation):
    training, testing = list(races(train)), list(races(validation))
    train_days = [key_[0] for key_, *_ in training]
    days = sorted(set(r[0][0] for r in testing))
    if len(days) < 20 or max(train_days) >= min(days):
        raise ValueError('Independent chronological periods required')
    cutoff = days[len(days)//2]
    tune = [r for r in testing if r[0][0] < cutoff]
    holdout = [r for r in testing if r[0][0] >= cutoff]
    candidates = []
    # Generate a narrower or broader pooling hypothesis from observed
    # training density. No tune/test labels enter the proposed prior.
    methods = ['jockey','venue_frame']
    strata = {feature(row,'venue_jockey') for _,field,_,_ in training for row in field}
    observations = sum(len(field) for _,field,_,_ in training)
    if observations >= 10 * len(strata):
        methods.append('venue_jockey')
    baseline_counts = None
    for method in methods:
        counts = defaultdict(lambda: [0, 0])
        for _, field, order, _ in training:
            for row in field:
                stats = counts[feature(row, method)]
                stats[0] += row['馬番'] == order[0]
                stats[1] += 1
        if method=='jockey':
            baseline_counts=counts
        typical=max(2,round(statistics.median(v[1] for v in counts.values())))
        for prior in sorted({10,50,200,typical}):
            result = evaluate(tune, counts, method, prior)
            candidates.append((result['mean_day_gain'], method, prior, counts))
    _, method, prior, counts = max(candidates, key=lambda x: x[0])
    result = evaluate(holdout, counts, method, prior)
    daily=defaultdict(list)
    for race,field,order,_ in holdout:
        challenger=probability(score(field,counts,method,prior),order)
        baseline=probability(score(field,baseline_counts,'jockey',50),order)
        daily[race[0]].append(math.log(challenger/baseline))
    gains=[statistics.mean(v) for v in daily.values()]
    from random import Random
    rng=Random(501)
    replicas=[]
    for _ in range(1999):
        block=[]
        while len(block)<len(gains):
            start=rng.randrange(len(gains))
            block.extend(gains[(start+i)%len(gains)] for i in range(3))
        replicas.append(statistics.mean(block[:len(gains)]))
    gate=dict(baseline='jockey/50',mean_gain=statistics.mean(gains),lower=sorted(replicas)[49],
              upper=sorted(replicas)[1948],recipe='adaptive-pooling-v2')
    return dict(gate=gate,train_start=min(train_days), train_end=max(train_days), train_n=len(training),
                selection_start=days[0], selection_end=max(r[0][0] for r in tune),
                test_start=cutoff, test_end=days[-1], method=method, prior=prior,
                candidates=[dict(method=m,prior=p,selection_gain=g) for g,m,p,_ in candidates],
                holdout=result, inputs=[hashlib.sha256(Path(f).read_bytes()).hexdigest() for f in (train,validation)],
                version='bayes-pl-v2')


if __name__ == '__main__':
    report = research(*sys.argv[1:3])
    print(json.dumps(report, ensure_ascii=False, indent=2))
