// Background music.
// 'base' is Jessica's base game song (assets/audio/base_loop.mp3), baked into a seamless loop by
//   art/tools/make_music_loop.py and played from a decoded buffer so it loops without a gap.
// 'bonus' is Jessica's bonus song (assets/audio/bonus_loop.mp3), baked the same way (make_music_loop.py --bonus).
// Switching between them crossfades (XF seconds). A small Web Audio step sequencer stands in for either song
// if its file can't load. stinger() plays Jessica's big win stinger once, with the music ducked under it.
let A = null, bus = null, synthBus = null, timer = null, kind = 'none', step = 0, nextT = 0, enabled = true;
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
  env(g, t, a, v, d); out.connect(g).connect(synthBus); o.start(t); o.stop(t + d + 0.05);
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
  const g = ctx.createGain(); env(g, t, 0.002, v, d); node.connect(g).connect(synthBus); s.start(t); s.stop(t + d + 0.05);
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
// Levels: songs are levelled to about -18 LUFS and sit under the reel and win sounds at TRACK_VOL; the sequencer is
// quieter on its own scale. bus carries the music level (duck() works on it); each song and the sequencer has its own
// gain under it, which is what crossfades.
const TRACK_VOL = 0.45, SYNTH_VOL = 0.32 / 0.45, XF = 1.6, STING_VOL = 0.9;
const TRACKS = {
  base: { src: 'assets/audio/base_loop.mp3', buf: null, loading: null, loopS: 0, loopE: 0 },
  bonus: { src: 'assets/audio/bonus_loop.mp3', buf: null, loading: null, loopS: 0, loopE: 0 },
  sting: { src: 'assets/audio/bigwin_stinger.mp3', buf: null, loading: null, loopS: 0, loopE: 0 },
};
let cur = null; // { src, g } of the song now playing
// some browsers keep the mp3 encoder's few ms of silence at either end: loop between the first and last sound
function findLoop(tr) {
  const c = tr.buf.getChannelData(0), th = 1e-4;
  let a = 0, b = c.length - 1;
  while (a < b && Math.abs(c[a]) < th) a++;
  while (b > a && Math.abs(c[b]) < th) b--;
  tr.loopS = a / tr.buf.sampleRate; tr.loopE = (b + 1) / tr.buf.sampleRate;
}
function fadeOutSong(sec = XF) {
  if (!cur) return;
  const { src, g } = cur, t = A.ctx.currentTime;
  g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0, t + sec);
  try { src.stop(t + sec + 0.05); } catch (e) { /* */ }
  setTimeout(() => { try { src.disconnect(); g.disconnect(); } catch (e) { /* */ } }, (sec + 0.3) * 1000);
  cur = null;
}
function startSong(tr, sec = XF) {
  fadeOutSong(sec);
  const ctx = A.ctx, t = ctx.currentTime + 0.05;
  const src = ctx.createBufferSource(), g = ctx.createGain();
  src.buffer = tr.buf; src.loop = true; src.loopStart = tr.loopS; src.loopEnd = tr.loopE;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + sec);
  src.connect(g).connect(bus); src.start(t, tr.loopS);
  cur = { src, g };
}
function startSynth(sec = XF) {
  fadeOutSong(sec);
  const t = A.ctx.currentTime;
  step = 0; nextT = t + 0.1;
  clearInterval(timer); timer = setInterval(tick, 25);
  synthBus.gain.cancelScheduledValues(t); synthBus.gain.setValueAtTime(0, t); synthBus.gain.linearRampToValueAtTime(SYNTH_VOL, t + sec);
}
function stopSynth(sec = XF) {
  if (!timer) return;
  const t = A.ctx.currentTime;
  clearInterval(timer); timer = null; // notes already scheduled (0.15 s ahead) ring out under the fade
  synthBus.gain.cancelScheduledValues(t); synthBus.gain.setValueAtTime(synthBus.gain.value, t); synthBus.gain.linearRampToValueAtTime(0, t + sec);
}
function load(name) {
  const tr = TRACKS[name];
  if (tr.loading || !A) return tr.loading;
  if (typeof fetch !== 'function') { tr.buf = false; return null; }
  tr.loading = fetch(tr.src).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
    .then(b => new Promise((res, rej) => A.ctx.decodeAudioData(b, res, rej)))
    .then(buf => { tr.buf = buf; findLoop(tr); if (kind === name) { stopSynth(0.4); startSong(tr); } })
    .catch(() => { tr.buf = false; if (kind === name && !timer) startSynth(); });
  return tr.loading;
}
// start whatever `kind` needs: its song if decoded, the sequencer if the song failed, or wait for the decode
function startKind(sec = XF) {
  if (kind === 'none') { fadeOutSong(sec); stopSynth(sec); return; }
  const tr = TRACKS[kind];
  if (tr && tr.buf) { stopSynth(sec); startSong(tr, sec); return; }
  if (tr && tr.buf === null) { fadeOutSong(sec); stopSynth(sec); load(kind); return; } // starts when decoded
  startSynth(sec);
}

export const music = {
  // out = { ctx, master } from audio.js once sound is unlocked
  attach(out) {
    if (A || !out) return;
    A = out;
    bus = A.ctx.createGain(); bus.gain.value = TRACK_VOL; bus.connect(A.master);
    synthBus = A.ctx.createGain(); synthBus.gain.value = 0; synthBus.connect(bus);
    load('base'); load('bonus'); load('sting');
  },
  play(k) {
    if (k !== 'none' && k !== '__') this.want = k;
    if (!A) return;
    if (k === kind) return;
    const from = kind;
    kind = enabled ? k : 'none';
    // from silence the song fades in a little faster; between songs it crossfades
    startKind(from === 'none' || from === '__' ? 1.2 : XF);
  },
  // quieter for a moment under big moments (win screens, the bonus intro)
  duck(sec = 3) {
    if (!A || kind === 'none') return;
    const t = A.ctx.currentTime;
    bus.gain.cancelScheduledValues(t); bus.gain.setTargetAtTime(TRACK_VOL * 0.25, t, 0.1); bus.gain.setTargetAtTime(TRACK_VOL, t + sec, 0.6);
  },
  // Jessica's big win stinger, once, over the ducked music. Returns false (caller plays its own fanfare) if music is
  // off or the file isn't ready.
  stinger(hold = 0) {
    const tr = TRACKS.sting;
    if (!A || !enabled || !tr.buf) return false;
    if (A.ctx.currentTime - (this.lastSting || -99) < 4) return true; // already playing (max win, then the summary)
    this.lastSting = A.ctx.currentTime;
    const ctx = A.ctx, s = ctx.createBufferSource(), g = ctx.createGain();
    s.buffer = tr.buf; g.gain.value = STING_VOL;
    s.connect(g).connect(A.master); s.start(ctx.currentTime + 0.02);
    s.onended = () => { try { s.disconnect(); g.disconnect(); } catch (e) { /* */ } };
    this.duck(Math.max(hold, tr.buf.duration - 0.6));
    return true;
  },
  setEnabled(on) {
    enabled = !!on;
    try { localStorage.setItem('zombee-music', on ? '1' : '0'); } catch (e) { /* no storage */ }
    const w = this.want || 'base'; kind = '__'; this.play(enabled ? w : 'none');
  },
  get enabled() { return enabled; },
  want: null,
  lastSting: null,
};
