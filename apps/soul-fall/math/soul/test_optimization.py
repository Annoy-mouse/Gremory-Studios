"""Optimizer-setup checks. Needs the SDK's optimization_program package on the
path (run from the math-sdk root); otherwise the module is skipped."""
import pathlib, sys, unittest, importlib.util

here = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(here))
try:
    import optimization_program.optimization_config  # noqa: F401
    import game_optimization as G
    HAVE = True
except ImportError:
    HAVE = False

spec = importlib.util.spec_from_file_location("T", here / "test_soul.py")
T = importlib.util.module_from_spec(spec); spec.loader.exec_module(T)
R = T.R


class _D:
    def __init__(s, c): s._criteria = c


class _BM:
    def __init__(s, n, dists): s._n, s._distributions = n, dists
    def get_name(s): return s._n
    def get_rtp(s): return 0.964


class _Cfg:
    pass


@unittest.skipUnless(HAVE, "optimization_program not importable")
class TestOptimizationSetup(unittest.TestCase):
    def setUp(self):
        self.opt = G.build_opt_params()
        self.cfg = R.GameConfig()

    def test_sdk_verify_passes(self):
        c = _Cfg()
        c.bet_modes = [_BM(m.name, [_D(d.criteria) for d in m.distributions])
                       for m in self.cfg.bet_modes]
        G.OptimizationSetup(c)
        self.assertEqual(set(c.opt_params), {m.name for m in self.cfg.bet_modes})

    def test_every_criterion_has_a_fence_of_the_same_name(self):
        for m in self.cfg.bet_modes:
            for d in m.distributions:
                self.assertIn(d.criteria, self.opt[m.name]["conditions"])

    def test_rtp_sums_to_target_per_mode(self):
        for name, v in self.opt.items():
            self.assertAlmostEqual(
                sum(c["rtp"] for c in v["conditions"].values()), 0.964, places=5,
                msg=name)

    def test_exact_fences_come_first(self):
        for name, v in self.opt.items():
            seen_other = False
            for key, c in v["conditions"].items():
                exact = c["search_range"][0] == c["search_range"][1] and \
                    c["search_range"] != [-1, -1] and c["search_range"] != (-1, -1)
                if exact:
                    self.assertFalse(seen_other, "%s: %s after non-exact" % (name, key))
                else:
                    seen_other = True

    def test_at_most_one_leftover_fence_and_probabilities_fit(self):
        for name, v in self.opt.items():
            left, p = 0, 0.0
            for c in v["conditions"].values():
                hr = c.get("hr")
                if isinstance(hr, (int, float)):
                    p += 1.0 / hr
                elif c.get("av_win") == R.WINCAP:      # hit rate derived by the optimizer
                    cost = [m.cost for m in self.cfg.bet_modes if m.name == name][0]
                    p += 1.0 / (R.WINCAP / c["rtp"] / cost)
                else:
                    left += 1
            self.assertLessEqual(left, 1, name)
            self.assertLessEqual(p, 1.0 + 1e-9, name)

    def test_mystery_branch_odds_are_exact(self):
        # each feature card is split into payout bands: a card's odds are the sum of its bands
        c = self.opt["souls_choice"]["conditions"]
        got = {}
        for k, v in c.items():
            card = v["force_search"]["criterion"] if v["force_search"] else k
            got[card] = got.get(card, 0.0) + 1.0 / v["hr"]
        for k, want in {"souls_choice_earth_bound": .40, "souls_choice_pearly_gates": .27,
                        "souls_choice_river_styx": .27,
                        "souls_choice_six_to_heaven": .06}.items():
            self.assertAlmostEqual(got[k], want, places=9)
        self.assertAlmostEqual(sum(got.values()), 1.0, places=9)

    def test_buys_pay_back_on_a_quarter_of_buys(self):
        # BUY_TARGETS: the pays_back band is 25% of the classic buys (target 20-30%)
        for mode in ("soul_collect_3", "soul_collect_4", "eternal_soul_collect"):
            c = self.opt[mode]["conditions"]
            back = [v for v in c.values() if v["force_search"].get("band") == "pays_back"]
            self.assertEqual(len(back), 1, mode)
            self.assertAlmostEqual(1.0 / back[0]["hr"], 0.25, places=9)

    def test_typical_buy_is_40_to_60_percent_of_its_price(self):
        # under 40% of the price on fewer than half the buys, under 60% on more than half
        for mode in ("soul_collect_3", "soul_collect_4", "eternal_soul_collect"):
            bands = G.BUY_TARGETS[mode]["bands"]
            under_40 = bands["under_40"][2]
            under_60 = under_40 + bands["40_to_60"][2]
            self.assertLess(under_40, 0.5, mode)
            self.assertGreater(under_60, 0.5, mode)

    def test_every_buy_band_has_a_fence_and_shares_add_up(self):
        for mode, target in G.BUY_TARGETS.items():
            self.assertAlmostEqual(sum(b[2] for b in target["bands"].values()), 1.0, places=9)
            fenced = {v["force_search"].get("band") for v in self.opt[mode]["conditions"].values()
                      if v["force_search"].get("criterion") == target["criterion"]}
            self.assertEqual(fenced, set(target["bands"]), mode)

    def test_wincap_fences_are_exact_payout(self):
        for mode, key in (("base", "wincap"),
                          ("eternal_soul_collect", "eternal_soul_collect_wincap")):
            c = self.opt[mode]["conditions"][key]
            self.assertEqual(tuple(c["search_range"]), (R.WINCAP, R.WINCAP))
            self.assertEqual(c["av_win"], R.WINCAP)


if __name__ == "__main__":
    unittest.main(verbosity=2)
