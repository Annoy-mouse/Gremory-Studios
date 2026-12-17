"""
Soul Fall's modes and their prices (x bet), revision 6. The report and check scripts read this so
they never fall out of step with run.py (test_soul.py checks the two agree).
"""
MODE_COST = {
    "base": 1.0,
    # the enhancer slider: 3x / 5x / 7x / 10x / MAX as many features
    "enhancer_3": 2.0,
    "enhancer_5": 3.0,
    "enhancer_7": 4.0,
    "enhancer_10": 5.5,
    "enhancer_max": 8.0,
    # feature buys
    "soul_link": 20.0,
    "soul_tied": 80.0,
    "eternal_soul_collect": 500.0,
    # Soul's Choice tiers
    "souls_choice_125": 125.0,
    "souls_choice_250": 250.0,
    "souls_choice_500": 500.0,
    # revision 7b: the moment buys, one boosted base spin each
    "soul_fall_spin": 25.0,
    "rift_spin": 50.0,
    "scales_spin": 100.0,
    # revision 7c: one soul falls; Heaven pays the max win, Hell pays nothing
    "max_or_nothing": 2000.0,
}
MODES = list(MODE_COST)
WINCAP = 100000.0
