"""Out-of-month check of a fixed 12-day cycle for 3,000x trifecta payouts."""
import math
from collections import defaultdict
from datetime import date

from research import races


def phase(day):
    return (date.fromisoformat(day) - date(2026, 12, 3)).days % 12


def study(training, test):
    totals = defaultdict(list)
    for race, _, _, payout in races(training):
        totals[phase(race[0])].append(payout >= 300000)
    successes = sum(sum(values) for values in totals.values())
    n = sum(map(len, totals.values()))
    base = (successes + 1) / (n + 2)
    gains = []
    hits = 0
    for race, _, _, payout in races(test):
        values = totals[phase(race[0])]
        estimate = (sum(values) + 50 * base) / (len(values) + 50)
        hit = payout >= 300000
        hits += hit
        gains.append(math.log(estimate / base if hit else (1-estimate)/(1-base)))
    return dict(races=len(gains), longshots=hits, mean_log_gain=sum(gains)/len(gains))
