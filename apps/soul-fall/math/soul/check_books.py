import csv, io, json, sys
import zstandard

base = "games/soul/library/publish_files"
COST = {"base": 1, "soul_collect_3": 20, "soul_collect_4": 80, "souls_choice": 100, "eternal_soul_collect": 500,
        "bonus_enhancer_3": 2, "bonus_enhancer_5": 3}
CAP = 250000 * 100
all_ok = True
for mode, cost in COST.items():
    lut = {}
    with open(f"{base}/lookUpTable_{mode}_0.csv") as f:
        for r in csv.reader(f):
            lut[int(r[0])] = (int(r[1]), int(r[2]))
    seen, bad_pay, bad_tot, bad_fin, over_cap, bad_order = set(), [], 0, 0, 0, 0
    w_sum = 0
    w_pay = 0
    n = 0
    prev = -1
    with open(f"{base}/books_{mode}.jsonl.zst", "rb") as fh:
        for line in io.TextIOWrapper(zstandard.ZstdDecompressor().stream_reader(fh), encoding="utf-8"):
            b = json.loads(line)
            n += 1
            i, pm = b["id"], b["payoutMultiplier"]
            seen.add(i)
            if i <= prev: bad_order += 1
            prev = i
            if i not in lut or lut[i][1] != pm:
                if len(bad_pay) < 5: bad_pay.append((i, pm, lut.get(i)))
                elif len(bad_pay) == 5: bad_pay.append("...")
            if pm > CAP: over_cap += 1
            tot = [e["amount"] for e in b["events"] if e["type"] == "setTotalWin"]
            fin = [e["amount"] for e in b["events"] if e["type"] == "finalWin"]
            if not tot or tot[-1] != pm: bad_tot += 1
            if len(fin) != 1 or fin[0] != pm or b["events"][-1]["type"] != "finalWin": bad_fin += 1
            if i in lut:
                w_sum += lut[i][0]
                w_pay += lut[i][0] * pm
    rtp = w_pay / w_sum / 100 / cost
    ok = (len(seen) == len(lut) == n and set(lut) == seen and not bad_pay and not bad_tot and not bad_fin and not over_cap and not bad_order)
    all_ok &= ok
    print(f"{mode:22s} books {n:7d} lut {len(lut):7d}  payout mismatch {len(bad_pay)}  setTotalWin mismatch {bad_tot}  finalWin problems {bad_fin}  over cap {over_cap}  order {bad_order}  RTP from books {rtp:.5f}  {'OK' if ok else 'FAIL'}")
    for x in bad_pay[:6]: print("   example:", x)
print("\nALL MODES OK" if all_ok else "\nPROBLEMS FOUND")
