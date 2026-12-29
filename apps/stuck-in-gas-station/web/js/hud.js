// Zombee on the Gremory corner HUD, the same one Soul Fall uses: menu, BONUS and balance bottom left; spin, autoplay,
// turbo and bet bottom right; the win under the reels. The HUD is a prebuilt bundle (js/hud/gremory-hud.js; how to
// rebuild it: tools/hud-standalone/README.md); this file feeds it the game's values and turns its buttons into the
// game's actions.
import { mountZombeeHud } from './hud/gremory-hud.js';
import { IMG, state } from './util.js';
import { T, money, social, MODE_NAMES, MODE_BLURB, CARD_BLURB, SYMBOL_NAMES } from './text.js';
import { sfx, setMuted, isMuted, setTurbo } from './audio.js';
import { music } from './music.js';

const HUNT_ORDER = ['bonus_hunt_5', 'bonus_hunt_10', 'bonus_hunt_20', 'bonus_hunt_40'];
const BUY_ORDER = ['get_bonus', 'day_4_start', 'beekeeper_bonus', 'bloom_season', 'last_stand', 'max_mutation', 'swarm_spin'];
const DAY_MULTS = [1, 2, 3, 4, 6, 8, 10];

// Zombee's colours on the drawn "forest" bar (ink outline, hard shadows, like the game's own lettering): a rotten
// purple bar with honey rims, cream text, toxic green when the spin arrow is pressed. No glow.
const THEME = {
  name: 'zombee', look: 'forest',
  accent: '#fff4de', accentInk: '#120a14', accentSoft: 'rgba(255, 182, 39, 0.18)',
  surface: 'rgba(34, 20, 44, 0.97)', surfaceRaised: 'rgba(40, 24, 52, 0.98)', line: 'rgba(255, 182, 39, 0.42)',
  text: '#fff4de', muted: 'rgba(255, 244, 222, 0.66)', danger: '#ffb627', success: '#a6ff3a',
  glow: 'rgba(0, 0, 0, 0)', neon: '#6e4a1a', glyph: '#fff4de', glyphActive: '#a6ff3a',
  titleFont: 'Bangers',
};

// Each bonus card: the art drawn on it, the scene behind it, its colour and volatility (1-5, from each mode's spread
// in README-MATH.md)
const CARD = {
  get_bonus: { icon: 'bee_cluster', accent: '#ffb627', volatility: 4, focus: { x: 40, y: 60 } },
  day_4_start: { icon: 'sym_Z', accent: '#9b8cff', volatility: 4, focus: { x: 50, y: 55 } },
  beekeeper_bonus: { icon: 'glow_shield', accent: '#5fd8ff', volatility: 3, focus: { x: 50, y: 60 } },
  bloom_season: { icon: 'hero_bloom_season', accent: '#ff8a3d', volatility: 2, focus: { x: 55, y: 60 } },
  last_stand: { icon: 'hero_last_stand', accent: '#ff5a3a', volatility: 2, focus: { x: 50, y: 55 } },
  max_mutation: { icon: 'hive_queen', accent: '#a6ff3a', volatility: 5, focus: { x: 50, y: 50 } },
  swarm_spin: { icon: 'sym_W', accent: '#ffd84a', volatility: 3, focus: { x: 50, y: 60 } },
};

function bonuses(app) {
  const buys = BUY_ORDER.map((id, k) => ({
    id, title: MODE_NAMES[id], description: CARD_BLURB[id], costMultiplier: app.costs[id], type: 'buy',
    volatility: CARD[id].volatility, icon: IMG(CARD[id].icon), accent: CARD[id].accent, order: k, layout: 'poster',
    // a bought bonus stays the spin mode until it is switched off; reported as active so the BONUS button shows OFF
    ...(app.feature === id ? { type: 'activate', active: true } : {}),
    backdrop: IMG(`tile_${id}_land`), backdropFocus: CARD[id].focus,
  }));
  const hunt = HUNT_ORDER.map(id => ({
    id, title: T.huntTitle, description: `${CARD_BLURB.hunt} A bonus about every ${app.hunt[id].every} spins.`,
    costMultiplier: app.costs[id], type: 'activate', volatility: 4, icon: IMG('hunt_icon_wide'), accent: '#ffb627',
    group: 'hunt', step: `${app.hunt[id].x}×`, knob: IMG('hunt_knob_face'), knobMark: false, active: app.feature === id,
    layout: 'bar',
  }));
  return [...buys, ...hunt];
}

