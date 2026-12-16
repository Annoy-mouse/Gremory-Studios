// Player-facing strings. `en` for stake.com, `sweeps_en` for stake.us social mode (no bet / buy / pay /
// cash / money). Social mode is chosen only by the URL (?social=true), as Engine asks.
const en = {
  spin: 'SPIN', stop: 'STOP', bet: 'BET', balance: 'BALANCE', win: 'WIN', totalWin: 'TOTAL WIN',
  betUp: 'Increase bet', betDown: 'Decrease bet',
  autoplay: 'Auto Bet', autoTitle: 'Auto Bet', autoCount: 'Number of bets', autoStopBonus: 'Stop when Survive the Week starts',
  autoStopWin: 'Stop if a single win exceeds', autoStart: 'Start', autoStopBtn: 'Stop autoplay', autoLeft: n => `${n} left`,
  turbo: 'Turbo', sound: 'Sound', rules: 'Rules', menu: 'Menu', close: 'Close',
  buyTitle: 'GET BONUS', bonusBtn: 'BONUS', buyCard: x => `Cost: ${x}x bet`,
  confirm: (name, amt) => `Start ${name} for ${amt}?`, confirmYes: 'Confirm', confirmNo: 'Cancel',
  paytable: 'PAYTABLE', pays: 'pay', winsWord: 'Win',
  noFunds: 'Not enough money to place this bet', totalPaid: 'Total paid',
  replayHead: (mode, bet, cost) => `${mode}: BET ${bet}` + (cost ? ` · REAL COST ${cost}` : ''),
  play: 'PLAY', playAgain: 'PLAY AGAIN', replayError: "This replay can't be loaded.",
  connError: "Can't connect to the game server. Reload to try again.", sessionError: 'Your session has ended. Reload the game.',
  genericError: 'Something went wrong. Reload the game to finish any open round.',
  demo: 'DEMO · real books from the math, fun credits only',
  maxBetLabel: 'BET',
};
const sweeps_en = {
  ...en,
  bet: 'PLAY AMOUNT', betUp: 'Increase play', betDown: 'Decrease play',
  autoplay: 'Autoplay', autoTitle: 'Autoplay', autoCount: 'Number of plays',
  buyTitle: 'GET BONUS', bonusBtn: 'BONUS', buyCard: x => `${x}x play amount`,
  confirm: (name, amt) => `${name} can be played for ${amt}. Play now?`, confirmYes: 'Play now', confirmNo: 'Not now',
  paytable: 'SYMBOL WINS', pays: 'win', noFunds: 'Not enough coins for this play', totalPaid: 'Total won',
  replayHead: (mode, bet, cost) => `${mode}: PLAY ${bet}` + (cost ? ` · REAL COST ${cost}` : ''),
  demo: 'DEMO · real rounds from the math, fun coins only',
  maxBetLabel: 'PLAY',
};

export const MODE_NAMES = {
  base: 'Base game', bonus: 'Get Bonus', day4: 'Day 4 Start', shield: 'Beekeeper Bonus',
  bloom: 'Bloom Season', maxwin: 'Last Stand', breach: 'Swarm Spin',
};
export const MODE_BLURB = {
  bonus: 'The Basic bonus: Survive the Week from Day 1.',
  day4: 'Start on Day 4 at x4, Knock at the Door first, with a Bloom on about a third of the spins. Up to 4 Days.',
  shield: 'The Super bonus (4 Broadcasts): one Shield from the start and a Bloom on about half the spins.',
  bloom: 'The Epic bonus (5 Broadcasts): one Shield and a Blighted Bloom on every free spin, bigger Bloom values.',
  maxwin: 'The max-win bonus: 3 Shields and a Bloom on every free spin, from a table weighted toward the 15,000x top prize.',
  breach: 'One spin with a guaranteed Swarm Breach of 5 to 8 Wilds.',
};
export const SYMBOL_NAMES = {
  H1: 'Fuel Can', H2: 'Crowbar', H3: 'Flashlight', H4: 'Bug Spray', L1: 'Canned Food', L2: 'Snacks',
  L3: 'Batteries', L4: 'Keys', W: 'Beeswax Wild', F: 'Blighted Bloom', S: 'Emergency Broadcast', Z: 'Zombee Swarm',
};

export let T = en;
export let social = false;
export function setSocial(on) { social = !!on; T = on ? sweeps_en : en; }

// One currency formatter for every amount the player sees.
const SYMBOLS = { USD: '$', EUR: '€', GBP: '£', CAD: 'CA$', MXN: 'MX$', AUD: 'A$', BRL: 'R$', JPY: '¥', INR: '₹', KRW: '₩', TRY: '₺' };
const DECIMALS = { JPY: 0, KRW: 0, BTC: 8, ETH: 6, LTC: 6, DOGE: 2, USDT: 2 };
const SOCIAL_CODES = { XSC: 'SC', XGC: 'GC', SC: 'SC', GC: 'GC' };
export let currency = 'XGC';
export function setCurrency(c) { currency = (c || 'XGC').toUpperCase(); }
export function money(amount) {
  const code = currency;
  let dec = DECIMALS[code] ?? 2;
  // show extra decimals for sub-cent wins instead of rounding them to 0.00
  if (dec === 2 && amount > 0 && amount < 0.01) dec = 4;
  const num = Number(amount).toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec });
  if (SOCIAL_CODES[code]) return `${num} ${SOCIAL_CODES[code]}`;
  if (social) return `${num} ${code}`; // never a "$" in social mode
  if (SYMBOLS[code]) return `${SYMBOLS[code]}${num}`;
  return `${num} ${code}`;
}
export const mult = x => `${Number(x).toLocaleString('en-US', { maximumFractionDigits: 2 })}x`;
