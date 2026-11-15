# Santa Paws — Stake Engine Math Brief (as received, 2026-11-12)

> The studio's original brief, kept unchanged for reference. The agreed rules live in [SPEC.md](SPEC.md). Where the two differ, SPEC.md wins once it is confirmed.

Build **Santa Paws** as a **ways-pay slot with tumbles** using the Stake Engine Math SDK’s Ways example. The game uses a **4×6 grid with 24 visible positions**. Confirm which dimension is the reel count and which is the row count before configuring the math and frontend.

## RTP and maximum win

- **Target RTP: 97.70%–98.00%.** Check Stake Engine’s current published RTP thresholds and any requirements for separately priced modes. Cite the official source, propose an exact target within the range, and get my approval before tuning. Flag anything that needs confirmation from Stake Engine.
- Calculate RTP for the base game and each separately priced mode against **the actual cost of that mode**. For naturally triggered bonuses, report trigger frequency, average payout, and contribution to the triggering mode’s RTP.
- **Maximum win: 91,500× base bet per round**, including all tumbles, bonus spins, and retriggers. At a $0.01 base bet, the cap pays **$915**.
- Inspect the Ways template and explain what `$500`, `500max_1cent`, `100,000×`, and `1,000×` refer to before using any of those settings. At a $0.01 base bet, $500 is a 50,000× payout and 100,000× pays $1,000. The 1,000× buy prices below are expressed as multiples of the base bet.

## Symbols

| Group | Symbols |
|---|---|
| Low pays | A, J, K, Q |
| Premium pays | Santa Dog, Snow Globe, Star, Bell, Teddy Bear, Bone, Gift |
| Highest-paying symbol | Santa Dog |
| Wild | Regular Wild |
| Multiplier Wild | A single symbol type that also acts as a Wild, with values from **2× to 1,000×** unless a mode specifies a higher minimum |
| Scatter | Triggers bonuses and rare retriggers under the rules below |

Propose the paytable and rank the premiums below Santa Dog. Identify the two premiums that join Santa Dog in the Hidden Bonus. Confirm stable symbol IDs with the frontend before generating outcome books.

## Multiplier Wilds and tumbles

- A Multiplier Wild substitutes for regular paying symbols. Its value applies to **every winning connection it participates in during that tumble step**.
- After those wins are paid, the used Multiplier Wild clears with the other winning symbols. **Its value expires immediately, even if the same spin continues into another tumble.** A fresh Multiplier Wild that drops in a refill has its own value and contributes only if it forms part of a new win.
- A reel may hold **at most one visible Multiplier Wild at a time** in every mode. Count any Multiplier Wild already on the reel when placing new ones.
- Randomly sample how many Multiplier Wilds drop and where they land. A refill could drop one or four, depending on eligible reels and open positions. In **Super, Legendary, and Hidden**, a winning tumble guarantees at least one new Multiplier Wild in the next refill when an eligible spot exists. This is a guarantee per refill, including when several wins resolve together. A refill can still produce zero wins and end the chain.
- Before tuning, confirm how to combine values when multiple Multiplier Wilds contribute to the **same win**, what happens to a Wild that did not participate in a win, and how to handle a guaranteed refill with zero eligible reels.

## Bonus tiers and buy prices

| Scatter trigger | Bonus | Direct buy price | Rules |
|---|---|---:|---|
| **3 Scatters** | **Normal Bonus** | **100× base bet** | Increase the chance of winning tumbles and Multiplier Wild drops compared with the base game. |
| **4 Scatters** | **Super Bonus** | **200× base bet** | Use the guaranteed Multiplier Wild refill rule. A refill can still end the chain. |
| **5 Scatters** | **Legendary Bonus** | **1,000× base bet** | Use the Super refill rule. Remove A, J, K, and Q. Keep premiums, regular Wilds, and Multiplier Wilds. |
| **6 Scatters** | **Hidden Bonus** | **Never buyable** | Entry requires six Scatters. Use the Legendary refill rule with only the top three paying symbols, regular Wilds, and Multiplier Wilds, with Scatters available for retriggers. Multiplier Wilds range from **50× to 1,000×**. The total bonus payout, including retriggered spins, must be at least **4,000× base bet**. |

Each buy starts its named bonus directly and uses that tier’s rules. Model each buy as a separate paid mode. **Hidden has no buy mode or purchase option.**

**Free spins and retriggers.** Propose the starting free spins and extra spins per retrigger for each tier. During any active bonus, the grid can show at most **three Scatters at a time**. **Exactly three retrigger the current tier**, including Hidden. One or two are tease symbols and award nothing. Keep retriggers extremely rare in all four tiers. Six Scatters are required for **initial entry** into Hidden. Three are required for a retrigger once inside.

## Paid feature spins

| Mode | Cost per spin | Rules |
|---|---:|---|
| **Multiplier Drop** | **75× base bet** | Guarantee two Multiplier Wilds on the opening grid, on different reels, with randomly sampled values from **2× to 1,000×**. They can land without forming a win. Scatters cannot appear on the opening grid or in any refill. |
| **Degen Spin** | **1,000× base bet** | Guarantee two Multiplier Wilds on the opening grid, on different reels, each worth **50× to 1,000×**. Remove A, J, K, and Q. The spin can pay zero. Scatters cannot appear on the opening grid or in any refill. |
| **Bonus Enhancer** | **3× base bet** | Make entry into any Scatter-triggered bonus **5× as likely as on a regular base spin**, measured across all four tiers combined. Report the combined entry rate and each tier’s rate before and after enhancement. Hidden still requires six Scatters. |

Multiplier Drop and Degen Spin cannot trigger any bonus. Confirm whether their opening grids should contain **exactly two** Multiplier Wilds or **at least two**. Legendary Bonus Buy and Degen Spin are separate modes even though both cost 1,000×.

## What to confirm before tuning

1. **Scatter placement and counting.** Show how six Scatters can qualify on the 4×6 grid. Specify whether multiple Scatters can count on one reel, whether triggers are evaluated on the opening grid, after each refill, or across the tumble chain, and which tier takes precedence if several qualify. Explain how bonus retrigger counting works with the three-Scatter limit.
2. **Multiplier evaluation.** Resolve the open rules above and show a worked example with two Multiplier Wilds participating in one win and a new one dropping on the following tumble.
3. **Hidden Bonus floor and round cap.** Explain how the Hidden Bonus reaches its 4,000× minimum, how the minimum is represented in the outcome book, and how it interacts with the 91,500× round cap if the triggering spin already paid a large win.
4. **Feasibility.** Show any conflicts between the platform’s RTP requirements, target RTP, prices, guaranteed drops, Hidden floor, and max-win cap. Show the math before proposing any changes to these requirements.

Return the **verified Stake Engine requirements, proposed rules, and open decisions first**. Once I confirm them, produce the Math SDK configuration, paytable, reel and symbol weights, multiplier weights, simulation results per mode, and sample outcome books for frontend testing.

Include test outcomes for a paid feature spin with two Multiplier Wilds and zero payout, a guaranteed refill that ends the chain, a used Multiplier Wild clearing without carrying its value forward, one or two bonus Scatters awarding nothing, exactly three bonus Scatters retriggering the same tier, six Scatters entering Hidden, a Hidden Bonus paying exactly 4,000×, and a round reaching the 91,500× cap.
