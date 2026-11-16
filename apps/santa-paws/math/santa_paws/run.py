"""Santa Paws: simulate, weight, analyse and check the Stake math.

Run from the math-sdk folder:   .\\env\\Scripts\\python.exe games/santa_paws/run.py
Variants:
  run.py smoke        a few thousand rounds per mode (code check, ~1 min)
  run.py raw          simulate only (no weighting / analysis / checks)
  run.py nosims       re-weight and re-check the existing books
  run.py only=bonus_degen   re-simulate some modes only (weighting / checks still cover every mode)
The game's numbers live in math_settings.json; rules in SPEC.md.
"""

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from game_config import GameConfig  # noqa: E402
from gamestate import GameState  # noqa: E402
from natural_weights import apply_natural_weights  # noqa: E402
from src.state.run_sims import create_books  # noqa: E402
from src.write_data.write_configs import generate_configs  # noqa: E402
from utils.game_analytics.run_analysis import create_stat_sheet  # noqa: E402
from utils.rgs_verification import execute_all_tests  # noqa: E402

if __name__ == "__main__":
    num_threads = 8
    batching_size = 10000
    compression = True
    profiling = False

    # rounds simulated per mode (more = smoother weighting, slower run)
    num_sim_args = {
        "base": int(3e5),
        "enhancer": int(3e5),
        "bonus_normal": int(1e5),
        "bonus_super": int(1e5),
        "bonus_epic": int(5e4),
        "bonus_xdrop": int(2e5),
        "bonus_degen": int(2e5),
    }
    probe_spins = 400000
    if "smoke" in sys.argv:
        num_sim_args = {k: 4000 for k in num_sim_args}
        probe_spins = 40000

    run_conditions = {"run_sims": True, "run_weighting": True, "run_analysis": True, "run_format_checks": True}
    if "raw" in sys.argv:
        run_conditions.update(run_weighting=False, run_analysis=False, run_format_checks=False)
    if "nosims" in sys.argv:
        run_conditions.update(run_sims=False)
    target_modes = list(num_sim_args.keys())
    only = [a.split("=", 1)[1].split(",") for a in sys.argv if a.startswith("only=")]
    sim_args = {k: v for k, v in num_sim_args.items() if not only or k in only[0]}

    config = GameConfig()
    gamestate = GameState(config)

    if run_conditions["run_sims"]:
        create_books(gamestate, config, sim_args, batching_size, num_threads, compression, profiling)

    generate_configs(gamestate)

    if run_conditions["run_weighting"]:
        apply_natural_weights(config, target_modes, probe_spins)
        generate_configs(gamestate)

    if run_conditions["run_analysis"]:
        import sdk_patches

        sdk_patches.apply()
        create_stat_sheet(gamestate, custom_keys=[{"symbol": "scatter"}])

    if run_conditions["run_format_checks"]:
        execute_all_tests(config)
