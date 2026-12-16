"""Rename the bet modes in an already-built library to the names players see, without touching the math.

Usage: python3 games/stuck_in_gas/rename_modes.py            (or from this folder: python3 rename_modes.py)

Dec 16: Stake asks for the same mode names in the game, the replay window and the math files. The modes were built
as bonus/day4/shield/bloom/maxwin/breach; game_config.py and run.py now use the new names, so the next run.py
writes them directly. This script brings the existing library in line without rerunning anything:

  * renames files: publish_files/books_<mode>.jsonl.zst, publish_files/lookUpTable_<mode>_0.csv,
    lookup_tables/lookUpTable[Segmented]_<mode>.csv, configs/event_config_<mode>.json,
    configs/books_<mode>.verification.json, forces/force_record_<mode>.json
  * rewrites the mode names (and file names) in publish_files/index.json, configs/config.json (bookShelfConfig),
    configs/config_fe_<game>.json (betModes keys), forces/force.json, and the mode keys of report.json,
    stats_summary.json and weights_summary.json

"breach", "shield" and "day4" also appear inside books, event configs and force records as event types and
feature kinds (the Swarm Spin event, a Beekeeper shield, the Day 4 start). Those are not mode names and stay.

Book contents and lookup-table contents hold no mode name, so those files are moved, never rewritten. The script
prints the SHA-256 of every book and lookup table before and after, so you can see they are byte-for-byte the same.
Safe to run twice: names already renamed are skipped.
"""
import hashlib
import json
import os
import sys

RENAME = {
    "bonus": "get_bonus",
    "day4": "day_4_start",
    "shield": "beekeeper_bonus",
    "bloom": "bloom_season",
    "maxwin": "last_stand",
    "breach": "swarm_spin",
}
LIB = os.path.join(os.path.dirname(os.path.abspath(__file__)), "library")


def sha(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def move(folder, pattern):
    for old, new in RENAME.items():
        src = os.path.join(LIB, folder, pattern.format(old))
        dst = os.path.join(LIB, folder, pattern.format(new))
        if os.path.exists(src):
            if os.path.exists(dst):
                sys.exit(f"both {src} and {dst} exist; stopping")
            os.rename(src, dst)


def edit_json(rel, fn):
    path = os.path.join(LIB, rel)
    if not os.path.exists(path):
        return
    with open(path, encoding="utf-8") as f:
        data = json.load(f)
    data = fn(data)
    with open(path, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=4)


def rekey(d):
    return {RENAME.get(k, k): v for k, v in d.items()} if isinstance(d, dict) else d


def fix_index(data):
    for m in data["modes"]:
        old = m["name"]
        new = RENAME.get(old, old)
        m["name"] = new
        m["events"] = f"books_{new}.jsonl.zst"
        m["weights"] = f"lookUpTable_{new}_0.csv"
    return data


def fix_config(data):
    # bookShelfConfig: one entry per bet mode, with its name and the names of its files.
    # The sha256 values stay as they are: the files are only renamed, so their bytes and hashes do not change.
    for m in data.get("bookShelfConfig", []):
        old = m.get("name")
        if old not in RENAME:
            continue
        new = RENAME[old]
        m["name"] = new
        for t in m.get("tables", []):
            t["file"] = t["file"].replace(f"_{old}_", f"_{new}_")
        for key in ("booksFile", "forceFile"):
            if isinstance(m.get(key), dict):
                m[key]["file"] = m[key]["file"].replace(f"_{old}.", f"_{new}.")
    return data


def fix_fe(data):
    data["betModes"] = rekey(data["betModes"])
    return data


def fix_summary(data):
    # these hold one entry per mode, either as dict keys or as list items with a "mode" field
    if isinstance(data, dict):
        data = rekey(data)
        for v in data.values():
            if isinstance(v, list):
                for item in v:
                    if isinstance(item, dict) and item.get("mode") in RENAME:
                        item["mode"] = RENAME[item["mode"]]
    elif isinstance(data, list):
        for item in data:
            if isinstance(item, dict) and item.get("mode") in RENAME:
                item["mode"] = RENAME[item["mode"]]
    return data


def fix_report_md():
    # report.md names each mode in its summary table ("| bonus | ...") and in a heading ("## bonus")
    path = os.path.join(LIB, "report.md")
    if not os.path.exists(path):
        return
    out = []
    with open(path, encoding="utf-8") as f:
        for line in f:
            for old, new in RENAME.items():
                if line.startswith(f"| {old} |"):
                    line = line.replace(f"| {old} |", f"| {new} |", 1)
                elif line.rstrip("\n") == f"## {old}":
                    line = f"## {new}\n"
            out.append(line)
    with open(path, "w", encoding="utf-8") as f:
        f.writelines(out)


def data_hashes():
    pub = os.path.join(LIB, "publish_files")
    return {f: sha(os.path.join(pub, f)) for f in sorted(os.listdir(pub)) if f != "index.json"}


def main():
    before = data_hashes()
    move("publish_files", "books_{}.jsonl.zst")
    move("publish_files", "lookUpTable_{}_0.csv")
    move("lookup_tables", "lookUpTable_{}.csv")
    move("lookup_tables", "lookUpTableSegmented_{}.csv")
    move("configs", "event_config_{}.json")
    move("configs", "books_{}.verification.json")
    move("forces", "force_record_{}.json")
    edit_json("publish_files/index.json", fix_index)
    edit_json("configs/config.json", fix_config)
    edit_json("forces/force.json", rekey)
    for f in os.listdir(os.path.join(LIB, "configs")):
        if f.startswith("config_fe_"):
            edit_json(f"configs/{f}", fix_fe)
    for f in ("report.json", "stats_summary.json", "weights_summary.json"):
        edit_json(f, fix_summary)
    fix_report_md()
    after = data_hashes()

    def mode_of(name):
        for old, new in RENAME.items():
            name = name.replace(f"_{new}.", f"_{old}.").replace(f"_{new}_0.", f"_{old}_0.")
        return name

    print("file (new name)                          same bytes as before")
    ok = True
    for f, h in after.items():
        same = before.get(f, before.get(mode_of(f))) == h
        ok &= same
        print(f"{f:<40} {'yes' if same else 'NO'}")
    print("all books and lookup tables unchanged" if ok else "SOMETHING CHANGED")


if __name__ == "__main__":
    main()
