// Background music.
// 'base' is Jessica's base game song (assets/audio/base_loop.mp3), baked into a seamless loop by
//   art/tools/make_music_loop.py and played from a decoded buffer so it loops without a gap.
// 'bonus' is still a small step sequencer in Web Audio (PLACEHOLDER: faster and heavier, E minor) until a bonus
//   song arrives. The sequencer also stands in for the base song if the file can't load.
let A = null, bus = null, timer = null, kind = 'none', step = 0, nextT = 0, enabled = true;
try { enabled = localStorage.getItem('zombee-music') !== '0'; } catch (e) { /* no storage */ }

const N = n => 440 * Math.pow(2, (n - 69) / 12); // MIDI note to Hz
// chord roots per bar (MIDI): Em, C, Am, B
const ROOTS = { base: [40, 36, 45, 47], bonus: [40, 41, 40, 47] };
const CHORD = { 40: [0, 3, 7], 36: [0, 4, 7], 45: [0, 3, 7], 47: [0, 4, 7], 41: [0, 4, 7] };
const SONG = {
  base: { bpm: 92, kick: [0, 10], snare: [8], hat: [2, 6, 10, 14], bass: [0, 3, 6, 10, 12], arp: [0, 2, 4, 6, 8, 10, 12, 14], lead: 0.18 },
  bonus: { bpm: 122, kick: [0, 4, 8, 12], snare: [4, 12], hat: [2, 6, 10, 14, 15], bass: [0, 2, 3, 6, 8, 10, 11, 14], arp: [0, 1, 2, 4, 5, 6, 8, 9, 10, 12, 13, 14], lead: 0.3 },
};
// eerie lead phrase (scale degrees in E minor, semitones from E4), played on some bars
const LEAD = [[0, 7], [4, 10], [8, 8], [12, 3]];

function env(g, t, a, peak, d) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + d);
}
function osc(type, f, t, d, v, a = 0.005, filt = 0) {
  const { ctx } = A; const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  let out = o;
  if (filt) { const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(filt, t); lp.frequency.exponentialRampToValueAtTime(Math.max(120, filt / 4), t + d); o.connect(lp); out = lp; }
  env(g, t, a, v, d); out.connect(g).connect(bus); o.start(t); o.stop(t + d + 0.05);
  return o;
}
let nbuf = null;
function hit(t, d, v, hp, lp) {
  const { ctx } = A;
  if (!nbuf) { nbuf = ctx.createBuffer(1, ctx.sampleRate / 2, ctx.sampleRate); const c = nbuf.getChannelData(0); for (let i = 0; i < c.length; i++) c[i] = Math.random() * 2 - 1; }
  const s = ctx.createBufferSource(); s.buffer = nbuf;
  let node = s;
  if (hp) { const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp; node.connect(f); node = f; }
  if (lp) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; node.connect(f); node = f; }
  const g = ctx.createGain(); env(g, t, 0.002, v, d); node.connect(g).connect(bus); s.start(t); s.stop(t + d + 0.05);
}
function kick(t) { const o = osc('sine', 150, t, 0.32, 0.55, 0.002); o.frequency.exponentialRampToValueAtTime(42, t + 0.25); }

