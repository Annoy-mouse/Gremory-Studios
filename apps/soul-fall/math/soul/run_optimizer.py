import subprocess
import sys
from optimization_program.run_script import OptimizationExecution
from run import GameConfig
from game_optimization import OptimizationSetup
import band_buys

band_buys.main()             # sort each buy's books into payout bands (BUY_TARGETS)
config = GameConfig()
OptimizationSetup(config)
modes = [m.get_name() for m in config.bet_modes]
# optional: only the modes named, e.g. `python run_optimizer.py base,enhancer_3` (the others keep their tables)
if len(sys.argv) > 1:
    wanted = sys.argv[1].split(",")
    unknown = sorted(set(wanted) - set(modes))
    if unknown:
        raise SystemExit(f"unknown modes: {unknown}")
    modes = [m for m in modes if m in wanted]
print("optimizing", ", ".join(modes))
try:
    # SOUL_THREADS: the Rust optimizer's threads (default 1)
    OptimizationExecution.run_all_modes(config, modes, int(__import__("os").environ.get("SOUL_THREADS", "1")))
except subprocess.CalledProcessError as e:
    print("RUST FAILED, exit code", e.returncode)
    print("--- STDOUT ---")
    print(e.stdout)
    print("--- STDERR ---")
    print(e.stderr)
    raise SystemExit(1)
print("now run: python check_buys.py   (each buy against its targets)")
