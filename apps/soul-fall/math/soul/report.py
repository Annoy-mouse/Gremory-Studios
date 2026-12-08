import csv, json, sys
base = "games/soul/library"
COST = {"base": 1, "soul_collect_3": 20, "soul_collect_4": 80, "souls_choice": 100, "eternal_soul_collect": 500,
        "bonus_enhancer_3": 2, "bonus_enhancer_5": 3}
for mode, cost in COST.items():
    rows = []
    with open(f"{base}/publish_files/lookUpTable_{mode}_0.csv") as f:
        for r in csv.reader(f):
            rows.append((int(r[0]), int(r[1]), int(r[2]) / 100.0))
    tot = sum(w for _, w, _ in rows)
    rtp = sum(w * x for _, w, x in rows) / tot / cost
    hit = sum(w for _, w, x in rows if x > 0) / tot
    mx = max(x for _, w, x in rows if w > 0)
    pmax = sum(w for _, w, x in rows if x == mx) / tot
    live = sum(1 for _, w, _ in rows if w > 0)
    print(f"\n=== {mode} (cost {cost}x) ===")
    print(f"books {len(rows)}  with weight>0: {live}")
    print(f"RTP {rtp:.5f}   hit rate {hit:.4f} (1 in {1/hit:.2f})" if hit else f"RTP {rtp:.5f}  no hits")
    print(f"max win {mx:,.2f}x   prob 1 in {1/pmax:,.0f}")
    wmap = {i: (w, x) for i, w, x in rows}
    force = json.load(open(f"{base}/forces/force_record_{mode}.json"))
    by = {}
    for e in force:
        s = {k["name"]: k["value"] for k in e["search"]}
        if "criterion" in s:
            by.setdefault(s["criterion"], set()).update(e["bookIds"])
    print(f"  {'criterion':30s} {'prob':>10s} {'1 in':>12s} {'avg win':>10s} {'rtp part':>10s}")
    for c, ids in sorted(by.items()):
        w = sum(wmap[i][0] for i in ids if i in wmap)
        if w == 0:
            print(f"  {c:30s} {'0':>10s}")
            continue
        avg = sum(wmap[i][0] * wmap[i][1] for i in ids if i in wmap) / w
        print(f"  {c:30s} {w/tot:10.6f} {tot/w:12,.1f} {avg:10.2f} {w*avg/tot/cost:10.5f}")
