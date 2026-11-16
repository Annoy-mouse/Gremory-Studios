"""Describe a game's mathematics configuration by loading its GameConfig.

Usage (cwd = workspace root): python gs_describe.py <workspace> <game_id>
Prints one JSON object. Builds GameConfig and the game's OptimizationSetup
(which only fills opt_params); does not simulate or write results.
"""

import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gs_common import add_game_to_path, check_sdk_root  # noqa: E402


def as_jsonable(value):
    try:
        json.dumps(value)
        return value
    except TypeError:
        if isinstance(value, dict):
            return {str(k): as_jsonable(v) for k, v in value.items()}
        if isinstance(value, (list, tuple, set)):
            return [as_jsonable(v) for v in value]
        return str(value)


def main():
    workspace, game_id = os.path.abspath(sys.argv[1]), sys.argv[2]
    add_game_to_path(workspace, game_id)
    check_sdk_root(workspace)

    from game_config import GameConfig  # type: ignore

    config = GameConfig()
    out = {
        "gameId": config.game_id,
        "workingName": getattr(config, "working_name", None) or getattr(config, "game_name", None),
        "providerName": getattr(config, "provider_name", None),
        "rtp": getattr(config, "rtp", None),
        "wincap": getattr(config, "wincap", None),
        "numReels": getattr(config, "num_reels", None),
        "numRows": as_jsonable(getattr(config, "num_rows", None)),
        "winType": getattr(config, "win_type", None),
        "paytable": [],
        "specialSymbols": as_jsonable(getattr(config, "special_symbols", {})),
        "freespinTriggers": as_jsonable(getattr(config, "freespin_triggers", {})),
        "reelSets": sorted(list(getattr(config, "reels", {}).keys())),
        "betModes": [],
        "optimization": None,
    }
    for (kind, sym), pay in getattr(config, "paytable", {}).items():
        out["paytable"].append({"kind": kind, "symbol": sym, "pay": pay})

    for bm in config.bet_modes:
        dists = []
        for d in bm.get_distributions():
            dists.append(
                {
                    "criteria": d.get_criteria(),
                    "quota": d.get_quota(),
                    "fixedAmount": d.get_fixed_amt(),
                    "winCriteria": as_jsonable(getattr(d, "_win_criteria", None)),
                    "conditions": as_jsonable(getattr(d, "_conditions", None)),
                }
            )
        out["betModes"].append(
            {
                "name": bm.get_name(),
                "cost": bm.get_cost(),
                "rtp": bm.get_rtp(),
                "wincap": bm.get_wincap(),
                "isFeature": bm.get_feature(),
                "isBuyBonus": bm.get_buybonus(),
                "autoCloseDisabled": bm.get_auto_close_disabled(),
                "distributions": dists,
            }
        )

    try:
        from game_optimization import OptimizationSetup  # type: ignore

        OptimizationSetup(config)
        out["optimization"] = as_jsonable(config.opt_params)
    except Exception as exc:  # noqa: BLE001
        out["optimizationError"] = f"{type(exc).__name__}: {exc}"

    print(json.dumps(out))


if __name__ == "__main__":
    main()
