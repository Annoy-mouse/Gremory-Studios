// Every sound in the game goes through this module. The Sound switch mutes the effects; music has its own switch.
// Jessica's sound effects (assets/audio/sfx, trimmed and levelled by art/tools/make_sfx.py) play where they exist;
// everything else, and any file that fails to load, is made here with Web Audio as before.
import { music } from './music.js';
let ctx = null, master = null, out = null, muted = false, turbo = false; // master: the effects' bus
const loops = {};

export function unlock() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    // two separate volumes into one output: the Sound switch only turns the effects down (sfxBus), the Music switch
    // only the music (music.js's own bus, straight into out). Before, music ran through the effects' volume, so
    // muting the sound silenced the music too
    out = ctx.createGain(); out.gain.value = 0.55; out.connect(ctx.destination);
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 1;
    master.connect(out);
    loadSamples();
  }
  if (ctx.state === 'suspended') ctx.resume();
}
export function setMuted(m) {
  muted = !!m;
  if (master) master.gain.setTargetAtTime(muted ? 0 : 1, ctx.currentTime, 0.02);
  try { localStorage.setItem('sitgs-muted', muted ? '1' : '0'); } catch (e) { /* no storage */ }
}
export function isMuted() { return muted; }
export function audioOut() { return ctx ? { ctx, master: out } : null; }
export function setTurbo(t) { turbo = t; }
try { muted = localStorage.getItem('sitgs-muted') === '1'; } catch (e) { /* no storage */ }

function now() { return ctx.currentTime; }

// Her files are levelled to about the music's loudness; SFX_VOL plays them a little under the music bus (0.45).
const SFX_VOL = 0.4;
let triggerTail = null;   // fades the bonus trigger's tail when the banner sting starts
const SAMPLE_FILES = {
  spin: 'spin_start', reelStop: 'reel_stop', scatter: 'scatter_radio', anticipation: 'anticipation',
  win: 'small_win_plucks', zombee: 'zombee_hit', click: 'button_click', countUp: 'loud_quick_buzzing',
  bonusSting: 'horror_ambient', wildLand: 'honey_drip_landing', tally: 'quick_win_tally',
  trigger: 'bonus_trigger_creepy', ding: 'satisfying_ding',
  // the Dec 23 pack (art/source/sfx_pack, levelled by art/tools/make_sfx.py ... pack)
  bigWin: 'big_win', tier1: 'tier_big', tier2: 'tier_mega', tier3: 'tier_super', tier4: 'tier_hidden',
  bloomLand: 'bloom_land', bloom: 'win_bloom', mult: 'multiplier_up', meter: 'swarm_meter', shield: 'shield_zap',
  overrun: 'overrun', knock: 'door_knock_one', door: 'door_creak', slam: 'door_slam', glass: 'glass_break',
  beeTell: 'zombee_tell', day: 'day_start', dawn: 'day_survived', heli: 'helicopter',
  sym_H1: 'win_fuel_can', sym_H2: 'win_crowbar', sym_H3: 'win_flashlight', sym_S: 'win_radio',
  sym_H4: 'win_bug_spray', sym_L1: 'win_canned_food', sym_L2: 'win_snacks', sym_L3: 'win_batteries', sym_L4: 'win_keys',
  sym_W: 'win_beeswax_wild', sym_F: 'win_bloom',
  zbSnore: 'zombee_snore', zbCheer: 'zombee_cheer', zbBlast: 'zombee_zapped', zbCower: 'zombee_whimper',
  zbPoke: 'zombee_poke', zbFrenzy: 'zombee_frenzy', brownout: 'power_flicker',
  rain: 'rain_loop.mp3',   // a seamless 26 s loop; played between its first and last sound (rainLoop) so the mp3
                           // encoder's silent padding never makes a click at the seam
};
const samples = {};
function loadSamples() {
  if (typeof fetch !== 'function') return;
  for (const [k, f] of Object.entries(SAMPLE_FILES)) {
    fetch(`assets/audio/sfx/${f.includes('.') ? f : f + '.mp3'}`).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
      .then(b => new Promise((res, rej) => ctx.decodeAudioData(b, res, rej)))
      .then(buf => { samples[k] = buf; if (k === 'rain') rainSync(); })
      .catch(() => { /* keep the synth sound */ });
  }
}
// play one of her files; false if it isn't loaded, so the caller falls back to the synth sound
function playS(k, { v = 1, rate = 1, t = 0 } = {}) {
  const buf = samples[k];
  if (!buf) return false;
  const s = ctx.createBufferSource(), g = ctx.createGain();
  s.buffer = buf; s.playbackRate.value = rate; g.gain.value = SFX_VOL * v;
  s.connect(g).connect(master); s.start(now() + t);
  s.onended = () => { try { s.disconnect(); g.disconnect(); } catch (e) { /* */ } };
  return true;
}
function ok() { return ctx && !muted; }

