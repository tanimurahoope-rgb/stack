"""Prospective longshot experiment. One fixed trifecta per qualifying race."""
import datetime as dt
import json
import math
import re
import tempfile
import urllib.request
import zipfile
from collections import defaultdict
from pathlib import Path

from cloud import JST, ROOT, archive, download, offset, settlements
from research import key, probability, rows

ODDS = 'https://www.keiba.go.jp/KeibaWeb/DataDownload/OddsDataDownload?type=daily'
LEDGER = ROOT / 'intuition' / 'ledger.json'


def styles(path, cutoff):
    history = defaultdict(list)
    with zipfile.ZipFile(path) as z:
        names = defaultdict(dict)
        for row in rows(z, 'horselist'):
            names[key(row)][row['馬番']] = (row['馬名'], row['生年月日'])
        for row in rows(z, 'racelist'):
            race = key(row)
            if race[0] >= cutoff:
                raise ValueError('Training period overlaps observation')
            order = re.findall(r'\d+', row['コーナー通過順1'])
            if len(order) < 4 or set(order) != names[race].keys() or len(set(order)) != len(order):
                continue
            for i, n in enumerate(order):
                history[names[race][n]].append(1 - 2*i/(len(order)-1))
    return history


def candidate(field, offers, history):
    singles, triples = {}, {}
    for row in offers:
        try:
            price = float(row['オッズ'])
            rank = int(row['人気'])
        except ValueError:
            continue
        if not math.isfinite(price) or price < 1 or rank < 1:
            continue
        if row['賭式'] == '単勝':
            singles[row['番号1']] = 1 / price
        if row['賭式'] == '３連単':
            triples[tuple(row['番号'+str(i)] for i in (1, 2, 3))] = price, rank
    numbers = {r['馬番'] for r in field}
    if len(numbers) < 4 or numbers != singles.keys():
        return
    total = math.perm(len(numbers), 3)
    if len(triples) < 0.8*total:
        return
    style = {}
    samples = {}
    for row in field:
        prior = history.get((row['馬名'], row['生年月日']), [])
        style[row['馬番']] = sum(prior)/(2 + len(prior))
        samples[row['馬番']] = len(prior)
    scenarios = [{n: singles[n]*math.exp(effect*style[n]) for n in numbers}
                 for effect in (0, 0.8, -0.8)]
    best = None
    for order, (price, rank) in triples.items():
        if rank < max(30, total/2) or price < 100 or not set(order) <= numbers:
            continue
        if len(set(order)) != 3 or min(samples[n] for n in order) == 0:
            continue
        # Require support under neutral, front-favouring and closer-favouring assumptions.
        margins = [price*probability(s, order) for s in scenarios]
        strength = min(margins)
        if strength <= 1 or (best and strength <= best[0]):
            continue
        best = strength, dict(order=order, odds=price, rank=rank, total=total,
                              scenarios=[round(v, 3) for v in margins],
                              corner_samples=[samples[n] for n in order])
    return best[1] if best else None


def scan(card, prices, history, at):
    picks = {}
    with zipfile.ZipFile(card) as z, zipfile.ZipFile(prices) as odds:
        fields, offers = defaultdict(list), defaultdict(list)
        for r in rows(z, 'horselist'):
            fields[key(r)].append(r)
        for r in rows(odds, 'odds'):
            offers[key(r)].append(r)
        for r in rows(z, 'racelist'):
            day, venue, num = race = key(r)
            if day != at.strftime('%Y%m%d') or not r['発走時刻'].isdigit():
                continue
            post = dt.datetime.strptime(day+r['発走時刻'].zfill(4), '%Y%m%d%H%M').replace(tzinfo=JST)
            if not 10 <= (post-at).total_seconds()/60 <= 90:
                continue
            if any(h['着順'].strip() for h in fields[race]):
                continue
            pick = candidate(fields[race], offers[race], history)
            if pick:
                picks['/'.join(race)] = dict(**pick, observed=at.isoformat(), post=post.isoformat(),
                                              model='corner-stress-v1')
    return picks


def run(folder):
    ledger = json.loads(LEDGER.read_text())
    now = dt.datetime.now(JST)
    today = now.date()
    day = today.strftime('%Y%m%d')
    card = download('type=daily', folder/'card')
    pending = defaultdict(list)
    for race in ledger['picks'].keys() - ledger['results'].keys():
        pending[race.split('/')[0]].append(race)
    for date, ids in pending.items():
        past = dt.datetime.strptime(date, '%Y%m%d').date()
        path = card if past == today else archive(past.replace(day=1), folder)
        outcomes = defaultdict(list)
        for venue, num, order, payout in settlements(path, date):
            outcomes['/'.join((date, venue, num))].append((order, payout))
        for race in ids:
            if outcomes[race]:
                returned = sum(p for o, p in outcomes[race] if o == ledger['picks'][race]['order'])
                ledger['results'][race] = dict(outcomes=outcomes[race], returned=returned)
    with zipfile.ZipFile(card) as z:
        active = any(key(r)[0] == day for r in rows(z, 'racelist'))
    if active:
        with urllib.request.urlopen(ODDS, timeout=60) as response:
            prices = folder/'prices'
            prices.write_bytes(response.read(40000001))
        if prices.stat().st_size > 40000000:
            raise ValueError('Oversized odds archive')
        history = styles(archive(offset(today.replace(day=1), -1), folder), day)
        at = dt.datetime.now(JST)
        for race, pick in scan(card, prices, history, at).items():
            ledger['picks'].setdefault(race, pick)
    ledger.update(checked=dt.datetime.now(JST).isoformat(), card_available=active)
    LEDGER.write_text(json.dumps(ledger, ensure_ascii=False, indent=2)+'\n')


if __name__ == '__main__':
    with tempfile.TemporaryDirectory() as folder:
        run(Path(folder))
