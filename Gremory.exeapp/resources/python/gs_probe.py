"""Probe a Python interpreter and (optionally) a Math SDK folder.

Usage: python gs_probe.py [sdk_root]
Prints one JSON object. Imports SDK modules only; never runs simulations or
writes files.
"""

import importlib
import json
import os
import platform
import sys

REQUIRED = ["numpy", "zstandard", "toml", "xlsxwriter"]
OPTIONAL = ["boto3", "matplotlib", "pytest"]

result = {
    "python": {
        "version": platform.python_version(),
        "implementation": platform.python_implementation(),
        "executable": sys.executable,
        "prefix": sys.prefix,
        "basePrefix": getattr(sys, "base_prefix", sys.prefix),
        "isVenv": sys.prefix != getattr(sys, "base_prefix", sys.prefix),
        "bits": 64 if sys.maxsize > 2**32 else 32,
    },
    "packages": {},
    "sdk": None,
}

try:
    from importlib import metadata
except ImportError:  # pragma: no cover
    metadata = None

for name in REQUIRED + OPTIONAL:
    entry = {"required": name in REQUIRED, "installed": False, "version": None, "error": None}
    try:
        importlib.import_module(name)
        entry["installed"] = True
        if metadata:
            try:
                entry["version"] = metadata.version(name)
            except Exception:  # noqa: BLE001
                entry["version"] = None
    except Exception as exc:  # noqa: BLE001
        entry["error"] = f"{type(exc).__name__}: {exc}"
    result["packages"][name] = entry

# Where would `import src` come from without Studio's PYTHONPATH? Detects stale editable installs.
editable = None
if metadata:
    try:
        dist = metadata.distribution("stakeengine")
        direct = dist.read_text("direct_url.json")
        editable = {"installed": True, "directUrl": json.loads(direct) if direct else None}
    except Exception:  # noqa: BLE001
        editable = {"installed": False}
result["editableInstall"] = editable

if len(sys.argv) > 1:
    root = os.path.abspath(sys.argv[1])
    sdk = {"root": root, "importOk": False, "resolvedRoot": None, "modules": {}, "error": None}
    sys.path.insert(0, root)
    try:
        for mod in [
            "src.config.paths",
            "src.state.run_sims",
            "src.write_data.write_configs",
            "utils.rgs_verification",
            "utils.game_analytics.run_analysis",
            "optimization_program.run_script",
        ]:
            try:
                importlib.import_module(mod)
                sdk["modules"][mod] = None
            except Exception as exc:  # noqa: BLE001
                sdk["modules"][mod] = f"{type(exc).__name__}: {exc}"
        import src.config.paths as paths

        sdk["resolvedRoot"] = paths.PROJECT_PATH
        sdk["importOk"] = all(v is None for v in sdk["modules"].values()) and (
            os.path.normcase(os.path.realpath(paths.PROJECT_PATH)) == os.path.normcase(os.path.realpath(root))
        )
    except Exception as exc:  # noqa: BLE001
        sdk["error"] = f"{type(exc).__name__}: {exc}"
    result["sdk"] = sdk

print(json.dumps(result))
