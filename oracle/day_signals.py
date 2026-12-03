"""Exploratory calendar interactions against a jockey-only trifecta baseline."""
from collections import defaultdict
from datetime import date
from math import log

from research import feature, probability, races, score


def signals(day, number, size):
    day = date.fromisoformat(day)
    # Coarse draw strata, defined before observing this race's outcome.
    draw = min(2, 3 * (number - 1) // size)
    digit = 1 + (sum(map(int, day.strftime('%Y%m%d'))) - 1) % 9
    return {
        'weekday_draw': (day.weekday(), draw),
        'cycle12_draw': (day.toordinal() % 12, draw),
        'ritual_dates_draw': (day.day in (1, 15), draw),
        'digit_match': (number - digit) % 9 == 0,
    }


def fit(sample):
    jockeys = defaultdict(lambda: [0, 0])
    for _, field, order, _ in sample:
        for row in field:
            counts = jockeys[feature(row, 'jockey')]
            counts[0] += row['馬番'] == order[0]
            counts[1] += 1
    factors = defaultdict(lambda: [0., 0.])
    for (day, _, _), field, order, _ in sample:
        strengths = score(field, jockeys, 'jockey', 50)
        total = sum(strengths.values())
        for no, weight in strengths.items():
            for name, group in signals(day, int(no), len(field)).items():
                obs = factors[name, group]
                obs[0] += no == order[0]
                obs[1] += weight / total
    return jockeys, factors


def study(training, testing):
    jockeys, factors = fit(list(races(training)))
    gains = defaultdict(float)
    n = 0
    for (day, _, _), field, order, _ in races(testing):
        n += 1
        base = score(field, jockeys, 'jockey', 50)
        models = defaultdict(dict)
        for no, weight in base.items():
            for name, group in signals(day, int(no), len(field)).items():
                wins, expected = factors[name, group]
                models[name][no] = weight * (wins + 25) / (expected + 25)
        for name, weights in models.items():
            gains[name] += log(probability(weights, order) / probability(base, order))
    return dict(races=n, mean_log_gain={k:v/n for k,v in gains.items()})
