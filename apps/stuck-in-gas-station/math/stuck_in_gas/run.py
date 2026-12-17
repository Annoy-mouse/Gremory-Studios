"""Generates every mode's books, then the lookup tables, configs and checks. Run from the SDK root:

    PYTHONPATH=. python games/stuck_in_gas/run.py            # full run (1M base rounds, 300k per bonus mode, 200k Swarm Spin)
    PYTHONPATH=. python games/stuck_in_gas/run.py --quick    # 20k / 4k, for a smoke test
    PYTHONPATH=. python games/stuck_in_gas/run.py --reweight # keep the books; redo configs, weights, checks
                                                             # and report (after a price change: books don't
                                                             # depend on a mode's cost, its weights do)

Steps: 1. books (SDK create_books)  2. configs (index.json, config_fe/be)  3. weights.py writes the published
lookup tables  4. the SDK's own format and statistics checks (utils/rgs_verification)  5. report.py.
"""

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from gamestate import GameState  # noqa: E402
from game_config import GameConfig  # noqa: E402
from src.state.run_sims import create_books  # noqa: E402
from src.write_data.write_configs import generate_configs  # noqa: E402

import weights  # noqa: E402
import report  # noqa: E402

# Mode names match the names players see (Get Bonus, Day 4 Start, ...), as Stake asks; renamed Dec 16 from
# bonus/day4/shield/bloom/maxwin/breach. The library built before then was renamed with rename_modes.py, without
# a rerun: its books and lookup tables are byte-for-byte the same, only the mode names and file names changed.
FULL = {"base": 1_000_000, "get_bonus": 300_000, "day_4_start": 300_000, "beekeeper_bonus": 300_000,
        "bloom_season": 300_000, "last_stand": 300_000, "swarm_spin": 200_000,
        "max_mutation": 100_000,
        "bonus_hunt_5": 500_000, "bonus_hunt_10": 500_000, "bonus_hunt_20": 500_000, "bonus_hunt_40": 500_000}
QUICK = {k: (20_000 if k == "max_mutation" or k in ("base", "swarm_spin") or k.startswith("bonus_hunt") else 4_000) for k in FULL}

if __name__ == "__main__":
    quick = "--quick" in sys.argv
    only = [a for a in sys.argv[1:] if not a.startswith("--")]
    sims = QUICK if quick else FULL
    if only:
        sims = {k: v for k, v in sims.items() if k in only}

    config = GameConfig()
    gamestate = GameState(config)
    os.makedirs(os.path.join(config.library_path, "optimization_files"), exist_ok=True)
    if "--reweight" not in sys.argv:
        create_books(gamestate, config, dict(sims), batch_size=50000, threads=4, compress=True, profiling=False)
    generate_configs(gamestate)
    weights.main(config)
    from utils.rgs_verification import execute_all_tests

    execute_all_tests(config)
    report.main(config)
