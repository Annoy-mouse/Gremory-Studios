# Math status

Mirror of the project doc `math_rev2_status.md` (rev 4 books optimized, 2026-11-13). Keep this in sync after each math pass.

- All five modes RTP 0.96000; check_books ALL MODES OK.
- Pipeline: run.py -> make_configs.py -> run_optimizer.py -> report.py / pacing.py / check_books.py / scatter_stats.py
- Minimum cluster 6. Max 6 scatters. 5-scatter tie-break 40% Pearly Gates / 60% River Styx.
- Soul's Choice branches 40% nothing / 27% Pearly Gates / 27% River Styx / 6% Six to Heaven; keeps in-feature upgrades.
- Soul Collect 3 volatility accepted as is.

See docs/TODO.md for open items.
