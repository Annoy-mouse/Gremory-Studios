"""Picks a small, weighted sample of the published books for the front end's demo mode (no RGS).

    python make_demo_books.py <library/publish_files> <out dir> [per_bucket_base] [per_bucket_buy]
    DEMO_MODES=a,b python make_demo_books.py ...   (just those modes; Bonus Hunt modes sample like base)

Books are grouped by payout band (0x, under 1x, 1-2x, ... 5,000x, as multiples of the mode's cost). Each band
keeps its exact published probability; inside a band, the sampled books share it evenly. So the demo plays
real books at the real chance of each band. The demo's RTP is close to, not exactly, the published RTP, and
bands that are rarer than 1 in a few hundred thousand still appear in the sample (at their true chance).
The demo is for showing the game. The published lookup tables are what the RGS pays.
"""
import csv, gzip, io, json, os, random, sys
import zstandard

TIER_BOOKS = 4
BANDS = [0, 1e-9, 1, 2, 5, 10, 20, 50, 100, 250, 500, 1000, 2500, 5000, 1e12]




def main():
    pub, out = sys.argv[1], sys.argv[2]
    k_base = int(sys.argv[3]) if len(sys.argv) > 3 else 120
    k_buy = int(sys.argv[4]) if len(sys.argv) > 4 else 40
    index = json.load(open(os.path.join(pub, "index.json")))
    os.makedirs(out, exist_ok=True)
    summary = {}
    only = [x for x in os.environ.get("DEMO_MODES", "").split(",") if x]   # optional: just these modes
    for m in index["modes"]:
        mode, cost = m["name"], m["cost"]
        if only and mode not in only: continue
        rows = [(int(a), int(b), int(c)) for a, b, c in csv.reader(open(os.path.join(pub, f"lookUpTable_{mode}_0.csv")))]
        tot = sum(w for _, w, _ in rows)
        cap = 5000 * 100
        groups = {}
        for bid, w, pay in rows:
            # bands on the multiple of the BET (not of the cost) so the 5,000x cap is its own band
            m_ = pay / 100
            if pay >= cap:
                g = "cap"
            elif m_ == 0:
                g = "0"
            else:
                g = next(f"{lo}-{hi}" for lo, hi in zip(BANDS[1:-1], BANDS[2:]) if m_ < hi)
            groups.setdefault(g, []).append((bid, w, pay))
        rng = random.Random(f"demo-{mode}")
        k = k_base if mode == "base" or mode.startswith("bonus_hunt") else k_buy
        # bonus tiers (3 Basic, 4 Super, 5 Epic, 6 Hidden): make sure a few books of each are in the sample,
        # even the rare ones, so the demo can show every tier's reveal. They still share their band's chance.
        must = set()
        rec_path = os.path.join(pub, "..", "forces", f"force_record_{mode}.json")
        if os.path.exists(rec_path):
            wt = {bid: w for bid, w, _ in rows}
            for e in json.load(open(rec_path)):
                sk = {d["name"]: d["value"] for d in e["search"]}
                if "tier" in sk and len(sk) == 2:
                    ids = sorted(e["bookIds"], key=lambda b: -wt.get(b, 0))[:400]
                    must.update(rng.sample(ids, min(TIER_BOOKS, len(ids))))
        picks = {}
        for g, items in groups.items():
            p = sum(w for _, w, _ in items) / tot
            # weighted sample without replacement inside the band
            chosen = []
            pool = list(items)
            for bid, w, pay in items:
                if bid in must:
                    chosen.append((bid, pay))
            pool = [it for it in pool if it[0] not in must]
            for _ in range(min(k, len(pool))):
                s = sum(w for _, w, _ in pool)
                r = rng.random() * s
                acc = 0
                for i, (bid, w, pay) in enumerate(pool):
                    acc += w
                    if acc >= r:
                        chosen.append((bid, pay))
                        pool.pop(i)
                        break
            # keep the band's exact probability AND its exact average payout: a small linear tilt inside the band
            true_mean = sum(w * pay for _, w, pay in items) / sum(w for _, w, _ in items)
            xs = [pay for _, pay in chosen]
            ms = sum(xs) / len(xs)
            var = sum((x - ms) ** 2 for x in xs) / len(xs)
            c = (true_mean - ms) / var if var > 0 else 0.0
            ws = [max(1 + c * (x - ms), 0.05) for x in xs]
            for _ in range(50):  # re-solve after clipping
                sw = sum(ws); m2 = sum(w * x for w, x in zip(ws, xs)) / sw
                if abs(m2 - true_mean) < 1e-6 * max(true_mean, 1) or var == 0:
                    break
                c += (true_mean - m2) / var
                ws = [max(1 + c * (x - ms), 0.05) for x in xs]
            sw = sum(ws)
            for (bid, pay), w in zip(chosen, ws):
                picks[bid] = (p * w / sw, pay)
        # read the chosen books
        books = {}
        with open(os.path.join(pub, f"books_{mode}.jsonl.zst"), "rb") as f:
            for line in io.TextIOWrapper(zstandard.ZstdDecompressor().stream_reader(f), encoding="utf-8"):
                if '"id": ' not in line[:20]:
                    pass
                b = json.loads(line)
                if b["id"] in picks:
                    books[b["id"]] = b
                    if len(books) == len(picks):
                        break
        rtp = sum(p * pay for p, pay in picks.values()) / 100 / cost
        with gzip.open(os.path.join(out, f"{mode}.json.gz"), "wt", encoding="utf-8", compresslevel=9) as f:
            f.write("[\n")
            ids = sorted(picks)
            for i, bid in enumerate(ids):
                rec = {"p": picks[bid][0], **books[bid]}
                f.write(json.dumps(rec, separators=(",", ":")) + (",\n" if i < len(ids) - 1 else "\n"))
            f.write("]\n")
        summary[mode] = {"books": len(picks), "demo_rtp": rtp, "bands": {g: len(v) for g, v in groups.items()}}
        print(f"{mode}: {len(picks)} demo books, demo RTP {rtp:.4%}")
    json.dump(summary, open(os.path.join(out, "summary.json"), "w"), indent=1)


if __name__ == "__main__":
    main()