function info(app) {
  const w = (en, soc) => (social ? soc : en);
  const P = w('pay', 'win');
  const betW = w('bet', 'play amount');
  const BetW = w('Bet', 'Play amount');
  const pt = w('Paytable', 'Symbol wins');
  // highest count first, as Storm Area 51's paytable shows them
  const pay = s => ({ name: SYMBOL_NAMES[s], image: IMG(`sym_${s}`), pays: app.paytable[s].map((v, i) => ({ count: String(i + 3), pays: v })).reverse() });
  const special = (s, note) => ({ name: SYMBOL_NAMES[s], image: IMG(`sym_${s}`), pays: [], note });
  const txt = text => ({ type: 'text', text });
  const head = (text, major) => ({ type: 'heading', text, major });
  const list = items => ({ type: 'list', items });
  const guide = items => ({ type: 'guide', items });
  // pictures: the game's own art (symbols, cards, effects), the board, and captures of the HUD in both registers
  const art = n => IMG(n);
  // looping clips cut from real rounds (assets/img/info/demo, social/ with play-money amounts; css/hud-theme.css shows
  // them full width)
  const demo = n => IMG(social ? `info/demo/social/${n}` : `info/demo/${n}`);
  const hud = name => ({ src: IMG(`info/en/${name}`), socialSrc: IMG(`info/social/${name}`) });
  const hudImg = (name, alt, caption, wide = true) => ({ type: 'image', ...hud(name), alt, caption, wide });
  const cost = m => `${app.costs[m]}x the ${betW}`;
  const scat = app.paytable.S.map(v => `${v}x`).join(', ');
  const DISCLAIMER = 'Malfunction voids all wins and plays. A consistent internet connection is required. In the event of a disconnection, reload the game to finish any uncompleted rounds. The expected return is calculated over many plays. The game display is not representative of any physical device and is for illustrative purposes only. Winnings are settled according to the amount received from the Remote Game Server and not from events within the web browser.';

  return {
    title: 'Zombee: Stuck In: The Gas Station', rtp: `${app.rtp}%`, maxWin: '15,000x',
    sections: [
      // ================================================================ PAYTABLE
      { id: 'paytable', label: pt, blocks: [
        txt(`Values are shown at your current ${betW} for 5, 4 and 3 matching symbols on a line, from the leftmost reel.`),
        { type: 'paytable', symbols: [
          special('W', 'Stands in for every paying symbol and seals its whole reel. Carries a multiplier.'),
          ...['H1', 'H2', 'H3', 'H4', 'L1', 'L2', 'L3', 'L4'].map(pay),
          { ...pay('S'), pays: app.paytable.S.map((v, i) => ({ count: String(i + 3), pays: v })).reverse(), note: `Scatter: ${P}s anywhere. 3 or more start a bonus.` },
          special('F', 'Adds its multiplier to every Bloom on screen and multiplies the spin\'s line wins.'),
          special('Z', 'Survive the Week only. Each one that lands fills the Swarm meter.'),
        ] },
      ] },

      // ================================================================ RULES
      { id: 'rules', label: 'Rules', blocks: [
        head('How to win', true),
        { type: 'image', src: IMG('info/board'), alt: 'The 5 by 4 board', caption: 'The board: 5 reels and 4 rows, with 20 fixed lines.', wide: false },
        txt(`Wins ${P} left to right on adjacent reels, starting from the leftmost reel. Only the highest win on each line is counted; wins on different lines are added together. Values are multiples of the current ${betW}.`),
        { type: 'image', src: IMG('info/paylines'), alt: 'The 20 paylines', caption: 'The 20 fixed lines. The lit square on each reel is the line\'s position, from reel 1 on the left to reel 5 on the right.', wide: false },
        head('How a spin\'s win is worked out'),
        list([
          'Each winning line: symbol value × the sum of the Wild multipliers on the line (x1 if there are none).',
          'In Survive the Week, every line win is also multiplied by the Day multiplier.',
          'If the spin has any line win, the total line win is multiplied by the sum of all Blooms on screen.',
          'Scatter wins are added separately and are not multiplied.',
        ]),

        head('Beeswax Wild', true),
        guide([
          { src: art('sym_W'), title: 'Beeswax Wild', text: 'Substitutes for every paying symbol (not the Emergency Broadcast, Blighted Bloom or Zombee Swarm) and has no win of its own. Multipliers: x1, x2, x3 or x5 in the base game; up to x10 in Survive the Week. On a winning line the multipliers of all its Wilds are added together.' },
          { src: demo('wax_lock'), title: 'Expanding Wax', text: 'A Wild that lands seals its whole reel (reels 2, 3 and 4 in the base game, every reel in Survive the Week): honey-wax pours down and sets behind a steel wax lock, with WILD on its crossbar and the multiplier on its plate. The sealed reel takes the highest multiplier of the Wilds that landed on it. Emergency Broadcasts and Blooms keep their place.' },
          { src: demo('wax_spill'), title: 'Wax Spill (base game)', text: 'When a Wild seals reel 2, 3 or 4, the wax can spill onto one neighbouring reel and seal it too, with the same multiplier (or that reel\'s own higher Wild).' },
        ]),

        head('Swarm Breach', true),
        guide([
          { src: demo('breach'), title: 'Swarm Breach', text: 'On any base-game spin, zombees can smash through the glass: 3 to 6 random symbols crack and crackle, then turn into Beeswax Wilds, each with its own multiplier, for that spin only. Breach Wilds don\'t expand. Emergency Broadcasts and Blooms are never turned.' },
          { src: demo('zombee'), title: 'The Zombee\'s warning', text: 'The zombee beside the reels watches every spin. When a round holds a bonus or a Swarm Breach, he freezes and slams into the glass before the reels stop. He only does this when it is true.' },
        ]),

        head('Blighted Bloom', true),
        guide([
          { src: demo('bloom'), title: 'Blighted Bloom', text: 'Lands on any reel and has no win of its own. Multipliers: x2, x3, x5, x10 or x25 in the base game; x2 up to x100 in Survive the Week and the bonus modes. If the spin has a line win, all Blooms on screen are added together and multiply the spin\'s total line win. With no line win, Blooms do nothing.' },
        ]),

        head('Win celebrations', true),
        guide([
          { src: art('fx/plaque_big'), title: 'Big win', text: `A round that wins 20x the ${betW} or more.` },
          { src: art('fx/plaque_mega'), title: 'Mega win', text: `50x the ${betW} or more.` },
          { src: art('fx/plaque_epic'), title: 'Epic win', text: `150x the ${betW} or more.` },
          { src: art('fx/hex_win_frame'), title: 'Apocalypse win', text: `500x the ${betW} or more.` },
          { src: art('fx/hive_queen_crown'), title: 'Max win', text: `The maximum win of 15,000x the ${betW}.` },
        ]),
        txt('The count-up climbs through each title in turn. Celebrations are for show only and never change a win. Tap to jump to the final amount, and tap again to close it.'),

        head('Return to player and max win', true),
        list([
          `RTP: ${app.rtp}% in every mode: the base game, every bonus and every Bonus Hunt level.`,
          `Maximum win: 15,000x the ${betW} in every mode. A round that reaches it ends at once and ${P}s exactly that.`,
          'Every round is decided by the Remote Game Server before it is shown; nothing you do during the round changes the result.',
          'Turbo, Super Turbo and skipping change only how fast a round is shown.',
        ]),

        head('Controls', true),
        hudImg('bar', 'The controls', 'The controls sit in the bottom corners: Bonus, the menu and your balance on the left; Spin, Autoplay, Turbo and the ' + betW + ' on the right. The win shows under the reels.'),
        head('The controls'),
        guide([
          { ...hud('btn_bonus'), title: 'Bonus', text: 'Opens the bonus menu. While a bought bonus or Bonus Hunt is selected, the button shows OFF; press it to go back to normal spins.' },
          { ...hud('btn_menu'), title: 'Menu', text: 'Opens the menu: music and sound volume, this game info and your history.' },
          { ...hud('readout_balance'), title: 'Balance', text: 'What you have to play with.' },
          { ...hud('readout_win'), title: 'Win', text: 'What the current round has won so far. It is added to your balance when the round ends.' },
          { ...hud('btn_bet'), title: BetW, text: `The arrows step the ${betW} down or up. Tap the amount to choose any ${betW} on a slider.` },
          { ...hud('btn_spin'), title: 'Spin', text: 'Starts a round. Press it again while the reels move to stop them early, or during a win count-up to skip to the end. The space bar also spins.' },
          { ...hud('btn_autoplay'), title: 'Autoplay', text: 'Opens the autoplay settings; press Spin to start. While autoplay runs, Spin stops it.' },
          { ...hud('btn_turbo'), title: 'Turbo', text: 'Each press steps through Off, Turbo (white) and Super Turbo (yellow): quicker spins and shorter celebrations. Results never change.' },
        ]),
        head('Menu'),
        hudImg('panel_menu', 'The menu', 'The menu, opened with the button beside BONUS.', false),
        list([
          'Music: the top slider sets the music volume; slide it to the left to switch the music off.',
          'Sound: the second slider sets the sound effects and win sounds.',
          w('Game info & paytable: opens this page.', 'Game info & win table: opens this page.'),
          'History: your rounds this session.',
        ]),
        head(BetW),
        hudImg('panel_bet', w('Bet amounts', 'Play amounts'), `Tap the ${betW} amount to open its slider. Slide to the ${betW} you want; tap outside to close it.`, false),
        head('Autoplay'),
        hudImg('panel_autoplay', 'Autoplay settings', 'The autoplay settings, opened with the Autoplay button.', false),
        list([
          'Rounds: choose the number of spins: 10, 25, 50, 100, 500 or ∞ (until you stop it).',
          `Stop limits: opens the optional limits. Loss limit stops autoplay once you have lost that much; single win limit stops it when one round wins that much or more; stop on feature stops it when free spins or a bonus start.`,
          'Starting: with the settings open, press Spin. While autoplay runs, Spin shows the spins left; press it to stop at any time.',
        ]),
        head('History and replays'),
        hudImg('panel_history', 'History', 'Your rounds this session.'),
        list([
          `Recent rounds: every round this session, newest first, with its time, mode, ${betW}, win and multiplier.`,
          'Biggest wins: the same rounds, biggest win first.',
          'The ▶ button on a round opens its replay.',
        ]),
        hudImg('panel_replay', 'A replay', `Start replay plays the round again exactly as it happened. No ${betW} is placed and your balance doesn't change. Replay again shows it once more and Back to game returns you to the game.`, false),
        head('Everything else'),
        list([
          'PLAY: on the loading screen, press PLAY to start.',
          'Close (X): every panel has one in its top corner. Esc or a tap outside the panel closes it too.',
          `Tabs along the top of this page switch between ${pt}, Rules and Bonuses.`,
          'Skipping: tap the screen during a bonus banner or a win count-up to move on quicker.',
          'Resume: if a round was left unfinished, the game offers Resume to play it out, or, for a bonus, Skip to result to go straight to its win.',
          'Messages: if something goes wrong, such as a lost connection or a low balance, a message explains it. Reload game restarts the game and picks up any unfinished round; Close or OK dismisses the message.',
        ]),

        head('Disclaimer', true),
        txt(DISCLAIMER),
        txt('© 2026 Gremory Studios.'),
      ] },

      // ================================================================ BONUSES
      { id: 'bonuses', label: 'Bonuses', blocks: [
        head('The Broadcasts and the bonuses', true),
        guide([
          { src: art('sym_S'), title: 'Emergency Broadcast', text: `The Scatter. 3, 4, 5 or 6 anywhere ${P} ${scat} the ${betW} and start a bonus. Reel 3 can show two at once, so 6 can land.` },
          { src: art('card_bonus'), title: 'Basic · 3 Broadcasts', text: 'Survive the Week: 7 Days of free spins, as described below.' },
          { src: art('card_shield'), title: 'Super · 4 Broadcasts', text: 'Beekeeper Bonus: 1 Shield from the start and a Blighted Bloom on about half the free spins.' },
          { src: art('card_bloom'), title: 'Epic · 5 Broadcasts', text: 'Bloom Season: 1 Shield from the start and a Blighted Bloom on every free spin, with bigger Bloom values.' },
          { src: art('hive_queen'), title: 'Hidden · 6 Broadcasts', text: 'Hive Queen: 2 Shields from the start and a Blighted Bloom on every free spin, with the biggest Bloom values. It only starts from Broadcasts.' },
        ]),
        txt('When a bonus is close, the last reels slow down inside an amber frame. Its tag shows what the next Broadcast would bring: ONE MORE!, SUPER?, EPIC? or ???. Every tier is 7 Days with the same Day multipliers, Swarm meter, Knock at the Door and Rescue Helicopter.'),

        head('Survive the Week', true),
        txt(`Each Day is 3 free spins, for up to 7 Days (21 free spins), at the ${betW} that started the bonus.`),
        txt('Beside the reels, the bonus panel shows how the Week is going:'),
        guide([
          { src: demo('days'), title: 'Days', text: 'Day 1 to Day 7 with their multipliers. Done Days are ticked off and today is lit.' },
          { src: art('info/art/panel_meter'), title: 'Swarm meter', text: '3 slots. Each Swarm that counts fills one.' },
          { src: art('info/art/panel_shields'), title: 'Shields', text: 'One shield for each Shield you hold.' },
          { src: art('info/art/panel_spins'), title: 'Free spins and bonus win', text: 'The free spins played out of 21, and everything won in the free spins so far.' },
        ]),
        head('Days and the Day multiplier'),
        txt(`${DAY_MULTS.map((m, i) => `Day ${i + 1} x${m}`).join(' · ')}. Every line win in the free spins is multiplied by the current Day's multiplier. After the third spin of a Day the Swarm meter empties and the next Day starts.`),
        head('Sticky Wax'),
        guide([{ src: demo('sticky'), title: 'Sticky Wax', text: 'A sealed reel is chained and padlocked shut and stays sealed for the rest of that Day, keeping its multiplier; a higher Wild landing on it later raises it. Sticky Wax also blocks Swarms. All Wax melts when a new Day starts.' }]),
        head('The Swarm'),
        guide([
          { src: art('sym_Z'), title: 'Zombee Swarm', text: 'Every Swarm that lands adds 1 to the Swarm meter. A Swarm on a reel sealed by Wax is blocked and doesn\'t count. Swarms appear more often from Day 4 and again from Day 6.' },
          { src: art('bee_cluster'), title: 'One more and they\'re in!', text: 'When the meter reaches 2, this warning shows: the next Swarm that counts uses a Shield, or overruns you if you have none.' },
        ]),
        head('Shields and Overrun'),
        guide([
          { src: demo('shield'), title: 'Shield', text: 'When the meter would reach 3, a Shield is used instead and the meter empties. Each Shield works once, and you keep playing the same Day.' },
          { src: demo('overrun'), title: 'Overrun', text: 'When the meter reaches 3 in one Day with no Shield to stop it, the swarm bursts through and the bonus ends after that spin\'s wins. Everything already won stays won.' },
        ]),
        head('Day 4: Knock at the Door'),
        guide([
          { src: demo('knock'), title: 'Someone knocks', text: 'At the start of Day 4 someone knocks. The round\'s result decides who; there is no choice to make. The door stays shut (nothing changes), a survivor gets in (you gain 1 Shield), or a zombee gets in (Day 4 starts with 1 on the Swarm meter).' },
        ]),
        head('Rescue Helicopter'),
        txt('Survive all 7 Days and the helicopter arrives: everything won in the free spins is doubled.'),
        head('The end of the bonus'),
        txt('The bonus ends after Day 7, or earlier on an Overrun, and shows its total. Survive the Week cannot be retriggered. Nothing carries over between rounds.'),

        head('Bonus menu', true),
        hudImg('panel_bonus', 'The bonus menu', w(`Press BONUS in the bottom left corner to open this menu. Every card shows its art, its volatility, what it does, its price and the BUY button. The ${betW} at the top changes every price.`, `Press BONUS in the bottom left corner to open this menu. Every card shows its art, its volatility, what it does, its amount and the PLAY button. The ${betW} at the top changes every card.`)),
        txt(`Each bonus is a single round that plays out completely, and asks you to confirm its ${w('price', 'amount')} first. The volatility marks on each card (1 to 5) show how swingy it is. If your balance can't cover a card, its button reads BALANCE TOO LOW.`),
        txt(`A bonus you ${w('buy', 'get')} stays selected after its round: the ${betW} shows its ${w('price', 'amount')}, and every spin, autoplay included, plays that bonus again. Press OFF on the BONUS button to go back to normal spins.`),
        guide([
          { src: art('card_bonus'), title: `${MODE_NAMES.get_bonus} · ${cost('get_bonus')}`, text: 'The Basic bonus: Survive the Week from Day 1. It starts with 3 Emergency Broadcasts on the reels.' },
          { src: art('card_day4'), title: `${MODE_NAMES.day_4_start} · ${cost('day_4_start')}`, text: 'Starts on Day 4 at x4: Knock at the Door first, then up to 4 Days (12 free spins), with a Blighted Bloom on about a third of the spins.' },
          { src: art('card_shield'), title: `${MODE_NAMES.beekeeper_bonus} · ${cost('beekeeper_bonus')}`, text: 'The Super bonus: 1 Shield from the start and a Blighted Bloom on about half the free spins. It starts with 4 Broadcasts.' },
          { src: art('card_bloom'), title: `${MODE_NAMES.bloom_season} · ${cost('bloom_season')}`, text: 'The Epic bonus: 1 Shield from the start and a Blighted Bloom on every free spin, with bigger Bloom values. It starts with 5 Broadcasts.' },
          { src: art('card_laststand'), title: `${MODE_NAMES.last_stand} · ${cost('last_stand')}`, text: 'Day 1 with 3 Shields from the start and 3 to 5 Blighted Blooms on every free spin (x2 to x100). The best odds of surviving all 7 Days. It starts with 6 Broadcasts.' },
          { src: art('card_breach'), title: `${MODE_NAMES.swarm_spin} · ${cost('swarm_spin')}`, text: 'One base-game spin with a guaranteed Swarm Breach of 5 to 8 Beeswax Wilds, each with its own multiplier. Every other base-game rule applies, so it can also start a bonus.' },
        ]),
        head(MODE_NAMES.max_mutation, true),
        guide([
          { src: art('card_max'), title: `${MODE_NAMES.max_mutation} · ${cost('max_mutation')}`, text: 'All or nothing, with no reels. The swarm attacks the letters M, A and X one at a time.' },
          { src: demo('max_hold'), title: 'All three hold', text: `The Zombee mutates into the Hive Queen and ${P}s the 15,000x maximum win.` },
          { src: demo('max_broke'), title: 'A letter breaks', text: `The round ends and ${w('pays', 'wins')} nothing.` },
        ]),
        head(T.huntTitle, true),
        guide([{ src: art('hunt_icon'), title: T.huntTitle, text: `Normal spins with every bonus more likely. Pick a level with the slider: ${HUNT_ORDER.map(m => `${app.hunt[m].x}x at ${cost(m)} per spin (a bonus about every ${app.hunt[m].every} spins)`).join('; ')}. ACTIVATE then confirm switches it on. It stays on for every spin, autoplay included, until you switch it off with TURN OFF or the OFF tag on the BONUS button.` }]),
        txt(`The Scatter win of the Broadcasts a bought bonus starts with counts as normal. Hive Queen can only be reached with 6 Broadcasts on a normal spin. RTP is ${app.rtp}% and the maximum win is 15,000x the ${betW} in every mode.`),
      ] },
    ],
  };
}

