import subprocess
from optimization_program.run_script import OptimizationExecution
from run import GameConfig
from game_optimization import OptimizationSetup

config = GameConfig()
OptimizationSetup(config)
modes = ["base", "soul_collect_3", "soul_collect_4", "souls_choice", "eternal_soul_collect"]
try:
    OptimizationExecution.run_all_modes(config, modes, 1)
except subprocess.CalledProcessError as e:
    print("RUST FAILED, exit code", e.returncode)
    print("--- STDOUT ---")
    print(e.stdout)
    print("--- STDERR ---")
    print(e.stderr)
    raise SystemExit(1)
