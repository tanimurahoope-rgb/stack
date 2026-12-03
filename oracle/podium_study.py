"""Compare jockey win-only scores with separate scores for each podium position."""
import math
import unicodedata
import zipfile
from collections import defaultdict

from research import key, probability, races, rows, score


def study(training, testing):
    wins = defaultdict(lambda: [0, 0])
    finishes = defaultdict(lambda: [0, 0, 0])
    for _, field, order, _ in races(training):
        for runner in field:
            jockey = runner['騎手名']
            number = runner['馬番']
            wins[jockey][0] += number == order[0]
            wins[jockey][1] += 1
            for pos, placed in enumerate(order):
                finishes[jockey][pos] += number == placed
    with zipfile.ZipFile(testing) as archive:
        maiden = {key(row) for row in rows(archive, 'racelist')
                  if '2歳新馬' in ''.join(unicodedata.normalize('NFKC',row['レース名']).split())}
    groups = {name:dict(races=0, log_gain_sum=0., base_third_hits=0, trial_third_hits=0)
              for name in ('all','two_year_old_debut')}
    for race, field, order, _ in races(testing):
        base = score(field,wins,'jockey',50)
        remaining = dict(base)
        trial_probability = 1.
        for pos,actual in enumerate(order):
            weights = {r['馬番']:(finishes[r['騎手名']][pos]+50/len(field))/(wins[r['騎手名']][1]+50)
                       for r in field if r['馬番'] in remaining}
            trial_probability *= weights[actual]/sum(weights.values())
            del remaining[actual]
        # Separate diagnostic: given the actual first two, rank the remaining
        # horses for third. This is not a claim about pre-race ticket hits.
        third_base = min(weights,key=lambda no:(-base[no],int(no)))
        third_trial = min(weights,key=lambda no:(-weights[no],int(no)))
        for group in (('all','two_year_old_debut') if race in maiden else ('all',)):
            g=groups[group]
            g['races']+=1
            g['log_gain_sum']+=math.log(trial_probability/probability(base,order))
            g['base_third_hits']+=third_base==order[2]
            g['trial_third_hits']+=third_trial==order[2]
    return groups
