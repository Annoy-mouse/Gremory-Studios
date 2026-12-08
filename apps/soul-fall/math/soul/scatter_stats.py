"""How often do late Scatters really show up (weighted by the optimizer)."""
import csv, json, os
import zstandard

BASE = os.path.join("games", "soul", "library", "publish_files")
MODES = ["base", "soul_collect_3", "soul_collect_4", "souls_choice", "eternal_soul_collect",
         "bonus_enhancer_3", "bonus_enhancer_5"]


def weights(mode):
    w = {}
    with open(os.path.join(BASE, "lookUpTable_%s_0.csv" % mode)) as f:
        for r in csv.reader(f):
            w[int(r[0])] = float(r[1])
    return w


def books(mode):
    path = os.path.join(BASE, "books_%s.jsonl.zst" % mode)
    with open(path, "rb") as f:
        text = zstandard.ZstdDecompressor().stream_reader(f).read().decode("utf-8")
    for line in text.splitlines():
        if line.strip():
            yield json.loads(line)


def pct(x, tot):
    return "%6.2f%%" % (100.0 * x / tot) if tot else "   n/a"


for mode in MODES:
    w = weights(mode)
    tot = sum(w.values())
    casc = feat = upg = 0.0
    triggers, finals, steps = {}, {}, {}
    for b in books(mode):
        wt = w.get(b["id"], 0.0)
        if wt <= 0:
            continue
        ev = b["events"]
        if any(e["type"] == "scatterLanding" and e.get("context") == "cascade" for e in ev):
            casc += wt
        ups = [e["upgrade"] for e in ev if e["type"] == "scatterLanding" and e.get("upgrade")]
        trig = [e["feature"] for e in ev if e["type"] == "freegame_trigger"]
        if trig:
            feat += wt
            triggers[trig[0]] = triggers.get(trig[0], 0.0) + wt
            final = ups[-1]["to"] if ups else trig[0]
            finals[final] = finals.get(final, 0.0) + wt
        if ups:
            upg += wt
            for u in ups:
                k = "%s -> %s" % (u["from"], u["to"])
                steps[k] = steps.get(k, 0.0) + wt
    print("\n=== %s ===" % mode)
    print("rounds with a Scatter landing on a cascade refill : %s" % pct(casc, tot))
    print("rounds that trigger a feature                      : %s" % pct(feat, tot))
    print("feature rounds that were upgraded in the feature   : %s" % pct(upg, feat))
    for name, d in (("triggered as", triggers), ("ended as", finals), ("upgrade steps", steps)):
        for k, v in sorted(d.items(), key=lambda kv: -kv[1]):
            print("  %-14s %-40s %s" % (name, k, pct(v, feat)))
