"""Soul Fall RTP verification, straight from the published files.

    python scripts/verify_rtp.py math/soul/library/publish_files      (needs numpy, zstandard)


For every mode:
  1. exact RTP from the lookup table: sum(weight x payout) / sum(weight) / cost
  2. 10,000,000 simulated spins drawn by the published weights (as Stake's RGS draws them), with the observed RTP,
     its 95% margin, hit rate and biggest win
  3. the books: every book's payoutMultiplier and its finalWin event must equal the lookup table's payout for that id,
     every id in the table must have a book, and no payout may exceed the 100,000x cap (revision 6)
"""
import csv
import io
import json
import os
import re
import sys
import time

import numpy as np
import zstandard

PUB = sys.argv[1]
N = 10_000_000
CAP = 100_000
idx = {m['name']: m for m in json.load(open(os.path.join(PUB, 'index.json')))['modes']}
rng = np.random.default_rng(20261115)
FINAL = re.compile(r'"type":\s*"finalWin",\s*"amount":\s*(\d+)')
HEAD = re.compile(r'^\{"id":\s*(\d+),\s*"payoutMultiplier":\s*(\d+)')

rows = []
for name, info in idx.items():
    t0 = time.time()
    cost = float(info['cost'])
    lut = np.loadtxt(os.path.join(PUB, info['weights']), delimiter=',', dtype=np.int64)
    ids, w, pay = lut[:, 0], lut[:, 1].astype(np.float64), lut[:, 2] / 100.0
    W = w.sum()
    mean = float((w * pay).sum() / W)
    sd = float(np.sqrt((w * (pay - mean) ** 2).sum() / W))
    exact = mean / cost

    # simulation
    cum = np.cumsum(w)
    total, hits, top, done = 0.0, 0, 0.0, 0
    while done < N:
        n = min(2_000_000, N - done)
        picks = np.searchsorted(cum, rng.random(n) * W, side='right')
        p = pay[picks]
        total += float(p.sum())
        hits += int((p > 0).sum())
        top = max(top, float(p.max()))
        done += n
    sim = total / N / cost
    margin = 1.96 * sd / np.sqrt(N) / cost

    # books
    table = dict(zip(ids.tolist(), lut[:, 2].tolist()))
    seen, bad_head, bad_final, missing_final = 0, 0, 0, 0
    with open(os.path.join(PUB, info['events']), 'rb') as fh:
        for line in io.TextIOWrapper(zstandard.ZstdDecompressor().stream_reader(fh), encoding='utf-8'):
            m = HEAD.match(line)
            bid, pm = int(m.group(1)), int(m.group(2))
            seen += 1
            if table.get(bid) != pm:
                bad_head += 1
            f = FINAL.findall(line[-400:]) or FINAL.findall(line)
            if not f:
                missing_final += 1
            elif int(f[-1]) != pm:
                bad_final += 1
    over_cap = int((pay > CAP).sum())
    rows.append(dict(mode=name, cost=cost, exact=exact, sim=sim, margin=margin, hit=hits / N, top=top,
                     tmax=float(pay.max()), books=seen, table=len(ids), bad_head=bad_head, bad_final=bad_final,
                     missing_final=missing_final, over_cap=over_cap, secs=time.time() - t0))
    r = rows[-1]
    print(f"{name:13s} cost {cost:7.1f}x  exact {exact * 100:7.4f}%  sim {sim * 100:7.3f}% ±{margin * 100:.3f}  "
          f"hit {r['hit'] * 100:5.1f}%  top {top:,.0f}x  books {seen:,}/{len(ids):,}  mismatches {bad_head}/{bad_final}/{missing_final}  "
          f"over cap {over_cap}  ({r['secs']:.0f}s)", flush=True)

json.dump(rows, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'rtp_results.json'), 'w'), indent=1)