function tone({ f = 440, f2 = null, type = 'sine', t = 0, d = 0.15, v = 0.3, a = 0.005 }) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  const s = now() + t;
  o.frequency.setValueAtTime(f, s);
  if (f2) o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), s + d);
  g.gain.setValueAtTime(0.0001, s);
  g.gain.exponentialRampToValueAtTime(v, s + a);
  g.gain.exponentialRampToValueAtTime(0.0001, s + d);
  o.connect(g).connect(master);
  o.start(s); o.stop(s + d + 0.05);
}
let noiseBuf = null;
function noise({ t = 0, d = 0.2, v = 0.3, hp = 0, lp = 0, bp = 0, q = 1, a = 0.003 }) {
  if (!noiseBuf) {
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const ch = noiseBuf.getChannelData(0);
    for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
  }
  const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
  let node = src;
  const add = (type, freq) => { const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; node.connect(f); node = f; };
  if (hp) add('highpass', hp);
  if (lp) add('lowpass', lp);
  if (bp) add('bandpass', bp);
  const g = ctx.createGain(); const s = now() + t;
  g.gain.setValueAtTime(0.0001, s); g.gain.exponentialRampToValueAtTime(v, s + a); g.gain.exponentialRampToValueAtTime(0.0001, s + d);
  node.connect(g).connect(master);
  src.start(s, Math.random()); src.stop(s + d + 0.05);
}

function buzz(d, v) {
  // a swarm: a few detuned saws with a wobble
  for (let i = 0; i < 4; i++) {
    const o = ctx.createOscillator(), g = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
    o.type = 'sawtooth'; o.frequency.value = 180 + i * 23 + Math.random() * 10;
    lfo.frequency.value = 9 + i * 3; lg.gain.value = 12; lfo.connect(lg).connect(o.frequency);
    const s = now();
    g.gain.setValueAtTime(0.0001, s); g.gain.exponentialRampToValueAtTime(v / 4, s + 0.08); g.gain.exponentialRampToValueAtTime(0.0001, s + d);
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1400;
    o.connect(f).connect(g).connect(master); o.start(s); lfo.start(s); o.stop(s + d + 0.1); lfo.stop(s + d + 0.1);
  }
}

