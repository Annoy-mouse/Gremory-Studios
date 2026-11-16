"""Frontend test books for Santa Paws (SPEC.md section 8). Writes test_books/santa_paws_test_books.json.

Run from the math-sdk folder after run.py:   .\\env\\Scripts\\python.exe games/santa_paws/make_test_books.py
Every scenario is a real simulated round picked from the published books, re-checked with verify_math.check_book.
"Hidden pays exactly 4,000x" from the brief is replaced by "Hidden pays its guaranteed 91,500x" (SPEC D12).
"""

import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

from game_config import GameConfig  # noqa: E402
from verify_math import check_book, read_books, Fail  # noqa: E402
from collections import Counter  # noqa: E402


def books(cfg, mode):
    return read_books(os.path.join(cfg.publish_path, f"books_{mode}.jsonl.zst"))


def first(cfg, modes, pred):
    for mode in modes:
        for b in books(cfg, mode):
            if pred(b):
                return mode, b
    return None, None


def ev(book, t):
    return [e for e in book["events"] if e["type"] == t]


def free_spins(book):
    """Split a book's free-game events into spins (lists of events)."""
    spins, cur = [], None
    for e in book["events"]:
        if e["type"] == "updateFreeSpin":
            cur = []
            spins.append(cur)
        elif cur is not None:
            cur.append(e)
    return spins


def spin_has_guaranteed_end(spin):
    """A winning step, then a refill with a new Multiplier Wild, then no win (the chain ends)."""
    for i, e in enumerate(spin):
        if e["type"] == "tumbleBoard" and any(c["name"] == "M" for r in e["newSymbols"] for c in r):
            later = spin[i + 1:]
            if not any(x["type"] == "winInfo" for x in later):
                return True
    return False


def used_mult_cleared(book):
    """A Multiplier Wild in a win, removed by the next tumble, and the spin keeps tumbling (value not reused)."""
    evs = book["events"]
    for i, e in enumerate(evs):
        if e["type"] == "winInfo" and any(w["meta"]["multipliers"] for w in e["wins"]):
            nxt = [x for x in evs[i + 1:] if x["type"] in ("tumbleBoard", "winInfo")]
            if len(nxt) >= 2 and nxt[0]["type"] == "tumbleBoard" and nxt[1]["type"] == "winInfo":
                used = {(p["reel"], p["row"]) for w in e["wins"] for p in w["positions"]}
                if used & {(p["reel"], p["row"]) for p in nxt[0]["explodingSymbols"]}:
                    return True
    return False


def teaser_spin(book):
    for spin in free_spins(book):
        rev = next((e for e in spin if e["type"] == "reveal"), None)
        if rev and sum(1 for r in rev["board"] for c in r if c["name"] == "S") in (1, 2):
            return True
    return False


def main():
    cfg = GameConfig()
    out = []

    def add(name, mode, book, note):
        if book is None:
            print(f"  MISSING: {name}")
            return
        stats = {"tiers": Counter(), "brute": 0, "used_mults": 0, "guarantee_skipped": 0, "retriggers": 0, "hidden_total": []}
        try:
            check_book(book, mode, cfg, stats)
        except Fail as err:
            raise SystemExit(f"{name}: test book fails verification: {err}")
        out.append({"name": name, "mode": mode, "note": note, "payoutMultiplier": book["payoutMultiplier"], "book": book})
        print(f"  {name}: {mode} book {book['id']}, pays {book['payoutMultiplier'] / 100:,.2f}x")

    mode, b = first(cfg, ["bonus_xdrop", "bonus_degen"], lambda b: b["payoutMultiplier"] == 0)
    add("paid_feature_two_mults_zero_pay", mode, b, "Opening grid holds exactly two Multiplier Wilds on different reels; no win.")
    mode, b = first(cfg, ["bonus_super", "bonus_epic"], lambda b: any(spin_has_guaranteed_end(s) for s in free_spins(b)))
    add("guaranteed_refill_ends_chain", mode, b, "A win, then a refill with a guaranteed new Multiplier Wild that forms no win: the spin ends.")
    mode, b = first(cfg, ["bonus_xdrop", "bonus_super", "base"], used_mult_cleared)
    add("used_mult_clears", mode, b, "A Multiplier Wild pays, clears in the next tumble, and the next win is paid without its value.")
    mode, b = first(cfg, ["bonus_normal"], lambda b: teaser_spin(b) and not ev(b, "freeSpinRetrigger"))
    add("bonus_one_or_two_scatters_nothing", mode, b, "Free spins showing one or two Scatters: teases, no award.")
    mode, b = first(cfg, ["bonus_normal", "bonus_super", "bonus_epic"], lambda b: bool(ev(b, "freeSpinRetrigger")))
    add("bonus_three_scatters_retrigger", mode, b, "Exactly three Scatters in a free spin retrigger the same tier (+5 spins).")
    mode, b = first(cfg, ["base", "enhancer"], lambda b: any(e.get("bonus") == "hidden" for e in ev(b, "bonusStart")))
    add("six_scatters_enter_hidden", mode, b, "Six Scatters (one per reel) on a base spin enter the Hidden Bonus.")
    mode, b = first(cfg, ["enhancer", "base"], lambda b: any(e.get("bonus") == "hidden" for e in ev(b, "bonusStart"))
                    and b["payoutMultiplier"] == int(cfg.wincap * 100))
    add("hidden_pays_guaranteed_max", mode, b,
        "Hidden is the guaranteed max-win bonus: the trigger spin's win plus Hidden end exactly on 91,500x "
        "(replaces the brief's 'Hidden pays exactly 4,000x', which cannot happen under SPEC D12).")
    mode, b = first(cfg, ["bonus_degen", "bonus_epic", "base", "enhancer"], lambda b: b["payoutMultiplier"] == int(cfg.wincap * 100))
    add("round_reaches_cap", mode, b, "The round reaches 91,500x: play stops and the book carries the wincap event.")

    path = os.path.join(HERE, "test_books")
    os.makedirs(path, exist_ok=True)
    with open(os.path.join(path, "santa_paws_test_books.json"), "w", encoding="UTF-8") as f:
        json.dump(out, f, indent=1)
    print(f"Wrote {len(out)} test books to test_books/santa_paws_test_books.json")


if __name__ == "__main__":
    main()
