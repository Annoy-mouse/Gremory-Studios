import inspect
import run
from run import GameConfig
from game_optimization import OptimizationSetup
from src.state.state import GeneralGameState
from src.write_data.write_configs import generate_configs

cls = [c for _, c in inspect.getmembers(run, inspect.isclass)
       if issubclass(c, GeneralGameState) and c is not GeneralGameState][0]
config = GameConfig()
OptimizationSetup(config)
gamestate = cls(config)
generate_configs(gamestate)
print("configs written")
