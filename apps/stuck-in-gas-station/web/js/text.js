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
  // Bonus Hunt (the slider in the bonus menu): base-game spins with the bonus more likely, on until switched off
  huntTitle: 'BONUS HUNT', huntBlurb: 'Normal spins with every bonus more likely. Stays on until you switch it off.',
  huntStep: n => `${n}x`, huntLikely: n => `Every bonus ${n}x as likely`, huntOdds: k => `A bonus about every ${k} spins`,
  huntPrice: (x, amt) => `${amt} per spin (${x}x bet)`, huntActivate: 'Turn on', huntSwitch: s => `Switch to ${s}`,
  huntOff: 'Turn off', huntIsOn: 'On now',
  huntConfirm: (name, amt) => `Turn on ${name}? Every spin costs ${amt} until you switch it off.`,
  totalBet: 'TOTAL BET', offTag: 'OFF',
  // bonus menu (posters)
  bmBuy: 'BUY', bmActivate: 'ACTIVATE', bmConfirm: 'CONFIRM', bmCancel: 'CANCEL', bmShort: 'NOT ENOUGH',
  bmTurnOff: 'TURN OFF', bmOn: 'ON NOW', xBet: x => `${x}× BET`,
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
  huntPrice: (x, amt) => `${amt} per spin (${x}x play amount)`,
  huntConfirm: (name, amt) => `Turn on ${name}? Every spin plays for ${amt} until you switch it off.`,
  totalBet: 'TOTAL PLAY',
  bmBuy: 'PLAY', xBet: x => `${x}× PLAY`,
};

export const MODE_NAMES = {
  base: 'Base', get_bonus: 'Survive the Week', day_4_start: 'Day 4 Start', beekeeper_bonus: 'Beekeeper Bonus',
  bloom_season: 'Bloom Season', last_stand: 'Last Stand', max_mutation: 'MAX Mutation', swarm_spin: 'Swarm Spin',
  bonus_hunt_5: 'Bonus Hunt 5x', bonus_hunt_10: 'Bonus Hunt 10x', bonus_hunt_20: 'Bonus Hunt 20x', bonus_hunt_40: 'Bonus Hunt 40x',
};
export const MODE_BLURB = {
  get_bonus: 'The Basic bonus: Survive the Week from Day 1.',
  day_4_start: 'Start on Day 4 at x4, Knock at the Door first, with a Bloom on about a third of the spins. Up to 4 Days.',
  beekeeper_bonus: 'The Super bonus (4 Broadcasts): one Shield from the start and a Bloom on about half the spins.',
  bloom_season: 'The Epic bonus (5 Broadcasts): one Shield and a Blighted Bloom on every free spin, bigger Bloom values.',
  last_stand: '3 Shields from the start and 3 to 5 Blighted Blooms on every free spin, from its own table with the biggest Bloom values. The best odds of surviving the Week.',
  max_mutation: 'All or nothing: the swarm attacks the M, A and X. If all three hold, the Zombee mutates into the Hive Queen and pays the 15,000x max win. If one breaks, the round pays nothing.',
  swarm_spin: 'One spin with a guaranteed Swarm Breach of 5 to 8 Wilds.',
};
// One or two lines for each bonus menu poster (the full descriptions stay in MODE_BLURB, for the rules)
export const CARD_BLURB = {
  get_bonus: 'Hold out at the gas station for 7 Days. 3 free spins a Day, and the Day multiplier climbs from x1 to x10.',
  day_4_start: 'Skip the quiet days. Start on Day 4 at x4, with someone at the door and Blooms on a third of the spins.',
  beekeeper_bonus: 'The Beekeeper brings a Shield to block one Overrun, and a Blighted Bloom lands on half the spins.',
  bloom_season: 'The flowers have turned. A Shield to start, and a Blighted Bloom on every spin with bigger values.',
  last_stand: 'Barricade the doors. 3 Shields to start and 3 to 5 Blooms on every spin. The safest way to see Day 7.',
  max_mutation: 'All or nothing. The swarm hits the M, the A and the X. If all three hold, the Hive Queen pays 15,000x.',
  swarm_spin: 'One spin, one Swarm Breach. 5 to 8 Wilds with multipliers crash onto the reels.',
  hunt: 'Normal spins with every bonus more likely. Stays on until you switch it off.',
};
export const SYMBOL_NAMES = {
  H1: 'Fuel Can', H2: 'Crowbar', H3: 'Flashlight', H4: 'Bug Spray', L1: 'Canned Food', L2: 'Snacks',
  L3: 'Batteries', L4: 'Keys', W: 'Beeswax Wild', F: 'Blighted Bloom', S: 'Emergency Broadcast', Z: 'Zombee Swarm',
};

export let T = en;
export let social = false;
export function setSocial(on) { social = !!on; T = on ? sweeps_en : en; }

// One currency formatter for every amount the player sees, from Engine's supported-currency table
// (docs/rgs#supported-currencies): symbol, decimals and whether the symbol goes before or after the amount.
// Unknown codes fall back to "10.00 CODE". Never Intl currency style: codes can be 4-5 letters.
const PRE = { USD: '$', CAD: 'CA$', JPY: '¥', EUR: '€', RUB: '₽', CNY: 'CN¥', PHP: '₱', INR: '₹', IDR: 'Rp', KRW: '₩',
  BRL: 'R$', MXN: 'MX$', TRY: '₺', PEN: 'S/', NGN: '₦', ILS: '₪', TWD: 'NT$', KWD: 'KD', JOD: 'JD', CRC: '₡', SGD: 'SG$',
  MYR: 'RM', BHD: 'BD', PKR: '₨', NZD: 'NZ$', BOB: 'Bs', GHS: 'GH₵', KES: 'KSh', BAM: 'KM', TZS: 'TSh', UGX: 'USh',
  AUD: 'A$', BWP: 'P', GEL: '₾', HNL: 'L', JMD: 'J$', PGK: 'K', TTD: 'TT$', UAH: '₴', XCD: 'EC$', GBP: '£' };
const POST = { DKK: 'kr', PLN: 'zł', VND: '₫', NOK: 'kr', ISK: 'kr', XOF: 'CFA', XGC: 'GC', XSC: 'SC', GC: 'GC', SC: 'SC' };
const DECIMALS = { JPY: 0, IDR: 0, KRW: 0, VND: 0, CLP: 0, ISK: 0, UGX: 0, XOF: 0, SHIB: 0,
  KWD: 3, JOD: 3, TND: 3, OMR: 3, BHD: 3,
  APE: 4, CRO: 4, DOGE: 4, EOS: 4, LINK: 4, POL: 4, SAND: 4, TRUMP: 4, TRX: 4, UNI: 4, XRP: 4,
  BCH: 6, BNB: 6, BTC: 6, ETH: 6, LTC: 6, SOL: 6 };
export let currency = 'XGC';
export function setCurrency(c) { currency = String(c || 'XGC').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 6) || 'XGC'; }
export function money(amount) {
  const code = currency;
  let dec = DECIMALS[code] ?? 2;
  // show extra decimals for sub-cent wins instead of rounding them to 0.00
  if (dec === 2 && amount > 0 && amount < 0.01) dec = 4;
  const num = Number(amount).toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec });
  if (POST[code]) return `${num} ${POST[code]}`;
  if (social) return `${num} ${code}`; // never a "$" in social mode
  if (PRE[code]) return `${PRE[code]}${num}`;
  return `${num} ${code}`;
}
export const mult = x => `${Number(x).toLocaleString('en-US', { maximumFractionDigits: 2 })}x`;