export function initHud(app, root) {
  const ui = app.ui;
  let win = 0;
  const history = [];   // newest first; each keeps its events so it can be watched again
  const events = new Map();
  let replaying = null;

  const values = () => {
    const busy = app.busy || !!app.auto;
    const cost = app.feature ? app.costs[app.feature] : 1;
    return {
      balance: app.balance, win, bet: app.bet, betOptions: app.levels,
      spinState: replaying ? 'spin_disabled' : busy ? 'stop' : 'spin',
      idle: !busy && !replaying, insufficient: app.balance + 1e-9 < app.bet * cost,
      autoRemaining: app.auto ? app.auto.left + (app.busy ? 1 : 0) : 0, autoTotal: app.auto?.total ?? 0,
      turbo: !!state.turbo, turboLevel: state.turboLevel || 0, sound: !isMuted(), music: music.enabled, bonuses: bonuses(app), spinCost: cost,
      history: history.map(({ id, time, mode, bet, win: w }) => ({ id, time, mode: MODE_NAMES[mode] || mode, bet, win: w, replayable: true })),
      social, fmt: money(0),
    };
  };

  const hud = mountZombeeHud(root, {
    theme: THEME, info: info(app), values: values(),
    actions: {
      spin: () => app.spinPressed(),
      setBet: n => {
        const j = app.levels.findIndex(v => Math.abs(v - n) < 1e-9);
        if (j < 0 || app.busy || app.auto) return;
        app.betIdx = j;
        ui.setBet(app.bet, app.canDown(), app.canUp());
        try { localStorage.setItem('sitgs-bet', String(app.bet)); } catch (e) { /* */ }
      },
      startAutoplay: o => app.startAuto({ left: o.rounds, total: o.rounds, stopOnBonus: o.stopOnFeature, stopOnWin: 0,
        winLimit: o.singleWinLimit, lossLimit: o.lossLimit, startBalance: app.balance }),
      stopAutoplay: () => app.stopAuto(),
      setTurbo: on => setLevel(on ? 1 : 0),
      setTurboLevel: lv => setLevel(lv),
      setSound: on => { setMuted(!on); sync(); },
      setMusic: on => { music.setEnabled(on); sync(); },
      // a bought bonus becomes the spin mode: it plays now, and every spin after plays it again at its cost until
      // the player switches it off (OFF on the BONUS button) or picks another
      buyBonus: id => { app.setFeature(id); if (!app.hunt[id]) app.play(id); },
      deactivateBonus: () => app.setFeature(null),
      replayRound: id => watch(id),
      soundPress: () => sfx.click(),
      format: (n, d) => money(n, d),
    },
  });
  const sync = () => hud.set(values());
  // turbo's two speeds (off, turbo, super turbo), as on Funguy and Storm Area 51; kept between visits
  function setLevel(lv) {
    state.turboLevel = lv; state.turbo = lv > 0; setTurbo(lv > 0);
    try { localStorage.setItem('sitgs-turbo', String(lv)); } catch (e) { /* */ }
    sync();
  }

  // The bundle sizes each bonus price from --len (its length in characters) but never sets it, so every price was
  // sized as 9 characters and long ones (1,000.00 GC, $10,000.00) broke onto two lines. Set it from the text.
  const fitPrices = () => root.querySelectorAll('.pprice .amount').forEach(el => {
    const n = [...el.childNodes].filter(c => c.nodeType === 3 || !c.classList?.contains('sr')).map(c => c.textContent).join('').trim().length;
    if (n && el.style.getPropertyValue('--len') !== String(n)) el.style.setProperty('--len', String(n));
  });
  new MutationObserver(fitPrices).observe(root, { childList: true, characterData: true, subtree: true });

  // every readout the game sets also updates the HUD
  for (const k of ['setBalance', 'setBet', 'setBusy', 'setFeature']) {
    const f = ui[k].bind(ui);
    ui[k] = (...a) => { f(...a); sync(); };
  }
  const setWin = ui.setWin.bind(ui);
  ui.setWin = v => { setWin(v); win = v; sync(); };

  // history: every finished round, its events kept for replays (this session only)
  const playRound = app.playRound.bind(app);
  app.playRound = async (round, bet, mode, preSpun) => {
    const out = await playRound(round, bet, mode, preSpun);
    if (out && !out.error) {
      const id = `${Date.now()}-${history.length}`;
      history.unshift({ id, time: Date.now(), mode, bet, win: out.win });
      events.set(id, { events: round.events, bet, mode, win: out.win });
      if (history.length > 50) events.delete(history.pop().id);
      sync();
    }
    return out;
  };

  // a round watched again: from History (exit returns to the game) or a Stake replay link (no exit)
  const replay = (rec, exit) => {
    const base = { title: MODE_NAMES[rec.mode] || rec.mode, bet: rec.bet, spent: rec.bet * (app.costs[rec.mode] || 1), win: rec.win };
    const run = async () => {
      hud.setReplay({ ...base, phase: 'playing', start: run, again: run, exit: done });
      await app.watchRound(rec);
      base.win = win; // what the round actually showed
      hud.setReplay({ ...base, phase: 'done', start: run, again: run, exit: done });
    };
    const done = exit ? () => { replaying = null; hud.setReplay(null); app.endWatch(); sync(); } : undefined;
    replaying = rec;
    sync();
    hud.setReplay({ ...base, phase: 'ready', start: run, again: run, exit: done });
  };
  const watch = id => { const rec = events.get(id); if (rec && !app.busy && !app.auto) replay(rec, true); };

  // The two corner groups sit beside the reel frame instead of out at the screen edges: each one's gap to the frame is
  // measured on every resize and the group moves in until it is GAP px from the frame (never past the 16 px edge it
  // starts at, so narrow and portrait screens keep the bundle's own layout).
  const GAP = 28;
  const hug = () => {
    if (!root.querySelector || !document.querySelector) return;
    const fr = document.querySelector('#board .fr-art') || document.getElementById('board');
    const L = root.querySelector('.side.left'), R = root.querySelector('.side.right');
    if (!fr || !L || !R) return;
    root.style.removeProperty('--zb-side-l'); root.style.removeProperty('--zb-side-r');
    const f = fr.getBoundingClientRect(), l = L.getBoundingClientRect(), r = R.getBoundingClientRect();
    const inL = f.left - GAP - l.right, inR = r.left - (f.right + GAP);
    if (inL > 0) root.style.setProperty('--zb-side-l', `${inL}px`);
    if (inR > 0) root.style.setProperty('--zb-side-r', `${inR}px`);
  };
  if (typeof ResizeObserver === 'function') new ResizeObserver(hug).observe(document.getElementById('board'));
  if (typeof window.addEventListener === 'function') window.addEventListener('resize', () => requestAnimationFrame(hug));
  setTimeout(() => { try { hug(); } catch (e) { /* no layout (headless) */ } }, 0);

  return {
    sync,
    hud,
    replayLink: rec => replay(rec, false),
    replayError: msg => hud.setReplay({ title: 'Replay', bet: 0, spent: 0, win: 0, phase: 'error', error: msg, start() {}, again() {} }),
    resume: r => hud.setResume(r),
  };
}