export const sfx = {
  click() { if (!ok()) return; if (playS('click', { v: 0.7 })) return; tone({ f: 900, f2: 600, type: 'square', d: 0.05, v: 0.08 }); },
  spin() { if (!ok()) return; if (playS('spin')) return; noise({ d: 0.35, v: 0.12, bp: 900, q: 0.7 }); tone({ f: 180, f2: 420, type: 'sawtooth', d: 0.25, v: 0.06 }); },
  reelStop(i) { if (!ok()) return; if (playS('reelStop', { v: 0.85, rate: 1 - i * 0.025 })) return; tone({ f: 140 - i * 6, f2: 60, type: 'triangle', d: 0.12, v: 0.25 }); noise({ d: 0.06, v: 0.08, lp: 1500 }); },
  // each Broadcast that lands plays her radio sound a little higher than the last
  scatter(n) { if (!ok()) return; if (playS('scatter', { rate: 1 + (Math.min(n, 6) - 1) * 0.06 })) return; sfx.rung(n); },
  // the bonus ladder's rungs (quick steps, too close together for the radio sound)
  rung(n) { if (!ok()) return; const f = [523, 659, 784, 988, 1175][Math.min(n, 5) - 1] || 523; tone({ f, type: 'square', d: 0.25, v: 0.12 }); tone({ f: f * 2, d: 0.3, v: 0.08, t: 0.02 }); noise({ d: 0.3, v: 0.05, bp: 3000, q: 4 }); },
  bloomLand() { if (!ok()) return; if (playS('bloomLand')) return; tone({ f: 220, f2: 110, type: 'sawtooth', d: 0.3, v: 0.08 }); noise({ d: 0.2, v: 0.06, lp: 600 }); },
  swarmLand() { if (!ok()) return; if (playS('zombee')) return; buzz(0.5, 0.12); tone({ f: 70, f2: 50, d: 0.3, v: 0.3 }); },
  anticRise(n = 1) { if (!ok()) return; if (playS('anticipation', { v: 0.9 })) return; const d = 0.9 * Math.min(n, 2) + 0.6; tone({ f: 180, f2: 720, type: 'sawtooth', d, v: 0.05, a: 0.3 }); tone({ f: 90, f2: 360, type: 'triangle', d, v: 0.08, a: 0.3 }); noise({ d, v: 0.05, bp: 1800, q: 4, a: 0.4 }); },
  anticipation() { if (!ok()) return; for (let i = 0; i < 8; i++) tone({ f: 300 + i * 40, type: 'triangle', d: 0.1, v: 0.06, t: i * 0.09 }); },
  win(level = 1) {
    if (!ok()) return;
    if (playS('win', { v: 0.8, rate: 1 + Math.min(level, 4) * 0.03 })) return;
    const notes = [523, 659, 784, 1047, 1319];
    const n = Math.min(2 + level, notes.length);
    for (let i = 0; i < n; i++) tone({ f: notes[i], type: 'triangle', d: 0.18, v: 0.12, t: i * (turbo ? 0.04 : 0.07) });
  },
  tick() { if (!ok()) return; tone({ f: 1400, type: 'square', d: 0.025, v: 0.03 }); },
  tierUp(n) { if (!ok()) return; if (playS(`tier${Math.min(Math.max(n, 1), 4)}`)) return; const b = 392 * Math.pow(1.26, n); [1, 1.26, 1.5, 2].forEach((m, i) => tone({ f: b * m, type: 'square', d: 0.22, v: 0.07, t: i * 0.06 })); tone({ f: 80, f2: 40, d: 0.4, v: 0.4 }); noise({ d: 0.3, v: 0.12, hp: 3000 }); },
  // one short sound per paying symbol, played with its win animation
  sym(name) {
    if (!ok()) return;
    const S = {
      H1: () => { noise({ d: 0.35, v: 0.15, lp: 500 }); tone({ f: 140, f2: 90, d: 0.3, v: 0.12, t: 0.05 }); },
      H2: () => { noise({ d: 0.18, v: 0.12, bp: 1200, q: 2 }); tone({ f: 900, f2: 880, type: 'square', d: 0.12, v: 0.06, t: 0.18 }); tone({ f: 1350, d: 0.3, v: 0.05, t: 0.18 }); },
      H3: () => { tone({ f: 2400, d: 0.03, v: 0.1 }); tone({ f: 120, type: 'sawtooth', d: 0.35, v: 0.04, t: 0.04 }); },
      H4: () => { noise({ d: 0.45, v: 0.14, hp: 3500 }); },
      L1: () => { tone({ f: 620, f2: 500, d: 0.1, v: 0.1 }); tone({ f: 640, f2: 520, d: 0.1, v: 0.08, t: 0.25 }); },
      L2: () => { for (let i = 0; i < 5; i++) noise({ d: 0.04, v: 0.12, hp: 2500, t: i * 0.05 }); },
      L3: () => { for (let i = 0; i < 4; i++) tone({ f: 1200 + i * 500, type: 'square', d: 0.04, v: 0.05, t: i * 0.04 }); },
      L4: () => { for (let i = 0; i < 4; i++) tone({ f: 3000 + Math.random() * 1500, d: 0.12, v: 0.05, t: i * 0.07 }); },
      W: () => { tone({ f: 220, f2: 330, d: 0.3, v: 0.12 }); tone({ f: 440, f2: 660, d: 0.3, v: 0.05 }); },
      F: () => { [660, 880, 1320].forEach((f, i) => tone({ f, d: 0.4, v: 0.06, t: i * 0.05 })); },
    };
    if (playS(`sym_${name}`, { v: 0.8 })) return;
    (S[name] || S.L1)();
  },
  // the bottom bar's quick win tally: her tally file, else synth coins
  tally() { if (!ok()) return; if (!playS('tally', { v: 0.9 })) sfx.coins(); },
  coins() { if (!ok()) return; for (let i = 0; i < 6; i++) tone({ f: 1800 + Math.random() * 900, type: 'square', d: 0.05, v: 0.03, t: i * 0.05 }); },
  bigWin() { if (!ok()) return; if (playS('bigWin')) { music.duck(4); return; } music.duck(4); [392, 523, 659, 784, 1047].forEach((f, i) => { tone({ f, type: 'sawtooth', d: 0.5, v: 0.07, t: i * 0.12 }); tone({ f: f / 2, type: 'square', d: 0.5, v: 0.04, t: i * 0.12 }); }); },
  // a wild landing (Swarm Breach wild, Wax Spill, Sticky Wax): her honey drip, else the synth splat
  wax() { if (!ok()) return; if (playS('wildLand')) return; noise({ d: 0.25, v: 0.22, lp: 700 }); tone({ f: 120, f2: 55, d: 0.3, v: 0.35 }); },
  // the bee's tell: a buzz that winds up while he freezes, then the smack of him hitting the glass
  beeTell() { if (!ok()) return; if (playS('beeTell')) return; buzz(0.5, 0.1); tone({ f: 140, f2: 420, type: 'sawtooth', d: 0.5, v: 0.05, a: 0.3 }); tone({ f: 95, f2: 45, d: 0.25, v: 0.55, t: 0.62 }); noise({ d: 0.12, v: 0.25, hp: 2200, t: 0.62 }); },
  slam() { if (!ok()) return; if (playS('slam')) return; tone({ f: 90, f2: 40, d: 0.35, v: 0.5 }); noise({ d: 0.15, v: 0.2, lp: 900 }); },
  glass() { if (!ok()) return; if (playS('glass')) return; noise({ d: 0.5, v: 0.25, hp: 2500 }); for (let i = 0; i < 6; i++) tone({ f: 2500 + Math.random() * 3000, d: 0.15, v: 0.05, t: 0.05 + i * 0.05 }); },
  bloom() { if (!ok()) return; if (playS('bloom')) return; [330, 440, 554, 660].forEach((f, i) => tone({ f, f2: f * 1.5, d: 0.25, v: 0.1, t: i * 0.06 })); },
  mult() { if (!ok()) return; if (playS('mult')) return; tone({ f: 600, f2: 1200, type: 'square', d: 0.2, v: 0.08 }); },
  knock() { if (!ok()) return; if (playS('knock')) return; tone({ f: 85, f2: 50, d: 0.18, v: 0.6 }); noise({ d: 0.08, v: 0.25, lp: 400 }); },
  door() { if (!ok()) return; if (playS('door')) return; tone({ f: 200, f2: 120, type: 'sawtooth', d: 0.9, v: 0.05 }); noise({ d: 0.6, v: 0.08, bp: 400, q: 3 }); },
  alarm() { if (!ok()) return; for (let i = 0; i < 4; i++) { tone({ f: 880, type: 'square', d: 0.18, v: 0.07, t: i * 0.36 }); tone({ f: 660, type: 'square', d: 0.18, v: 0.07, t: i * 0.36 + 0.18 }); } },
  shield() { if (!ok()) return; if (playS('shield')) return; tone({ f: 440, f2: 880, d: 0.4, v: 0.15 }); tone({ f: 660, f2: 1320, d: 0.4, v: 0.1, t: 0.05 }); },
  meter() { if (!ok()) return; if (playS('meter')) return; tone({ f: 110, type: 'square', d: 0.15, v: 0.12 }); tone({ f: 104, type: 'square', d: 0.15, v: 0.12, t: 0.18 }); },
  dawn() { if (!ok()) return; if (playS('dawn')) return; [262, 330, 392, 523].forEach((f, i) => tone({ f, d: 1.2, v: 0.06, t: i * 0.15 })); },
  day() { if (!ok()) return; if (playS('day')) return; tone({ f: 70, f2: 45, d: 0.6, v: 0.5 }); noise({ d: 0.3, v: 0.12, lp: 500 }); tone({ f: 220, type: 'sawtooth', d: 0.5, v: 0.04, t: 0.1 }); },
  heli() { if (!ok()) return; if (playS('heli')) return; for (let i = 0; i < 18; i++) noise({ d: 0.08, v: 0.25, lp: 300, t: i * 0.11 }); tone({ f: 600, f2: 900, d: 2, v: 0.03 }); },
  overrun() { if (!ok()) return; if (playS('overrun')) return; buzz(1.6, 0.25); tone({ f: 60, f2: 30, type: 'sawtooth', d: 1.4, v: 0.15 }); noise({ d: 0.6, v: 0.2, hp: 2500, t: 0.1 }); },
  // a bonus is triggered: her buzzing swarm (falls back to the alarm)
  // A bonus is triggered: her creepy rising drone with the zap and door slam (3 s), the music dipped under it.
  // Returns true when her sound played, so the round can hold the bonus screen until the slam. The bonus
  // banner's horror sting fades out whatever tail is left (bonusIntro), so the two never stack.
  bonusTrigger() {
    if (!ok()) return false;
    const buf = samples.trigger;
    if (!buf) { sfx.alarm(); return false; }
    const s = ctx.createBufferSource(), g = ctx.createGain();
    s.buffer = buf; g.gain.value = SFX_VOL * 0.95;
    s.connect(g).connect(master); s.start();
    music.duck(3.2);
    triggerTail = () => { g.gain.setTargetAtTime(0, now(), 0.08); try { s.stop(now() + 0.5); } catch (e) { /* */ } };
    s.onended = () => { triggerTail = null; try { s.disconnect(); g.disconnect(); } catch (e) { /* */ } };
    return true;
  },
  // A count-up lands on its final total (big win plaque, bonus summary, Bloom multiplier, Rescue): her ding.
  ding() { if (!ok()) return; if (!playS('ding', { v: 0.9 })) sfx.coins(); },
  // Win count-up: her 2 s buzz runs for as long as a count runs. It plays from its start; a longer count holds by
  // looping its louder middle (0.8-1.9 s); stop() fades it out when the count ends. null when muted or not loaded,
  // so the caller can keep its own ticks.
  countStart() {
    const buf = samples.countUp;
    if (!ok() || !buf) return null;
    const s = ctx.createBufferSource(), g = ctx.createGain();
    s.buffer = buf; s.loop = true; s.loopStart = 0.8; s.loopEnd = Math.min(1.9, buf.duration - 0.05);
    g.gain.value = SFX_VOL * 0.8;
    s.connect(g).connect(master); s.start();
    let done = false;
    return () => {
      if (done) return; done = true;
      g.gain.setTargetAtTime(0, now(), 0.04); s.stop(now() + 0.25);
      s.onended = () => { try { s.disconnect(); g.disconnect(); } catch (e) { /* */ } };
    };
  },
  // the bonus intro banner: her horror sting, with the music dipped under it
  bonusIntro() { if (!ok()) return; triggerTail?.(); if (playS('bonusSting', { v: 0.9 })) music.duck(2.6); },
  // the zombee and the lot: recordings only, no beep stand-ins
  zbSnore() { if (ok()) playS('zbSnore', { v: 0.7 }); },
  zbCheer() { if (ok()) playS('zbCheer'); },
  zbBlast() { if (ok()) playS('zbBlast'); },
  zbCower() { if (ok()) playS('zbCower', { v: 0.8 }); },
  zbPoke() { if (ok()) playS('zbPoke', { v: 0.8, rate: 0.94 + Math.random() * 0.12 }); },
  zbFrenzy() { if (ok()) playS('zbFrenzy'); },
  brownout() { if (ok()) playS('brownout', { v: 0.5 }); },
  wincap() { if (!ok()) return; if (!music.stinger(8)) { music.duck(8); sfx.bigWin(); } sfx.heli(); },
};

