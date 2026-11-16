"""Validate a publish folder with the Math SDK's own RGS verification functions.

Usage (cwd = workspace root): python gs_validate.py <workspace> <publish_dir>
Reads index.json, every lookup table and every compressed book (full read, no
sidecar shortcut) and prints one JSON object. Never writes files.
"""

import json
import os
import sys
import warnings

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gs_common import check_sdk_root  # noqa: E402


def main():
    workspace, publish_dir = os.path.abspath(sys.argv[1]), os.path.abspath(sys.argv[2])
    sys.path.insert(0, workspace)
    check_sdk_root(workspace)

    from utils import rgs_verification as rv

    with open(os.path.join(publish_dir, "index.json"), "r", encoding="utf-8") as f:
        index = json.load(f)

    out = {"modes": [], "submissionIssues": [], "errors": []}
    stats_list = []
    for mode in index.get("modes", []):
        name, cost = mode["name"], float(mode["cost"])
        entry = {"name": name, "cost": cost, "ok": False, "error": None, "stats": None, "riskFailures": {}}
        try:
            lut = os.path.join(publish_dir, mode["weights"])
            book = os.path.join(publish_dir, mode["events"])
            win_dist, lut_payouts, weight_total, min_win, max_win = rv.verify_lookup_format(lut)
            book_payouts, num_events = rv.verify_books_and_payout_mults(book)
            rv.compare_payout_values(book_payouts, lut_payouts)
            with warnings.catch_warnings():
                warnings.simplefilter("ignore")
                stats = rv.get_lut_statistics(
                    name, win_dist, cost, lut_payouts, weight_total, min_win, max_win, len(lut_payouts)
                )
            stats.name = name
            stats_list.append(stats)
            d = stats.to_dict()
            d.pop("win_distribution", None)
            d.pop("unique_wins", None)
            d["total_book_events"] = num_events
            entry["stats"] = d
            entry["riskFailures"] = {
                check: [{"measure": m, "value": float(v), "limit": float(lim)} for m, v, lim in items]
                for check, items in rv.get_risk_failures(stats).items()
            }
            entry["ok"] = True
        except AssertionError as exc:
            entry["error"] = str(exc) or "Assertion failed"
        except Exception as exc:  # noqa: BLE001
            entry["error"] = f"{type(exc).__name__}: {exc}"
        out["modes"].append(entry)

    if stats_list and len(stats_list) == len(out["modes"]):
        out["submissionIssues"] = rv.verify_submission_limits(stats_list)
    out["limits"] = {"submission": rv.SUBMISSION_LIMITS}
    print("@@GS_RESULT " + json.dumps(out, default=float))


if __name__ == "__main__":
    main()
