"""Gremory Studio controlled runner for the Stake Engine Math SDK.

Usage (cwd = workspace root): python -u gs_run.py <job.json>

This performs the same sequence as the SDK's example run.py files, using the
SDK's own functions, with settings chosen in Gremory Studio instead of values
hard-coded in run.py:

    GameConfig -> GameState -> [OptimizationSetup]
    create_books -> generate_configs
    [OptimizationExecution.run_all_modes -> generate_configs]
    [create_stat_sheet]
    [execute_all_tests]
"""

import json
import os
import subprocess
import sys
import time
import traceback

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gs_common import add_game_to_path, check_sdk_root, emit  # noqa: E402


def main():
    with open(sys.argv[1], "r", encoding="utf-8") as f:
        job = json.load(f)

    workspace = os.path.abspath(job["workspace"])
    game_id = job["gameId"]
    os.chdir(workspace)  # SDK writes some files relative to the SDK root
    add_game_to_path(workspace, game_id)
    check_sdk_root(workspace)

    from game_config import GameConfig  # type: ignore
    from gamestate import GameState  # type: ignore
    from src.state.run_sims import create_books
    from src.write_data.write_configs import generate_configs

    stages = job["stages"]
    modes = {k: int(v) for k, v in job["modes"].items()}
    started = time.time()

    emit("stage", stage="setup", label="Loading game configuration")
    config = GameConfig()
    gamestate = GameState(config)
    available = [bm.get_name() for bm in config.bet_modes]
    unknown = [m for m in modes if m not in available]
    if unknown:
        raise SystemExit(f"Unknown bet mode(s) {unknown}. This game has: {available}")

    if stages.get("optimization") or stages.get("analysis"):
        from game_optimization import OptimizationSetup  # type: ignore

        OptimizationSetup(config)

    if stages.get("sims", True):
        emit("stage", stage="sims", label="Simulating outcomes", modes=modes, threads=job["threads"])
        create_books(
            gamestate,
            config,
            dict(modes),
            int(job["batchingSize"]),
            int(job["threads"]),
            bool(job["compression"]),
            False,  # profiling is not supported from Studio
        )

    emit("stage", stage="configs", label="Writing configuration files")
    generate_configs(gamestate)

    if stages.get("optimization"):
        from optimization_program.run_script import OptimizationExecution

        target_modes = job.get("optimizationModes") or list(modes.keys())
        emit("stage", stage="optimization", label="Optimising distributions", modes=target_modes)
        try:
            OptimizationExecution().run_all_modes(config, target_modes, int(job["rustThreads"]))
        except subprocess.CalledProcessError as exc:
            # The SDK captures the optimiser's output; show it instead of losing it.
            print(exc.stdout or "")
            print(exc.stderr or "", file=sys.stderr)
            raise SystemExit(f"The optimiser exited with code {exc.returncode}.")
        except FileNotFoundError as exc:
            raise SystemExit(f"Could not start the optimiser ({exc}). Is Rust/Cargo installed?")
        generate_configs(gamestate)

    if stages.get("analysis"):
        from utils.game_analytics.run_analysis import create_stat_sheet

        emit("stage", stage="analysis", label="Generating analytics")
        create_stat_sheet(gamestate, custom_keys=job.get("customKeys") or [{"symbol": "scatter"}])

    if stages.get("formatChecks"):
        from utils.rgs_verification import execute_all_tests

        emit("stage", stage="formatChecks", label="Running RGS format checks")
        execute_all_tests(config)

    emit("done", seconds=round(time.time() - started, 2), modes=available)


if __name__ == "__main__":  # required on Windows: the SDK uses multiprocessing
    try:
        main()
    except SystemExit as exc:
        if exc.code not in (None, 0):
            emit("error", message=str(exc.code))
        raise
    except BaseException as exc:  # noqa: BLE001
        traceback.print_exc()
        emit("error", message=f"{type(exc).__name__}: {exc}")
        sys.exit(1)