// Quiet background drone: base game = a fluorescent hum, bonus = a low pad. heartbeat() follows the Swarm meter.
// Rain under the base game (the rain drawn in js/scene.js), during its showers only: starts with a shower, or as soon as its file
// arrives if that is later; fades out for the bonus.
let ambKind = 'none', rainOn = false;
export function setRain(on) { rainOn = !!on; rainSync(); }   // js/scene.js's showers
function rainSync() {
  if (!ctx) return;
  const want = ambKind === 'base' && rainOn;
  if (want && samples.rain && !loops.rain) {
    const s = ctx.createBufferSource(), g = ctx.createGain();
    s.buffer = samples.rain; s.loop = true;
    const [ls, le] = rainLoop(samples.rain); s.loopStart = ls; s.loopEnd = le;
    g.gain.value = 0.0001; g.gain.setTargetAtTime(SFX_VOL * 0.32, now(), 0.6);   // quietly under the music
    s.connect(g).connect(master); s.start();
    loops.rain = { g, nodes: [s] };
  } else if (!want && loops.rain) stopLoop('rain');
}

export function ambience(kind) {
  if (!ctx) return;
  ambKind = kind; rainSync();
  music.attach({ ctx, master: out }); // the music skips the effects' volume
  music.play(kind);
  stopLoop('amb');
  if (kind === 'none') return;
  const g = ctx.createGain(); g.gain.value = 0; g.connect(master);
  const nodes = [];
  const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.connect(g);
  if (kind === 'base') {
    const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 60; f.frequency.value = 240;
    o.connect(f); o.start(); nodes.push(o);
    g.gain.setTargetAtTime(0.03, now(), 0.5);
  } else {
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = 55;
    const o2 = ctx.createOscillator(); o2.type = 'triangle'; o2.frequency.value = 82.4; f.frequency.value = 300;
    o.connect(f); o2.connect(f); o.start(); o2.start(); nodes.push(o, o2);
    g.gain.setTargetAtTime(0.05, now(), 0.8);
  }
  loops.amb = { g, nodes };
}
let beatTimer = null;
export function heartbeat(level) {
  clearInterval(beatTimer); beatTimer = null;
  if (!level || !ctx) return;
  const ms = [0, 900, 620, 420][Math.min(level, 3)];
  beatTimer = setInterval(() => { if (ok()) { tone({ f: 60, f2: 40, d: 0.15, v: 0.35 }); tone({ f: 55, f2: 38, d: 0.15, v: 0.25, t: 0.18 }); } }, ms);
}
function stopLoop(k) {
  const l = loops[k]; if (!l) return;
  try { l.g.gain.setTargetAtTime(0.0001, now(), 0.2); l.nodes.forEach(n => n.stop(now() + 0.6)); } catch (e) { /* already stopped */ }
  delete loops[k];
}

// The rain's loop points: from its first to its last sound, skipping the silence an mp3 encoder pads either end with.
function rainLoop(buf) {
  if (buf._loop) return buf._loop;
  const c = buf.getChannelData(0), th = 1e-4;
  let a = 0, b = c.length - 1;
  while (a < b && Math.abs(c[a]) < th) a++;
  while (b > a && Math.abs(c[b]) < th) b--;
  return (buf._loop = [a / buf.sampleRate, (b + 1) / buf.sampleRate]);
}
