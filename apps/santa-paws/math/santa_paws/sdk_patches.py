"""Runtime fixes for the pinned Stake Engine math-sdk, applied from our code so the submodule stays unmodified.

1. utils/game_analytics/print_all_results.py, PrintXLSX.write_mode_probs: `idy` is only set inside a loop over
   game types, so a mode with a single game type (every buy / paid spin here) crashes the stats sheet with
   UnboundLocalError. Same one-line fix as the studio's Samurai Sakura SDK copy: start with idy = 0.
"""

import inspect
import textwrap


def apply():
    from utils.game_analytics import print_all_results as par

    method = par.PrintXLSX.write_mode_probs
    if getattr(method, "_santa_paws_patched", False):
        return
    src = textwrap.dedent(inspect.getsource(method))
    anchor = "        for idx, win_range in enumerate(self.global_ranges):"
    anchor = textwrap.dedent(anchor) if anchor not in src else anchor
    marker = "for idx, win_range in enumerate(self.global_ranges):"
    if marker not in src:
        return  # SDK changed; nothing to patch
    indent = src.split(marker, 1)[0].rsplit("\n", 1)[1]
    src = src.replace(indent + marker, indent + "idy = 0\n" + indent + marker, 1)
    namespace = {}
    exec(compile(src, par.__file__, "exec"), par.__dict__, namespace)
    patched = namespace["write_mode_probs"]
    patched._santa_paws_patched = True
    par.PrintXLSX.write_mode_probs = patched
