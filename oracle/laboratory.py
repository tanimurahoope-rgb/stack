"""Prospectively split rank-model research. All randomness is reproducible."""
from collections import defaultdict, deque
from itertools import groupby
from math import exp, log
import numpy as np

from research import races

SEED = 501
NAMES = ('history_mlp', 'jockey', 'course_draw')


def examples(sample, histories, stats):
    out = []
    for day, batch in groupby(sample, lambda r: r[0][0]):
        finished = []
        for race, field, order, _ in batch:
            # Identities and draw may be known before the start. Finishing
            # order is used only as a label, never to order the input rows.
            field = sorted(field, key=lambda r: int(r['馬番']))
            nums = [r['馬番'] for r in field]
            target = [nums.index(no) for no in order]
            x, other, causal = [], [], []
            for row in field:
                horse = (row['馬名'], row['生年月日'])
                past = list(histories[horse])
                lag = [0.]*(4-len(past)) + past
                h = lag+[float(k>=4-len(past)) for k in range(4)]
                x.append(h)
                keys = [('j',row['騎手名']),('d',race[1],row['枠番'])]
                strengths = []
                for k in keys:
                    wins, starts = stats[k]
                    strengths.append((wins+50/len(field))/(starts+50))
                other.append(strengths)
                recent = 0 if not past else 1+int(3*(past[-1]+1)/2)
                causal.append(((race[1],len(field),recent),int(row['馬番'])*2<=len(field)))
                rank = int(row['着順'])
                finished.append((horse,keys,1-2*(rank-1)/(len(field)-1),rank==1))
            out.append((day,np.asarray(x),np.asarray(other),target,causal))
        for horse,keys,rank,win in finished:
            histories[horse].append(rank)
            for k in keys:
                stats[k][0]+=int(win)
                stats[k][1]+=1
    return out


def fit(train):
    rng=np.random.default_rng(SEED)
    w1=rng.normal(0,.15,(8,12)); b1=np.zeros(12)
    w2=rng.normal(0,.15,(12,6)); b2=np.zeros(6)
    w3=rng.normal(0,.15,6)
    for epoch in range(8):
        for ix in rng.permutation(len(train)):
            _,x,_,order,_=train[ix]
            a=np.tanh(x@w1+b1); b=np.tanh(a@w2+b2); logits=b@w3
            grad=np.zeros(len(x)); remain=np.ones(len(x),dtype=bool)
            for j in order:
                p=np.exp(logits[remain]-max(logits[remain]))
                grad[remain]+=p/sum(p);grad[j]-=1;remain[j]=False
            d2=np.outer(grad,w3)*(1-b*b)
            d1=(d2@w2.T)*(1-a*a)
            lr=.01/(1+.2*epoch)
            w3-=lr*(b.T@grad+.001*w3);w2-=lr*(a.T@d2+.001*w2);b2-=lr*d2.sum(0)
            w1-=lr*(x.T@d1+.001*w1);b1-=lr*d1.sum(0)
    return w1,b1,w2,b2,w3


def strengths(x,other,net):
    w1,b1,w2,b2,w3=net
    neural=np.exp(np.tanh(np.tanh(x@w1+b1)@w2+b2)@w3)
    all_scores=np.column_stack([neural,other])
    return all_scores/all_scores.sum(axis=0)


def logprob(s,order):
    left=s.sum()
    total=0.
    for j in order:
        total+=log(s[j]/left)
        left-=s[j]
    return total


def estimate_draw_effect(training, testing):
    # Nuisance estimates use prior dates only. Shrink the risks within each
    # stratum and require observed exposed and unexposed runners. Adjusted
    # contrasts require exchangeability, consistency and no interference.
    table=defaultdict(lambda:np.zeros((2,2)))
    for _,_,_,order,entries in training:
        for j,(stratum,inside) in enumerate(entries):
            table[stratum][int(inside)]+=[1.,float(j==order[0])]
    by_day=defaultdict(list)
    for day,_,_,order,entries in testing:
        for j,(stratum,inside) in enumerate(entries):
            group=table.get(stratum)
            if group is None or min(group[:,0])<10:
                continue
            prop=(group[1,0]+1)/(group[:,0].sum()+2)
            if not .1<=prop<=.9:
                continue
            mu=(group[:,1]+1)/(group[:,0]+stratum[1])
            y=float(j==order[0])
            phi=mu[1]-mu[0]+(y-mu[1])/prop if inside else mu[1]-mu[0]-(y-mu[0])/(1-prop)
            by_day[day].append(phi)
    return dict(adjusted_difference=float(np.mean([np.mean(v) for v in by_day.values()])) if by_day else None,
                days=len(by_day),overlap=sum(map(len,by_day.values())))