function play(i, t) {
  const S = SONG[kind]; const s16 = 60 / S.bpm / 4;
  const bar = Math.floor(i / 16) % 4, st = i % 16;
  const root = ROOTS[kind][bar];
  if (S.kick.includes(st)) kick(t);
  if (S.snare.includes(st)) { hit(t, 0.18, 0.22, 1200, 0); osc('triangle', 190, t, 0.1, 0.12); }
  if (S.hat.includes(st)) hit(t, 0.05, 0.07, 7000, 0);
  if (S.bass.includes(st)) osc('sawtooth', N(root - 12 + (st === 10 && kind === 'base' ? 7 : 0)), t, s16 * 1.8, 0.16, 0.005, 700);
  if (S.arp.includes(st)) {
    const ch = CHORD[root]; const k = S.arp.indexOf(st);
    osc('triangle', N(root + 24 + ch[k % 3] + (k % 6 >= 3 ? 12 : 0)), t, s16 * 1.4, 0.05);
  }
  // a creepy lead on bars 2 and 4 of every other phrase
  const phrase = Math.floor(i / 64);
  if ((bar === 1 || bar === 3) && phrase % 2 === 1) {
    const L = LEAD.find(([at]) => at === st);
    if (L) { const o = osc('square', N(64 + L[1]), t, s16 * 3.5, 0.035, 0.03, 2400); const lfo = A.ctx.createOscillator(), lg = A.ctx.createGain(); lfo.frequency.value = 6; lg.gain.value = 9; lfo.connect(lg).connect(o.frequency); lfo.start(t); lfo.stop(t + s16 * 3.6); }
  }
  // a slow pad under the base loop, held for the bar
  if (kind === 'base' && st === 0) CHORD[root].forEach(n => osc('sine', N(root + 12 + n), t, s16 * 16, 0.03, 0.6));
  if (kind === 'bonus' && st === 0 && bar === 3) hit(t, 0.9, 0.06, 4000, 0);
}
function tick() {
  if (!A || kind === 'none') return;
  const ctx = A.ctx; const s16 = 60 / SONG[kind].bpm / 4;
  if (nextT < ctx.currentTime) nextT = ctx.currentTime + 0.05;
  while (nextT < ctx.currentTime + 0.15) { play(step, nextT); step++; nextT += s16; }
}
const VOL = 0.32;
// the base song sits under the reel and win sounds (the file is levelled to about -18 LUFS)
const TRACK_VOL = 0.45;
const BASE_SRC = 'assets/audio/base_loop.mp3';
let baseBuf = null, baseLoading = null, baseSrc = null, loopS = 0, loopE = 0;
const vol = () => (kind === 'base' && baseBuf ? TRACK_VOL : VOL);
// some browsers keep the mp3 encoder's few ms of silence at either end: loop between the first and last sound
function findLoop(buf) {
  const c = buf.getChannelData(0), th = 1e-4;
  let a = 0, b = c.length - 1;
  while (a < b && Math.abs(c[a]) < th) a++;
  while (b > a && Math.abs(c[b]) < th) b--;
  loopS = a / buf.sampleRate; loopE = (b + 1) / buf.sampleRate;
}
function stopBase() { if (baseSrc) { try { baseSrc.stop(); } catch (e) { /* */ } baseSrc.disconnect(); baseSrc = null; } }
function startBase() {
  stopBase();
  const ctx = A.ctx, t = ctx.currentTime + 0.05;
  baseSrc = ctx.createBufferSource();
  baseSrc.buffer = baseBuf; baseSrc.loop = true; baseSrc.loopStart = loopS; baseSrc.loopEnd = loopE;
  baseSrc.connect(bus); baseSrc.start(t, loopS);
  bus.gain.cancelScheduledValues(t); bus.gain.setValueAtTime(0, t); bus.gain.setTargetAtTime(TRACK_VOL, t, 0.8);
}
function loadBase() {
  if (baseLoading || !A || typeof fetch !== 'function') { if (!baseLoading) baseBuf = false; return; }
  baseLoading = fetch(BASE_SRC).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
    .then(b => new Promise((res, rej) => A.ctx.decodeAudioData(b, res, rej)))
    .then(buf => { baseBuf = buf; findLoop(buf); if (kind === 'base') { clearInterval(timer); timer = null; startBase(); } })
    .catch(() => { baseBuf = false; if (kind === 'base' && !timer) { step = 0; nextT = A.ctx.currentTime + 0.1; timer = setInterval(tick, 25); bus.gain.setTargetAtTime(VOL, A.ctx.currentTime, 0.8); } });
}

export const music = {
  // out = { ctx, master } from audio.js once sound is unlocked
  attach(out) { if (A || !out) return; A = out; bus = A.ctx.createGain(); bus.gain.value = 0; bus.connect(A.master); loadBase(); },
  play(k) {
    if (k !== 'none' && k !== '__') this.want = k;
    if (!A) return;
    if (k === kind) return;
    kind = enabled ? k : 'none';
    step = 0; nextT = A.ctx.currentTime + 0.1;
    clearInterval(timer); timer = null; stopBase();
    bus.gain.cancelScheduledValues(A.ctx.currentTime);
    bus.gain.setValueAtTime(0, A.ctx.currentTime);
    if (kind === 'none') return;
    if (kind === 'base' && baseBuf) return startBase();
    if (kind === 'base' && baseBuf === null) return loadBase(); // starts when decoded
    bus.gain.setTargetAtTime(VOL, A.ctx.currentTime + 0.1, 0.8);
    timer = setInterval(tick, 25);
  },
  // quieter for a moment under big moments (win screens, the bonus intro)
  duck(sec = 3) {
    if (!A || kind === 'none') return;
    const t = A.ctx.currentTime;
    bus.gain.cancelScheduledValues(t); bus.gain.setTargetAtTime(vol() * 0.25, t, 0.1); bus.gain.setTargetAtTime(vol(), t + sec, 0.6);
  },
  setEnabled(on) {
    enabled = !!on;
    try { localStorage.setItem('zombee-music', on ? '1' : '0'); } catch (e) { /* no storage */ }
    const w = this.want || 'base'; kind = '__'; this.play(enabled ? w : 'none');
  },
  get enabled() { return enabled; },
  want: null,
};
