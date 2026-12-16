# 5. stake.us social-mode version

Every Engine game is considered for stake.us, and **Social Mode is required before release** (FAQ). Detect it only with the `social=true` URL parameter, not the jurisdiction flags in authenticate. In social mode the game loads `sweeps_en.json` in place of `en.json`. English is the only social language. Currencies are XSC ("10.00 SC") and XGC ("10.00 GC"), never with "$".

## Mode names

Engine: "Game mode names must not contain restricted terms such as 'buy', 'bet' or 'pay', and must be named the same in the game, the replay window and the math files." The math's mode names are already social-safe and are the same everywhere:

| Math mode | Shown on stake.com | Shown on stake.us |
|---|---|---|
| `base` | Base game | Base game |
| `bonus_hunt_5` | Bonus Hunt 5x | Bonus Hunt 5x |
| `bonus_hunt_10` | Bonus Hunt 10x | Bonus Hunt 10x |
| `bonus_hunt_20` | Bonus Hunt 20x | Bonus Hunt 20x |
| `bonus_hunt_40` | Bonus Hunt 40x | Bonus Hunt 40x |
| `get_bonus` | Get Bonus | Get Bonus |
| `day_4_start` | Day 4 Start | Day 4 Start |
| `beekeeper_bonus` | Beekeeper Bonus | Beekeeper Bonus |
| `bloom_season` | Bloom Season | Bloom Season |
| `swarm_spin` | Swarm Spin | Swarm Spin |

The soul game file sets `"socialSafe": true`, so soul's validator refuses a mode name or description with a restricted term (`E_SOCIAL_NAME`, `E_SOCIAL_DESCRIPTION`).

## String swaps

Restricted words are matched as whole words, case-insensitive, anywhere a player can see them: buttons, labels, rules, paytable, modals, confirmations, errors, autoplay menus, loading screens and the replay. These are the game's own strings that change:

| Where | stake.com (`en`) | stake.us (`sweeps_en`) |
|---|---|---|
| Spin button | SPIN | SPIN |
| Bet label | BET | PLAY AMOUNT |
| Bet +/− tooltips | Increase bet / Decrease bet | Increase play / Decrease play |
| Autoplay panel | Auto Bet · Number of bets · Stop if a single win exceeds | Autoplay · Number of plays · Stop if a single win exceeds |
| Total line | TOTAL BET | TOTAL PLAY |
| Buy menu title | BUY BONUS | GET BONUS |
| Buy confirmation | Buy Get Bonus for 100.00? | Get Bonus can be played for 100.00 SC. Play now? |
| Buy card price | Cost: 100x bet | 100x play amount |
| Paytable title | PAYTABLE | SYMBOL WINS |
| Rules: pays | "Symbols pay left to right" | "Symbols win left to right" |
| Rules: pay table rows | "5 Fuel Cans pay 7.50" | "5 Fuel Cans win 7.50" |
| Rules: payouts | "Scatter pays 1x, 5x, 25x the total bet" | "Scatter wins 1x, 5x, 25x the total play" |
| Rules: max win | "Maximum win 15,000x the bet" | "Maximum win 15,000x the play amount" |
| Rules: RTP | "Return to player 96.30%" | "Return to player 96.30%" (no restricted word) |
| Rules: modes | "Day 4 Start costs 109x the bet" | "Day 4 Start can be played for 109x the play amount" |
| Bonus summary | "Total paid: 154.30" | "Total won: 154.30" |
| Insufficient balance | "Not enough money to place this bet" | "Not enough coins for this play" |
| Disclaimer | "Malfunction voids all wins and plays…" | unchanged (already uses "plays") |
| Replay header | "BET 1.00 · REAL COST 109.00" | "PLAY 1.00 SC · REAL COST 109.00 SC" |
| Cash / money anywhere | cash, money | coins |

The base labels in the prompt map exactly to Engine's table: bet → play, buy bonus → get bonus, pay → win, cash/money → coins. The other rows of Engine's table matter too, because they turn up in rules text: "purchase" → play, "bought" → instantly triggered, "wager" → play, "credit" → balance, "stake" → play amount, "at the cost of" → for, "cost of" → can be played for, "pays out" → won.

## Things that are easy to miss

- **No text baked into images.** The "WILD" stamp on the Beeswax Wild is fine. Never paint "BUY", "BET" or "PAY" into art, because art can't swap languages.
- **The shared UI package's own labels:** `components-ui-pixi` shows "PLAY BONUS" for the buy button and has a PAYTABLE button. Override both in this game's UI (GET BONUS, SYMBOL WINS) rather than in the package, which every game uses.
- **The replay window** follows `social=true` as well [188].
- **Mode names are displayed as-is** in the buy menu and replay, so they must never be renamed in the front end only.
- **Error messages** from the RGS (`ERR_IPB` and the others) are mapped to our own social-safe strings, never shown raw.
- **Test** with Studio's Social Mode toggle and `currency=XSC` and `currency=XGC`: balance, bet, wins, buy menu, autoplay panel, rules and replay.