def study(train_file, test_file):
    hist=defaultdict(lambda:deque(maxlen=4)); counts=defaultdict(lambda:[0,0])
    train=examples(races(train_file),hist,counts)
    data=examples(races(test_file),hist,counts)
    days=sorted({r[0] for r in data})
    if not train or len(days)<20 or train[-1][0]>=days[0]:
        raise ValueError('Overlapping or insufficient study periods')
    split=days[len(days)//2]
    net=fit(train)
    tune=[(strengths(x,other,net),order) for day,x,other,order,_ in data if day<split]
    # Tune the mixture on an untouched selection window before final scoring.
    weights=[np.array([i,j,4-i-j])/4 for i in range(5) for j in range(5-i)]
    selected=max(weights,key=lambda w:sum(logprob(s@w,o) for s,o in tune))
    best=max(range(3),key=lambda k:sum(logprob(s[:,k],o) for s,o in tune))
    # Each specialist proposes its top ticket, then scores the other
    # proposals. A separately tuned mixture arbitrates disagreements.
    disagreements=0
    cross_reviews=committee_hits=0
    gains=defaultdict(list); rng=np.random.default_rng(SEED+1)
    strata=defaultdict(lambda:np.zeros((2,2)))
    independent=[0.,0.,0.]
    simulations=observed=flip=races_n=0
    for day,x,other,order,causal in data:
        if day<split:continue
        s=strengths(x,other,net); model=s@selected
        proposals={tuple(np.argsort(-s[:,k],kind='stable')[:3]) for k in range(3)}
        disagreements+=len(proposals)>1
        reviews={}
        for ticket in sorted(proposals):
            reports=[logprob(s[:,k],ticket) for k in range(3)]
            if not all(np.isfinite(reports)):raise ValueError('Invalid expert evaluation')
            cross_reviews+=len(reports)
            reviews[ticket]=float(np.exp(reports)@selected)
        committee_hits+=max(reviews,key=reviews.get)==tuple(order)
        for k in range(3):independent[k]+=logprob(s[:,k],order)
        gains[day].append(logprob(model,order)-logprob(s[:,best],order))
        # Exponential race sampling exactly generates PL orders. Perturb
        # strengths in log space to quantify local top-ticket instability.
        draws=rng.exponential(size=(128,len(model)))/model
        podium=np.argsort(draws,axis=1)[:,:3]
        observed+=int(np.all(podium==order,axis=1).sum())
        simulations+=len(draws)
        perturbed=np.argsort(-(model*np.exp(rng.normal(0,.05,size=(128,len(model))))),axis=1)[:,:3]
        flip+=int(np.any(perturbed!=np.argsort(-model)[:3],axis=1).sum())
        for j,(stratum,inside) in enumerate(causal):
            strata[stratum][int(inside)]+=[1.,float(j==order[0])]
        races_n+=1
    # A conditional association only. Exchangeability and positivity
    # across unobserved race conditions have not been established.
    diffs=[]; sizes=[]
    for v in strata.values():
        if min(v[:,0])>=10:
            diffs.append(v[1,1]/v[1,0]-v[0,1]/v[0,0]);sizes.append(v[:,0].sum())
    daily=np.array([np.mean(v) for v in gains.values()])
    # Contiguous three-day moving-block bootstrap, not independent race draws.
    starts=rng.integers(0,len(daily),(1999,(len(daily)+2)//3))
    replicas=daily[(starts[:,:,None]+np.arange(3))%len(daily)].reshape(1999,-1)[:,:len(daily)].mean(1)
    return dict(version='lab-2',causal=estimate_draw_effect(train,[r for r in data if r[0]>=split]),
      expert_disagreements=disagreements,cross_reviews=cross_reviews,committee_hits=committee_hits,seed=SEED,train=len(train),selection=len(tune),test=races_n,
      weights=dict(zip(NAMES,selected.tolist())),comparator=NAMES[best],gain=float(daily.mean()),
      interval=np.quantile(replicas,[.025,.975]).tolist(),test_days=len(daily),
      log_loss={name:-v/races_n for name,v in zip(NAMES,independent)},
      simulations=simulations,simulated_matches=observed,sensitivity_flip=flip/simulations,
      draw_association=float(np.average(diffs,weights=sizes)) if sizes else None,
      overlap_runners=int(sum(sizes)),fit_epochs=8)
