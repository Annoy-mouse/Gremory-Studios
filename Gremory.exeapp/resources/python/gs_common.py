"""Shared helpers for Gremory Studio's Math SDK adapter scripts.

These scripts are shipped with Gremory Studio and are run by the app's main
process only. They never take shell input from the user interface: every
argument is a file path or a JSON job file written by the app.

Structured messages are printed on stdout as single lines prefixed with
"@@GS " followed by JSON, so the app can follow stages without guessing.
Everything else is the SDK's own output and is shown verbatim as the log.
"""

import json
import os
import sys
import time

MARK = "@@GS "


def emit(kind, **data):
    """Print one structured message for Gremory Studio."""
    data["kind"] = kind
    data["t"] = round(time.time(), 3)
    sys.stdout.write(MARK + json.dumps(data, default=str) + "\n")
    sys.stdout.flush()


def add_game_to_path(workspace, game_id):
    """Make the game's own modules importable exactly as its run.py would see them."""
    game_dir = os.path.join(workspace, "games", game_id)
    if not os.path.isdir(game_dir):
        raise SystemExit(f"Game folder not found: {game_dir}")
    for p in (game_dir, workspace):
        if p in sys.path:
            sys.path.remove(p)
    sys.path.insert(0, workspace)
    sys.path.insert(0, game_dir)
    return game_dir


def check_sdk_root(workspace):
    """Fail loudly if Python resolved the SDK's `src` package from somewhere else."""
    import src.config.paths as paths  # noqa: E402  (imported after sys.path set-up)

    resolved = os.path.normcase(os.path.realpath(paths.PROJECT_PATH))
    expected = os.path.normcase(os.path.realpath(workspace))
    if resolved != expected:
        raise SystemExit(
            "The Math SDK code was loaded from the wrong folder.\n"
            f"  expected: {workspace}\n  loaded:   {paths.PROJECT_PATH}\n"
            "This usually means the Python environment has an editable install of the SDK "
            "from another location."
        )
