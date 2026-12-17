"""Book events specific to Stuck In: The Gas Station. Rows include the padding row (row 0 is the symbol above
the window), like the SDK's own reveal and winInfo events. Amounts are hundredths of the base bet."""

PAD = 1


def _add(gamestate, event):
    event["index"] = len(gamestate.book.events)
    gamestate.book.add_event(event)


def _pos(reel, row):
    return {"reel": int(reel), "row": int(row) + PAD}


def breach_event(gamestate, cells, mults=()):
    """Base game Breach: these cells became Wilds for this spin (sent after reveal), with their multipliers."""
    _add(gamestate, {"type": "breach", "positions": [_pos(r, w) for r, w in cells], "multipliers": list(mults)})


def expand_event(gamestate, reels, blocked, mults, sticky=(), spills=()):
    """Beeswax Wilds sealed these reels with these multipliers; blocked = Swarm covered by them (they don't count).
    sticky: reels that were already sealed from an earlier spin of the same Day (Sticky Wax).
    spills: [{"from": reel, "to": reel}] Wax Spill in the base game (the "to" reel is also in reels)."""
    _add(gamestate, {
        "type": "expandWild",
        "reels": reels,
        "multipliers": mults,
        "blockedHorde": [_pos(p["reel"], p["row"]) for p in blocked],
        "sticky": list(sticky),
        "spills": [dict(s) for s in spills],
    })


def bloom_event(gamestate, blooms, bloom_sum, line_win, total):
    """Blighted Blooms on a winning spin: their values add up and multiply the spin's line wins.
    lineWin already includes Wild and Day multipliers; total is the spin win after the Blooms."""
    _add(gamestate, {
        "type": "bloomMultiplier",
        "blooms": [dict(_pos(b["reel"], b["row"]), multiplier=int(b["multiplier"])) for b in blooms],
        "multiplier": int(bloom_sum),
        "lineWin": int(round(line_win * 100)),
        "totalWin": int(round(total * 100)),
    })


def day_start_event(gamestate, day, multiplier, spins):
    _add(gamestate, {"type": "dayStart", "day": day, "multiplier": multiplier, "spins": spins})


def knock_event(gamestate, outcome):
    """Day 4 Knock at the Door: stay (door stays shut), survivor (Shield), zombie (Horde starts at 1)."""
    _add(gamestate, {"type": "knock", "outcome": outcome})


def horde_event(gamestate, day, count, landed):
    from game_config import HORDE_LIMIT

    _add(gamestate, {"type": "hordeUpdate", "day": day, "count": int(count), "limit": HORDE_LIMIT, "landed": [_pos(p["reel"], p["row"]) for p in landed]})


def shield_event(gamestate, day, gained=False):
    """gained: a Shield was added (Beekeeper Bonus starts with one, day 0). Otherwise the Shield was used: the
    Swarm meter resets instead of ending the run. shields = Shields left after the event."""
    _add(gamestate, {"type": "shieldGained" if gained else "shieldUsed", "day": day, "shields": int(gamestate.shield)})


def overrun_event(gamestate, day, spin):
    _add(gamestate, {"type": "overrun", "day": day, "spin": int(spin)})


def day_survived_event(gamestate, day):
    _add(gamestate, {"type": "daySurvived", "day": day})


def rescue_event(gamestate, bonus_win, rescue_win):
    _add(gamestate, {"type": "rescue", "bonusWin": int(round(bonus_win * 100)), "rescueWin": int(round(rescue_win * 100))})


def scatter_win_event(gamestate, count, pay):
    _add(gamestate, {"type": "scatterWin", "count": int(count), "amount": int(round(pay * 100))})


def tier_event(gamestate, tier, bonus, count):
    """Which bonus the trigger opens: basic/super/epic/hidden by Scatter count, or the bought one."""
    _add(gamestate, {"type": "bonusTier", "tier": tier, "bonus": bonus, "scatters": int(count)})


def max_attack_event(gamestate, broken):
    """MAX Mutation: the swarm attacks the letters M, A, X (0, 1, 2) in that order. broken = the letter that
    shatters (the attack stops there), or None when all three crack but hold and the Hive Queen rises."""
    _add(gamestate, {"type": "maxAttack", "letters": ["M", "A", "X"], "broken": broken, "mutation": broken is None})
