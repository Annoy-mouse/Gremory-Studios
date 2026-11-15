# Santa Paws — Math Spec (v1.1, confirmed 2026-11-12)

Response to [BRIEF.md](BRIEF.md). Decisions D1–D4 and D10 were made by the studio. D5–D9 and D11 use the proposals below (the studio can still change them). Paytable and weights marked *proposed* are starting points for tuning.

---

## 1. Verified Stake Engine requirements

| Rule | Value | Source |
|---|---|---|
| RTP per mode | **96.00%–96.70%** (Studio rounds to 4 decimals, half away from zero, before checking). Studio "won't accept this math for submission" outside this range. | Stake Engine Math SDK, `utils/rgs_verification.py` → `SUBMISSION_LIMITS` ([StakeEngine/math-sdk](https://github.com/StakeEngine/math-sdk/blob/main/utils/rgs_verification.py)) |
| RTP spread between modes | Every mode within **0.5%** of the base game (their example: base 97.0% → other modes 96.5–97.5%). | Stake Engine FAQ, "Does the 0.5% RTP variation rule apply to all game modes?" (stakeengine.github.io/docs/faq/math/rtp-variation-side-bets; the page now returns 404, text seen in search results only). **Needs confirmation from Stake Engine.** |
| Base mode | One mode must cost exactly **1×**; its standard deviation must be **≥ 0.6**. | `SUBMISSION_LIMITS` |
| Mode cost | At most **50,000×**; risk check flags cost above **5,000×**. | `SUBMISSION_LIMITS`, `RISK_CHECKS` |
| Max win per mode | At most **1,000,000×**; risk check flags a top win above **100,000×**. | `SUBMISSION_LIMITS`, `RISK_CHECKS` |
| Payout format | Book/lookup payouts are integers in hundredths of the bet, in steps of 10, so every non-zero round pays a multiple of **0.1×**, minimum 0.1×. | `rgs_verification.py` payout asserts |
| All outcomes static | Every outcome is a pre-generated book; RTP and stats are computed at publish time. | stakeengine.org/docs/math |
| After approval | No changes to the math model or modes. | stakeengine.org/docs/approval-guidelines |

Stake's public review pages ("Core Requirements", "Submission Checklist", "Math Setup") do not yet list numeric math limits ("This section is still being built"). The SDK's Studio checks are the most specific official statement found.

### Conflict: the 97.70%–98.00% target cannot be submitted

Every value in 97.70–98.00% is **1.0–1.3 points above the 96.70% maximum**.

**Decided (D1): every mode has the same RTP, 96.70%**, the highest RTP Studio accepts. Studio rounds RTP to four decimals before checking, so every mode (base, each bonus buy, Multiplier Drop, Degen Spin, Bonus Enhancer) is tuned until it reads exactly **96.70%** at Studio's rounding. In practice that means landing in 96.6950%–96.7049%, aiming as close to 96.7000% as the book weights allow. The tuning report lists each mode's RTP to six decimals so any difference is visible. With every mode equal, the 0.5% spread rule is met.

## 2. What `$500`, `500max_1cent`, `100,000×` and `1,000×` refer to

These come from the Studio checks in `rgs_verification.py`, not from the Ways example game:

- **`$500` / `500max_1cent`**: the **bet template**, i.e. the max base bet Studio allows, with a 1-cent minimum. Studio picks the highest template at or below `min($1,000, exposure ÷ top win, round-cost limit ÷ top mode cost)`, where the exposure and round-cost limits come from `TEMPLATE_LIMITS` and drop one row for each risk-check category the math fails. "500max_1cent" reads as "$500 max, $0.01 min". The template list itself is only visible in Studio, so this name is inferred. **Needs confirmation in Studio.**
- **`100,000×`**: the **"Top win" risk check**. A mode whose top win exceeds 100,000× fails it. 91,500× passes.
- **`1,000×`**: `MAX_TEMPLATE_BET = 1_000`, meaning Studio never offers a max base bet above **$1,000**. Separately, Santa Paws' most expensive modes (Legendary buy, Degen Spin) cost 1,000×, which sets the round-cost limit.

Max base bet for Santa Paws (top win 91,500×, top cost 1,000×):

| Risk-check categories failed | Exposure / round-cost limit | Max base bet |
|---:|---|---:|
| 0 | $50M / $500k | **$500.00** (limited by 1,000× modes) |
| 1 | $25M / $500k | $273.22 |
| 2 | $15M / $250k | $163.93 |
| 3 | $10M / $100k | $100.00 |

So the **$500 template is reachable only if every mode passes every risk check** (see §6).

## 3. Grid, symbols and IDs (proposed)

- **6 reels × 4 rows** = 24 positions, **4,096 ways**. Wins pay left to right from reel 1, 3–6 of a kind. (4 reels × 6 rows would give only 1,296 ways and would need several Scatters per reel to reach six.)
- **Wilds** (regular and Multiplier) land on **reels 2–6** only, substitute for every paying symbol, never for Scatters.

| ID | Symbol | Group | Hidden Bonus |
|---|---|---|:---:|
| `H1` | Santa Dog | Top premium | ✔ |
| `H2` | Teddy Bear | Premium | ✔ |
| `H3` | Bell | Premium | ✔ |
| `H4` | Star | Premium | |
| `H5` | Snow Globe | Premium | |
| `H6` | Bone | Premium | |
| `H7` | Gift | Premium | |
| `L1`–`L4` | A, K, Q, J | Low | |
| `W` | Wild | Wild | ✔ |
| `M` | Multiplier Wild | Wild + multiplier | ✔ (50×–1,000×) |
| `S` | Scatter | Scatter | ✔ (retriggers) |

The brief lists A, J, K, Q (no 10); the studio's earlier message also had 10. **Proposed: no 10.**

**Proposed paytable** (× base bet **per way**, before tuning):

| Symbol | 3 | 4 | 5 | 6 |
|---|---:|---:|---:|---:|
| H1 Santa Dog | 0.50 | 1.50 | 4.00 | 10.00 |
| H2 Teddy Bear | 0.40 | 1.20 | 3.00 | 7.50 |
| H3 Bell | 0.30 | 1.00 | 2.50 | 6.00 |
| H4 Star | 0.25 | 0.75 | 2.00 | 5.00 |
| H5 Snow Globe | 0.20 | 0.60 | 1.50 | 4.00 |
| H6 Bone | 0.15 | 0.50 | 1.20 | 3.00 |
| H7 Gift | 0.10 | 0.40 | 1.00 | 2.50 |
| L1 A | 0.10 | 0.25 | 0.60 | 1.50 |
| L2 K | 0.10 | 0.20 | 0.50 | 1.20 |
| L3 Q | 0.05 | 0.15 | 0.40 | 1.00 |
| L4 J | 0.05 | 0.10 | 0.30 | 0.80 |

The frontend currently uses the 5×3 sample config (`gameID '0_0_ways'`, symbols H1–H5, L1–L4, W, S). It changes to these IDs before any outcome books are generated.

## 4. Proposed rules

### 4.1 Tumbles
1. Evaluate ways on the grid. Pay every win, then remove every symbol that took part (including Wilds and Multiplier Wilds that were part of a paying way).
2. Remaining symbols drop; new symbols fill from the top (refill).
3. Repeat until a step has no win. Scatters never clear.

### 4.2 Multiplier Wilds
- **At most one visible per reel** in every mode. A reel is *eligible* for a new one only if it has no Multiplier Wild and has at least one open position in this refill.
- **How many drop and where:** each refill samples a count (0–n) from the mode's drop table, then places them on distinct eligible reels, at a random open position on each.
- **Guarantee (Super, Legendary, Hidden):** after any winning step, the next refill contains at least one new Multiplier Wild if any reel is eligible. **Proposed:** if no reel is eligible, the guarantee is skipped for that refill and does not carry over.
- **Values (decided by the studio):** the Multiplier Wild shows one of **2, 3, 4, 5, 10, 25, 50, 100, 200, 500, 1,000**. Hidden and Degen Spin use only **50, 100, 200, 500, 1,000**. How often each value appears is tuned per mode in `math_settings.json` (`mult_weights`).
- **Used Multiplier Wild:** clears with the win; its value is gone, even if the tumble continues.
- **Unused Multiplier Wild (did not take part in a win):** **proposed:** it stays on the grid with its value and may join a win later in the same spin. It still occupies its reel's one slot. It disappears when the spin ends.

**Combining values in one win: decided (D2), values add.**

The SDK's built-in ways evaluator **multiplies** Multiplier Wilds on different reels. Santa Paws **adds** them instead (custom evaluation): each way pays `symbol pay × (sum of the Multiplier Wild values on that way, or 1 if none)`.

**Worked example.** Teddy Bear (H2), 4 of a kind = 1.20× per way.

| Reel | 1 | 2 | 3 | 4 |
|---|---|---|---|---|
| Matching | 2 × H2 | H2 + **M 5×** | H2 + **M 10×** | H2 |

8 ways. With **added** values: ways through neither Multiplier Wild 2 × 1, through M5 only 2 × 5, through M10 only 2 × 10, and through both 2 × (5 + 10) = 2 × 15. Total = 2 + 10 + 20 + 30 = 62, so the win is **62 × 1.20 = 74.4×**.
With **multiplied** values (SDK default): (2) × (1 + 5) × (1 + 10) × (1) = 132, so the win is **158.4×**. Two 1,000× wilds would multiply to **1,000,000×** on a single way. Every such spin then pays the 91,500× cap, which piles RTP into capped wins and risks failing the risk checks.

**Next tumble.** All 5 Teddy Bears and both Multiplier Wilds clear, and the 5× and 10× values are gone. In Super, the refill must contain at least one new Multiplier Wild, say **M 25×** landing on reel 5. If the refill forms a new win through reel 5, the 25× applies to that win only. If the refill forms no win, the chain (and the spin) ends; the 25× was never used and is discarded.

### 4.3 Scatters and bonus triggers
- **Base game and Bonus Enhancer:** at most **one Scatter per reel**, so six Scatters = one on every reel. **Scatters land only on the opening grid of a spin; refills never drop Scatters.** Scatters never clear. (Changed from v1.0's "and in refills" during implementation, so that every tier's odds, and the Enhancer's exact ×5, are exact formulas rather than estimates; confirmed by the studio.)
- **Trigger check: once, after the tumble chain ends**, counting the Scatters on the grid. The count maps to exactly one tier (3 Normal, 4 Super, 5 Legendary, 6 Hidden), so no precedence rule is needed.
- **During any bonus:** at most **3 Scatters visible** (and one per reel). Counted at the end of each free spin's chain: **exactly 3 retrigger the current tier**, while 1 or 2 are teases that pay nothing. Retrigger odds target **≤ 1 in 1,000 free spins** in every tier.
- **Multiplier Drop and Degen Spin:** no Scatters anywhere.

**Proposed free spins:** every tier starts with **10 free spins**; a retrigger adds **+5**.

### 4.4 Bonus tiers

| Tier | Entry | Buy | Board | Multiplier Wilds |
|---|---|---:|---|---|
| Normal | 3 Scatters | 100× | all symbols, richer strips than base | higher drop rate than base, no guarantee |
| Super | 4 Scatters | 200× | all symbols | guaranteed refill drop |
| Legendary | 5 Scatters | 1,000× | **no A K Q J** | guaranteed refill drop |
| Hidden | 6 Scatters | — (never buyable) | **only H1 H2 H3**, W, M, S | guaranteed refill drop, **50×–1,000×** |

### 4.5 Paid feature spins

| Mode | Cost | Proposal |
|---|---:|---|
| Multiplier Drop | 75× | **Exactly two** Multiplier Wilds on the opening grid (different reels, 2×–1,000×); refills use base-game drop rates. No Scatters. No bonus. |
| Degen Spin | 1,000× | **Exactly two** on the opening grid (50×–1,000×); no A K Q J; may pay 0. No Scatters. No bonus. |
| Bonus Enhancer | 3× | **Decided (D4): a bonus, any bonus, is 5× as likely with the Enhancer on**, as on other slots. If a base spin has a 1 in 250 chance of entering a bonus, an Enhancer spin has a 1 in 50 chance. This is done with a natural Scatter boost: Scatters land more often on every reel, tuned so combined bonus entry (all four tiers together) is exactly **5×** the base game's rate. Each tier then scales naturally, so higher tiers rise far more than 5× (estimate: Normal ≈ ×4.8, Super ≈ ×9, Legendary ≈ ×17, Hidden ≈ ×31; final figures come from simulation and are listed in the game rules). Hidden still needs 6 Scatters. Its RTP is still 96.70% at the 3× cost, balanced through base-game wins and book weights. |

### 4.6 Hidden floor and the round cap
- **Decided (D12): Hidden is the guaranteed max-win bonus. Every Hidden round pays exactly 91,500×** (the round cap), counting the triggering spin. Hidden plays its free spins (top three symbols, Wilds, 50×–1,000× Multiplier Wilds with guaranteed refill drops) until the cap is reached and play stops. Only Hidden rounds that reach the cap are published (the SDK's win-criteria redraw); in testing every simulated Hidden round reached it naturally. This replaces D3: the brief's 4,000× floor is always exceeded, so there is no separate hit spin.
- **Round cap:** the whole round (triggering spin, all tumbles, the bonus, retriggers, and any floor top-up) is capped at **91,500×**. When the running total reaches the cap, play stops and the book ends with the SDK's `wincap` event.
- **If the triggering spin already paid a large win:** the round still pays exactly 91,500× in total. Hidden plays until the cap is reached, so Hidden itself pays 91,500× minus the trigger spin's win. If the trigger spin itself reaches the cap during its tumbles, the round ends there and Hidden is not played.

## 5. Bonus trigger odds (opening-grid binomial estimate, before tuning)

With one possible Scatter per reel (probability *p*), entry odds per tier:

| Combined entry | Normal | Super | Legendary | Hidden |
|---|---:|---:|---:|---:|
| Base 1 in 250 (p = 6.13%) | 1 in 263 | 1 in 5,362 | 1 in 205,316 | 1 in 18.9 M |
| ×5 by raising p (p = 10.88%) → 1 in 50 | 1 in 55 (×4.8) | 1 in 598 (×9.0) | 1 in 12,250 (×16.8) | 1 in 601,877 (×31.3) |

Scatters in refills raise these slightly; simulations will report exact figures. Because the Enhancer raises Scatter frequency (D4), **higher tiers grow far faster than 5×**: Hidden ×31 and Legendary ×17. The final odds for every tier, before and after the Enhancer, are reported from simulation.

## 6. Feasibility

| Item | Assessment |
|---|---|
| RTP 97.70–98.00% | **Not submittable** (max 96.70%). Decided: 96.70% in every mode (D1). |
| Max win 91,500× | OK (< 100,000× risk limit, < 1,000,000× hard limit). Exposure at $500 max bet = $45.75M ≤ $50M. |
| 1,000× modes | OK (< 5,000× risk limit). They set the max bet to $500 (round cost $500k). |
| Hidden = guaranteed 91,500× | OK. Hidden is extremely rare (1 in 18.9 M base spins, 1 in 602 k with the Enhancer), so its RTP share is 0.5% of the base game and 5.3% of the Enhancer. Every simulated Hidden round reached the cap naturally. |
| Degen Spin (1,000×) and Legendary buy | Must average 967× (96.7% of 1,000×) per spin. Achievable by tuning Multiplier weights. **Risk:** "Worst 0.1% of rounds, absolute ≤ 50,000×" and "5,000×+ frequency ≤ 5%" will likely fail for these modes. Each failed category lowers the max bet ($500 → $273 → $164). This will only be known after simulation. |
| Multiplied (SDK default) Multiplier Wilds | High risk of many capped rounds and failed tail-risk checks. This is why adding is proposed (D2). |
| Mode count | 7 modes (base, Normal/Super/Legendary buys, Multiplier Drop, Degen, Enhancer). OK. |

## 7. Decisions

- ~~D1 RTP~~ **Decided:** every mode the same, 96.70% at Studio's rounding (as close to 96.7000% as possible).
- ~~D2 Multiplier Wilds in the same win~~ **Decided: add.** Each way pays symbol pay × the sum of its Multiplier Wild values (1 if none).
- ~~D3 Hidden floor~~ **Superseded by D12:** Hidden always pays the 91,500× cap, so the 4,000× floor is always exceeded.
- ~~D4 Bonus Enhancer tier mix~~ **Decided:** natural Scatter boost. Combined entry is ×5, and each tier scales naturally (Hidden ≈ ×31, Legendary ≈ ×17).
- **D5 Grid** (proposal adopted): 6 reels × 4 rows, 4,096 ways.
- **D6 Symbols** (proposal adopted): IDs and ranking in §3; Hidden uses Santa Dog, Teddy Bear and Bell; no "10".
- **D7 Multiplier Drop / Degen** (proposal adopted): exactly two Multiplier Wilds on the opening grid.
- **D8 Unused Multiplier Wild** (proposal adopted): stays with its value and can still be used later in the same spin.
- **D9 Free spins** (proposal adopted): 10 starting spins in every tier, +5 per retrigger, retriggers ≤ 1 in 1,000 free spins.
- ~~D10 Max win~~ **Decided:** 91,500× per round in every mode.
- **D11 Base bonus frequency** (proposal adopted): combined bonus entry about 1 in 250 base spins (Enhancer about 1 in 50).

## 7a. Found while building and tuning (studio to review)

- **Hidden effectively always pays the 91,500× cap.** With only the top three symbols, no regular Wild, and a guaranteed 50×–1,000× Multiplier Wild in every refill, almost every refill wins again. Even at the gentlest settings the brief allows (no opening Multiplier Wilds, exactly one per refill, values weighted towards 50×), a single Hidden free spin reaches the cap about half the time, so a 10-spin Hidden bonus reaches it in practice every time. The brief's 4,000× floor is therefore always exceeded. **Decided (D12): keep it. Hidden is the game's guaranteed max-win bonus (91,500× every time).**
- **Degen Spin has no regular Wild.** With the regular Wild, Degen averaged ~1,130× per 1,000× spin even with the lowest multiplier weights, so 96.70% could not be reached naturally. Without it Degen averages ~960× and is weighted to exactly 96.70%. The brief only removes A, K, Q and J from Degen. **Decided (D13): Degen has no regular Wild.**
- **Bonus Enhancer base game** drops slightly more Multiplier Wilds than the plain base game (opening 3.8% vs 2.8%, refill 2.2% vs 1.7%). Its bonuses are worth exactly the same; this only fills the 3× price to 96.70%.
- **Bonus Scatters:** each reel shows a Scatter with 3.5% on a free spin's opening grid, so exactly three (a retrigger) happens about 1 in 1,300 free spins.
- **Paytable** is now in steps of 0.1× per way (every win is an exact multiple of 0.1×, as Stake requires); the current values are in `math_settings.json`.

## 8. Test outcomes to deliver after confirmation

Paid feature spin with two Multiplier Wilds paying 0 · guaranteed refill that ends the chain · used Multiplier Wild clearing without carrying its value · 1 and 2 bonus Scatters awarding nothing · exactly 3 bonus Scatters retriggering the same tier · 6 Scatters entering Hidden · Hidden paying its guaranteed 91,500× (replaces "Hidden paying exactly 4,000×", which cannot happen under D12) · round reaching the 91,500× cap.
