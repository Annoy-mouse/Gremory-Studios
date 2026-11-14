"""Original Christmas Scatter sound pack, synthesised from scratch (no samples): celesta, orchestral bells, crystal
chimes, sleigh bells, warm strings and a light room, all in D major so the cues fit together.

    <math-sdk python with numpy> make_sounds.py [--out <dir>]

Writes one WAV per cue to art/scatter/sounds/ (for listening) and the game sprite to
src/scatter/assets/audio/scatter_sounds.wav + scatter_sounds.json (Howler sprite: name -> [start ms, length ms, loop]).
Compressed copies (.ogg / .mp3) are made by encode_sounds.py (Blender's built-in ffmpeg).

These are honest synthesised sound effects: clean, short and original, mixed with controlled peaks. A sound designer
can replace any cue later by dropping a file with the same name into the sprite.
"""
import json
import os
import sys
import wave

import numpy as np

SR = 44100
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'sounds')
APP_AUDIO = os.path.abspath(os.path.join(HERE, '..', '..', 'src', 'scatter', 'assets', 'audio'))
rng = np.random.default_rng(12)


def note(name):
    """'D6' -> Hz (A4 = 440)"""
    names = {'C': -9, 'C#': -8, 'D': -7, 'D#': -6, 'E': -5, 'F': -4, 'F#': -3, 'G': -2, 'G#': -1, 'A': 0, 'A#': 1, 'B': 2}
    n, o = name[:-1], int(name[-1])
    return 440.0 * 2 ** ((names[n] + 12 * (o - 4)) / 12)


def t_axis(dur):
    return np.arange(int(dur * SR)) / SR


def env(dur, attack, decay):
    t = t_axis(dur)
    a = np.clip(t / max(attack, 1e-4), 0, 1)
    return a * np.exp(-t / decay)


def place(buf, sig, at, gain=1.0, pan=0.0):
    """mix a mono signal into a stereo buffer at time `at` (seconds); pan -1..1 (equal power)"""
    i = int(at * SR)
    if i >= len(buf):
        return
    n = min(len(sig), len(buf) - i)
    l = np.cos((pan + 1) * np.pi / 4)
    r = np.sin((pan + 1) * np.pi / 4)
    buf[i:i + n, 0] += sig[:n] * gain * l
    buf[i:i + n, 1] += sig[:n] * gain * r


def lowpass(x, cutoff):
    a = np.exp(-2 * np.pi * cutoff / SR)
    y = np.empty_like(x)
    acc = 0.0
    for i in range(len(x)):
        acc = (1 - a) * x[i] + a * acc
        y[i] = acc
    return y


def lp_fast(x, cutoff):
    # one-pole low-pass via a filter in chunks (vectorised with scipy-free exponential smoothing by FFT)
    n = len(x)
    f = np.fft.rfftfreq(n * 2, 1 / SR)
    h = 1 / np.sqrt(1 + (f / cutoff) ** 2)
    X = np.fft.rfft(np.concatenate([x, np.zeros(n)]))
    return np.fft.irfft(X * h)[:n]


def hp_fast(x, cutoff):
    n = len(x)
    f = np.fft.rfftfreq(n * 2, 1 / SR)
    h = (f / cutoff) / np.sqrt(1 + (f / cutoff) ** 2)
    X = np.fft.rfft(np.concatenate([x, np.zeros(n)]))
    return np.fft.irfft(X * h)[:n]


# ---------------------------------------------------------------- instruments
def celesta(f, dur=1.2, bright=1.0):
    """struck steel plate in a wooden resonator: near-sine, soft felt hammer, warm decay"""
    t = t_axis(dur)
    s = np.sin(2 * np.pi * f * t) * np.exp(-t / 0.55)
    s += 0.28 * bright * np.sin(2 * np.pi * f * 2.0 * t) * np.exp(-t / 0.22)
    s += 0.08 * bright * np.sin(2 * np.pi * f * 3.98 * t) * np.exp(-t / 0.09)
    hammer = lp_fast(rng.standard_normal(int(0.006 * SR)), 3500) * np.linspace(1, 0, int(0.006 * SR))
    s[:len(hammer)] += hammer * 0.25
    return s * np.clip(t / 0.002, 0, 1)


BELL_PARTIALS = [(0.5, 0.35, 1.6), (1.0, 1.0, 1.2), (1.19, 0.45, 0.9), (1.5, 0.35, 0.7), (2.0, 0.5, 0.6),
                 (2.5, 0.22, 0.4), (2.67, 0.18, 0.35), (3.0, 0.15, 0.3), (4.17, 0.1, 0.2)]


def bell(f, dur=2.0, decay=1.0):
    """warm orchestral (tubular) bell: inharmonic partials, the high ones fade first"""
    t = t_axis(dur)
    s = np.zeros_like(t)
    for ratio, amp, d in BELL_PARTIALS:
        s += amp * np.sin(2 * np.pi * f * ratio * t + rng.uniform(0, 6)) * np.exp(-t / (d * decay))
    return s * np.clip(t / 0.003, 0, 1) * 0.5


def chime(f, dur=1.0):
    """crystal chime / glockenspiel bar: free-bar partials, glassy and short"""
    t = t_axis(dur)
    s = np.sin(2 * np.pi * f * t) * np.exp(-t / 0.45)
    s += 0.35 * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t / 0.16)
    s += 0.12 * np.sin(2 * np.pi * f * 5.40 * t) * np.exp(-t / 0.06)
    return s * np.clip(t / 0.001, 0, 1) * 0.7


def jingle(dur=0.16):
    """one small sleigh bell: a few high inharmonic partials with a metallic rattle"""
    t = t_axis(dur)
    base = rng.uniform(2600, 3800)
    s = np.zeros_like(t)
    for ratio, amp in ((1, 1), (1.47, 0.6), (2.09, 0.4), (2.56, 0.25)):
        s += amp * np.sin(2 * np.pi * base * ratio * t + rng.uniform(0, 6))
    s *= np.exp(-t / rng.uniform(0.035, 0.07))
    rattle = hp_fast(rng.standard_normal(len(t)), 5000) * np.exp(-t / 0.012) * 0.25
    return (s * 0.22 + rattle) * np.clip(t / 0.0006, 0, 1)


def sleigh(dur=0.25, density=40, swell=False):
    """a shake of sleigh bells: many jingles clustered in time, softened (no harsh top end)"""
    out = np.zeros(int((dur + 0.2) * SR))
    n = int(density * dur) + 3
    for _ in range(n):
        at = rng.uniform(0, dur) ** (0.8 if swell else 1.3) * (dur ** (0.2 if swell else -0.3))
        at = min(at, dur)
        g = rng.uniform(0.5, 1.0) * (at / dur if swell else (1 - 0.6 * at / dur))
        j = jingle()
        i = int(at * SR)
        out[i:i + len(j)] += j[:len(out) - i] * g
    return lp_fast(out, 9000)


def sparkle(dur=0.5, start='A6', steps=6, up=True, gap=0.035):
    """a tiny glittering run of high chimes (D major pentatonic), very soft"""
    scale = ['D', 'E', 'F#', 'A', 'B']
    out = np.zeros(int((dur + 0.6) * SR))
    o = int(start[-1])
    idx = scale.index(start[:-1])
    for k in range(steps):
        i = (idx + (k if up else -k))
        name = scale[i % 5] + str(o + i // 5)
        c = chime(note(name), 0.5) * (0.6 - 0.3 * k / steps)
        p = int(k * gap * SR)
        out[p:p + len(c)] += c[:len(out) - p]
    shimmer = hp_fast(rng.standard_normal(len(out)), 7000) * np.exp(-np.arange(len(out)) / SR / 0.25) * 0.02
    return out + shimmer


def strings(freqs, dur, attack=0.25, release=0.4, bright=0.6):
    """warm string pad: detuned harmonic stacks, soft attack, rolled-off top"""
    t = t_axis(dur)
    s = np.zeros_like(t)
    for f in freqs:
        for det in (-0.12, 0.0, 0.11):
            ff = f * 2 ** (det / 12)
            for h in range(1, 9):
                s += (bright ** (h - 1)) / h * np.sin(2 * np.pi * ff * h * t + rng.uniform(0, 6))
    vib = 1 + 0.004 * np.sin(2 * np.pi * 5.2 * t)
    s *= vib
    e = np.clip(t / attack, 0, 1) * np.clip((dur - t) / release, 0, 1)
    return lp_fast(s * e, 3200) / (len(freqs) * 6)


def thump(f=70, dur=0.35):
    t = t_axis(dur)
    sweep = f * (1 + 1.5 * np.exp(-t / 0.03))
    return np.sin(2 * np.pi * np.cumsum(sweep) / SR) * np.exp(-t / 0.09)


def room(x, mix=0.12, size=1.0):
    """light room: a few damped feedback delays (no washy reverb)"""
    out = x.copy()
    for d, g in ((0.029, 0.5), (0.037, 0.45), (0.043, 0.42), (0.053, 0.38)):
        n = int(d * size * SR)
        y = np.zeros_like(x)
        for k in range(1, 9):
            if n * k >= len(x):
                break
            y[n * k:] += x[:-n * k] * (g ** k)
        out += lp_fast(y, 5000) * mix
    return out


def finish(buf, peak=0.7, fade=0.03):
    """room, gentle saturation (no clipping), normalise peak, fade the tail"""
    l = room(buf[:, 0])
    r = room(buf[:, 1], size=1.07)
    s = np.stack([l, r], axis=1)
    s = np.tanh(s * 1.2) / 1.2
    s *= peak / max(1e-6, np.max(np.abs(s)))
    n = int(fade * SR)
    s[-n:] *= np.linspace(1, 0, n)[:, None]
    # trim silence at the end
    loud = np.where(np.max(np.abs(s), axis=1) > 0.001)[0]
    return s[: (loud[-1] + int(0.02 * SR)) if len(loud) else len(s)]


def buf(dur):
    return np.zeros((int(dur * SR), 2))


# ---------------------------------------------------------------- cues
def land_1():
    """first Scatter: a bright, friendly celesta 'ting-ting' with a sleigh shake and a breath of sparkle (~0.4 s)"""
    b = buf(0.5)
    place(b, celesta(note('A5'), 0.9), 0.0, 0.5, -0.2)
    place(b, celesta(note('D6'), 1.0), 0.06, 0.8, 0.15)
    place(b, chime(note('D7'), 0.6), 0.06, 0.18, 0.3)
    place(b, sleigh(0.16, 50), 0.0, 0.32, -0.1)
    place(b, sparkle(0.2, 'F#6', 4), 0.12, 0.22, 0.4)
    return finish(b, 0.6, 0.2)


def land_2():
    """second Scatter: the same motif, a step higher and fuller, with a short rising flourish (~0.55 s)"""
    b = buf(0.7)
    for i, n in enumerate(('D6', 'F#6', 'A6')):
        place(b, celesta(note(n), 1.0, 1.1), 0.045 * i, 0.75, -0.25 + 0.25 * i)
    place(b, bell(note('D5'), 1.4, 0.6), 0.0, 0.35, 0)
    place(b, chime(note('D7'), 0.7), 0.135, 0.25, 0.2)
    place(b, sleigh(0.24, 70, swell=True), 0.0, 0.4, 0.1)
    place(b, sparkle(0.3, 'A6', 6), 0.14, 0.3, 0.35)
    return finish(b, 0.68, 0.25)


def land_3():
    """third Scatter: a magical impact - low and high bells, a full celesta chord, sleigh burst, sparkle swirl"""
    b = buf(1.0)
    place(b, thump(65, 0.35), 0.0, 0.55, 0)
    place(b, bell(note('D4'), 1.8, 0.8), 0.0, 0.5, -0.1)
    place(b, bell(note('A4'), 1.6, 0.7), 0.01, 0.3, 0.15)
    for i, n in enumerate(('D6', 'F#6', 'A6', 'D7')):
        place(b, celesta(note(n), 1.1, 1.2), 0.015 * i, 0.55, -0.3 + 0.2 * i)
    place(b, sleigh(0.35, 80), 0.0, 0.45, 0)
    place(b, sparkle(0.5, 'D7', 8, gap=0.03), 0.08, 0.3, 0.3)
    return finish(b, 0.72, 0.3)


def anticipation_start():
    """a festive rising phrase over a string swell, ending on a sleigh accent (~1.2 s)"""
    b = buf(1.5)
    place(b, strings([note('D4'), note('A4'), note('D5')], 1.4, attack=0.5, release=0.5), 0.0, 0.7, 0)
    for i, n in enumerate(('D5', 'E5', 'F#5', 'A5', 'B5', 'D6', 'E6', 'F#6')):
        place(b, celesta(note(n), 0.8), 0.11 * i, 0.4 + 0.04 * i, -0.4 + 0.1 * i)
    place(b, chime(note('A6'), 0.8), 0.88, 0.3, 0.3)
    place(b, sleigh(0.5, 45, swell=True), 0.5, 0.35, 0.2)
    return finish(b, 0.62, 0.25)


LOOP_BPM = 150
LOOP_BARS = 2


def anticipation_loop():
    """a 2-bar bed that loops seamlessly: warm strings, pulsing bell ostinato climbing, sleigh bells on the off-beats"""
    beat = 60 / LOOP_BPM
    L = beat * 4 * LOOP_BARS
    b = buf(L + 2.0)
    chords = [[note('D4'), note('F#4'), note('A4'), note('E5')], [note('B3'), note('F#4'), note('A4'), note('D5')]]
    for i, c in enumerate(chords):
        place(b, strings(c, beat * 4 + 0.3, attack=0.15, release=0.3, bright=0.55), i * beat * 4, 0.6, 0)
    ost = ['A5', 'D6', 'E6', 'F#6', 'A5', 'D6', 'F#6', 'A6', 'B5', 'D6', 'E6', 'F#6', 'B5', 'D6', 'F#6', 'B6']
    for k, n in enumerate(ost):
        place(b, chime(note(n), 0.6), k * beat / 2, 0.22 + 0.06 * (k % 2 == 0), 0.35 if k % 2 else -0.35)
    for k in range(LOOP_BARS * 4):
        place(b, sleigh(0.07, 70), k * beat + beat / 2, 0.16, 0.2)
        place(b, thump(55, 0.2), k * beat, 0.12 if k % 2 == 0 else 0.07, 0)
    # wrap the tail into the start so the loop is seamless
    n = int(L * SR)
    tail = b[n:]
    b = b[:n].copy()
    b[: len(tail)] += tail
    l = room(b[:, 0])
    r = room(b[:, 1], size=1.07)
    s = np.stack([l, r], axis=1)
    s = np.tanh(s * 1.2) / 1.2
    return s * (0.5 / np.max(np.abs(s)))


def bonus_trigger():
    """the bonus flourish: a joyful bell melody over a I-IV-V-I string cadence, sleigh bells throughout"""
    b = buf(2.4)
    beat = 0.2
    prog = [([note('D4'), note('A4'), note('D5'), note('F#5')], 0), ([note('G4'), note('B4'), note('D5'), note('G5')], 2),
            ([note('A4'), note('C#5'), note('E5'), note('A5')], 3), ([note('D4'), note('A4'), note('D5'), note('F#5'), note('A5')], 4)]
    for c, at in prog:
        place(b, strings(c, (beat * 2 if at < 4 else 1.6) + 0.2, attack=0.04, release=0.35, bright=0.65), at * beat, 0.65, 0)
    melody = [('D6', 0), ('F#6', 0.5), ('A6', 1), ('B6', 2), ('A6', 2.5), ('F#6', 3), ('G6', 3.25), ('A6', 3.5), ('D7', 4)]
    for n, at in melody:
        place(b, celesta(note(n), 1.2, 1.2), at * beat, 0.55, 0.15)
        place(b, bell(note(n) / 2, 1.6, 0.6), at * beat, 0.22, -0.15)
    place(b, bell(note('D4'), 2.4, 1.0), 4 * beat, 0.5, 0)
    place(b, thump(60, 0.4), 4 * beat, 0.45, 0)
    place(b, sleigh(4 * beat + 0.4, 55), 0.0, 0.3, 0)
    place(b, sparkle(0.6, 'D7', 10, gap=0.03), 4 * beat + 0.05, 0.35, 0.3)
    return finish(b, 0.75, 0.4)


def tree_magic():
    """soft glittering accent for star flares and magic particles (quiet, ~0.6 s)"""
    b = buf(0.7)
    place(b, sparkle(0.4, 'A6', 7, gap=0.04), 0.0, 0.5, 0.25)
    place(b, chime(note('D7'), 0.6), 0.2, 0.2, -0.3)
    return finish(b, 0.35, 0.2)


def anticipation_resolve():
    """no bonus: a soft, friendly settle - a falling celesta phrase and a fading string chord"""
    b = buf(1.0)
    place(b, strings([note('D4'), note('A4'), note('F#5')], 0.9, attack=0.02, release=0.7), 0.0, 0.45, 0)
    for i, n in enumerate(('A5', 'F#5', 'D5')):
        place(b, celesta(note(n), 0.9, 0.8), 0.12 * i, 0.45, 0.2 - 0.2 * i)
    return finish(b, 0.45, 0.3)


def wind(dur, swell=True):
    """soft snowy wind: band-limited noise that rises and falls"""
    n = int(dur * SR)
    x = hp_fast(lp_fast(rng.standard_normal(n), 1800), 250)
    t = np.arange(n) / SR
    e = np.sin(np.pi * np.clip(t / dur, 0, 1)) ** (1.5 if swell else 1)
    e *= 1 + 0.3 * np.sin(2 * np.pi * 0.9 * t)
    return x * e * 0.25


def sleigh_swell():
    """a reel starts snowing: sleigh bells shaken in, growing, over a gust of wind (~0.9 s)"""
    b = buf(1.2)
    place(b, wind(0.9), 0.0, 0.5, -0.2)
    place(b, sleigh(0.55, 70, swell=True), 0.05, 0.55, 0.15)
    place(b, chime(note('A6'), 0.5), 0.52, 0.15, 0.3)
    return finish(b, 0.5, 0.25)


def sleigh_loop():
    """a sleigh ride under the anticipation: galloping bells (long-short-short) at the loop's tempo, light wind"""
    beat = 60 / LOOP_BPM
    L = beat * 4 * LOOP_BARS
    b = buf(L + 1.0)
    for k in range(LOOP_BARS * 4):
        at = k * beat
        place(b, sleigh(0.09, 90), at, 0.5 if k % 2 == 0 else 0.4, -0.15)
        place(b, sleigh(0.05, 70), at + beat * 0.5, 0.28, 0.2)
        place(b, sleigh(0.05, 70), at + beat * 0.75, 0.3, 0.1)
    place(b, wind(L + 0.5, swell=False), 0.0, 0.35, 0)
    n = int(L * SR)
    tail = b[n:]
    b = b[:n].copy()
    b[: len(tail)] += tail
    s = np.tanh(b * 1.2) / 1.2
    return s * (0.45 / np.max(np.abs(s)))


def bandpass(x, lo, hi):
    return hp_fast(lp_fast(x, hi), lo)


def whoosh(dur, start=0.0):
    """a soft airy whoosh that falls in pitch: noise bands fading from high to low"""
    n = int(dur * SR)
    t = np.arange(n) / SR
    noise = rng.standard_normal(n)
    out = np.zeros(n)
    bands = [(3200, 7000, 0.0), (1800, 3600, 0.3), (900, 2000, 0.55), (400, 1100, 0.8)]
    for lo, hi, centre in bands:
        e = np.exp(-((t / dur - centre) ** 2) / 0.05)
        out += bandpass(noise, lo, hi) * e
    out *= np.clip(t / 0.012, 0, 1) * np.clip((dur - t) / 0.08, 0, 1)
    return out * 0.5


def cap_jingle(n=2):
    """the ornament's little metal cap jingling: a couple of tiny, quiet bells"""
    out = np.zeros(int(0.3 * SR))
    for k in range(n):
        j = jingle(0.12)
        p = int(k * rng.uniform(0.025, 0.05) * SR)
        out[p:p + len(j)] += j[:len(out) - p] * rng.uniform(0.6, 1.0)
    return lp_fast(out, 8000)


def glide(f0, f1, dur, decay=0.18):
    """a gentle glassy tone gliding down (the festive resonance as the ornament drops away)"""
    t = t_axis(dur)
    f = f0 * (f1 / f0) ** (t / dur)
    ph = 2 * np.pi * np.cumsum(f) / SR
    return (np.sin(ph) + 0.3 * np.sin(2.76 * ph)) * np.exp(-t / decay) * np.clip(t / 0.004, 0, 1)


def bauble_land():
    """a bauble lands on its string: a tiny glassy tink and a whisper of the cap (~0.25 s, soft)"""
    b = buf(0.4)
    place(b, chime(note('E7'), 0.3) * 0.6, 0.0, 0.6, 0.1)
    place(b, cap_jingle(1), 0.01, 0.35, -0.1)
    return finish(b, 0.35, 0.1)


def bauble_reveal():
    """the value or WILD turns to the front: a small sparkling accent (~0.3 s)"""
    b = buf(0.5)
    place(b, sparkle(0.25, 'A6', 3, gap=0.04), 0.0, 0.7, 0.2)
    return finish(b, 0.3, 0.15)


def bauble_fall():
    """an ornament drops off the tree: soft release, cap jingle, airy downward whoosh, a falling glint (~0.45 s).
    No impact - it leaves the screen, it doesn't hit anything."""
    b = buf(0.6)
    place(b, cap_jingle(2), 0.0, 0.55, -0.1)
    place(b, whoosh(0.42), 0.02, 0.9, 0.0)
    place(b, glide(note('A6'), note('D6'), 0.35), 0.03, 0.18, 0.15)
    place(b, sparkle(0.2, 'D7', 3, up=False, gap=0.05), 0.06, 0.25, 0.25)
    return finish(b, 0.42, 0.15)


def bauble_fall_group():
    """several ornaments let go together: one coordinated sound (not stacked copies), a little fuller (~0.55 s)"""
    b = buf(0.7)
    place(b, cap_jingle(4), 0.0, 0.6, 0.0)
    place(b, whoosh(0.48), 0.0, 0.8, -0.25)
    place(b, whoosh(0.44), 0.05, 0.6, 0.25)
    place(b, glide(note('B6'), note('E6'), 0.4), 0.03, 0.15, -0.1)
    place(b, glide(note('F#6'), note('B5'), 0.4), 0.06, 0.13, 0.15)
    place(b, sparkle(0.3, 'E7', 5, up=False, gap=0.045), 0.05, 0.28, 0.3)
    return finish(b, 0.48, 0.18)


def ping(f, dur=0.12, decay=0.035):
    """one ice shard: a short glassy ping with a couple of inharmonic partials"""
    t = t_axis(dur)
    s = np.sin(2 * np.pi * f * t) + 0.45 * np.sin(2 * np.pi * f * 2.31 * t) + 0.2 * np.sin(2 * np.pi * f * 3.87 * t)
    return s * np.exp(-t / decay) * np.clip(t / 0.0007, 0, 1)


def crack_transient(dur=0.03, bright=1.0):
    """the sharp snap of ice splitting: a very short, bright noise click (no low boom)"""
    n = int(dur * SR)
    t = np.arange(n) / SR
    x = hp_fast(rng.standard_normal(n), 1800) * np.exp(-t / 0.006)
    return x * bright


def ice_shatter(seed=0, size=1.0):
    """ice shattering: snap, a crunchy burst of glass-like shards, then tinkling debris settling (~0.7 s).
    Bright and crisp but rolled off at the very top; no explosion, no bass boom."""
    global rng
    keep = rng
    rng = np.random.default_rng(100 + seed)
    b = buf(1.0)
    # 1. the snap
    place(b, crack_transient(0.03, 1.0), 0.0, 0.9, 0)
    place(b, crack_transient(0.02, 0.7), 0.012, 0.6, 0.3)
    # 2. crunch: a short body of cracking ice
    n = int(0.12 * SR)
    t = np.arange(n) / SR
    crunch = bandpass(rng.standard_normal(n), 700, 4500) * np.exp(-t / 0.035)
    place(b, crunch, 0.004, 0.55 * size, -0.1)
    # 3. shards: a dense burst of glassy pings, thinning out
    for k in range(int(46 * size)):
        at = rng.exponential(0.06)
        f = rng.uniform(2200, 7200)
        place(b, ping(f, 0.12, rng.uniform(0.02, 0.05)), 0.008 + at, rng.uniform(0.08, 0.2) * np.exp(-at / 0.18), rng.uniform(-0.7, 0.7))
    # 4. debris: a few small pieces tinkling down afterwards
    for k in range(int(10 * size)):
        at = 0.18 + rng.uniform(0, 0.45)
        place(b, ping(rng.uniform(3000, 6500), 0.08, 0.025), at, rng.uniform(0.04, 0.09), rng.uniform(-0.8, 0.8))
    # 5. a whisper of frosty shimmer
    m = int(0.5 * SR)
    sh = hp_fast(rng.standard_normal(m), 6000) * np.exp(-np.arange(m) / SR / 0.15) * 0.03
    place(b, sh, 0.02, 1.0, 0)
    out = lp_fast(b[:, 0], 11000), lp_fast(b[:, 1], 11000)
    b = np.stack(out, axis=1)
    rng = keep
    return finish(b, 0.72, 0.2)


def ice_crack():
    """the ice starting to split (before the shatter): a dry little crackle"""
    b = buf(0.35)
    for k in range(6):
        place(b, crack_transient(0.012, rng.uniform(0.4, 1.0)), k * rng.uniform(0.015, 0.03), 0.5, rng.uniform(-0.4, 0.4))
    n = int(0.15 * SR)
    place(b, bandpass(rng.standard_normal(n), 1500, 5000) * np.exp(-np.arange(n) / SR / 0.03), 0.0, 0.25, 0)
    return finish(b, 0.4, 0.1)


def bone_bell():
    """the Bone's little gold bell: a bright jingle-bell ring, struck a few times as it swings (~0.7 s)"""
    b = buf(1.0)
    for i, at in enumerate((0.0, 0.11, 0.22, 0.36)):
        place(b, bell(note('A6'), 0.7, 0.35) * (1.0 - 0.18 * i), at, 0.5, -0.2 + 0.13 * i)
        place(b, jingle(0.12), at + 0.005, 0.35 * (1 - 0.2 * i), 0.1)
    return finish(b, 0.5, 0.25)


def bell_ring():
    """the Bell symbol: a warm golden church-style bell rung by the swing - ding-dong-ding, decaying (~1.2 s)"""
    b = buf(1.5)
    for i, (n, at) in enumerate((('D5', 0.0), ('A4', 0.15), ('D5', 0.3), ('A4', 0.46))):
        place(b, bell(note(n), 1.2, 0.55) * (1.0 - 0.2 * i), at, 0.6, -0.25 if i % 2 else 0.25)
        place(b, chime(note(n) * 2, 0.4) * 0.25 * (1 - 0.2 * i), at, 0.4, 0)
    place(b, sparkle(0.25, 'D7', 4, up=False, gap=0.05), 0.05, 0.18, 0.3)
    return finish(b, 0.55, 0.3)


def arf(dur=0.16, f0=520.0, f1=330.0):
    """one happy 'arf': a voiced burst whose pitch drops, shaped by two mouth formants, with a breathy onset"""
    n = int(dur * SR); t = np.arange(n) / SR
    f = f0 * (f1 / f0) ** (t / dur) * (1 + 0.06 * np.sin(2 * np.pi * 30 * t))
    ph = 2 * np.pi * np.cumsum(f) / SR
    src = sum(np.sin(k * ph) / k ** 0.9 for k in range(1, 14))
    voiced = bandpass(src, 500, 1500) * 1.0 + bandpass(src, 2000, 3400) * 0.45
    env = np.clip(t / 0.008, 0, 1) * np.exp(-t / (dur * 0.42))
    breath = bandpass(rng.standard_normal(n), 1200, 5000) * np.exp(-t / 0.02) * 0.35
    return (voiced * env + breath) * 0.8


def akita_bark():
    """the Santa Akita's win: a happy double 'arf-arf' and his collar bell jingling (~0.6 s)"""
    b = buf(0.8)
    place(b, arf(0.15, 560, 360), 0.0, 0.9, -0.05)
    place(b, arf(0.17, 600, 380), 0.2, 1.0, 0.05)
    for k in range(3):
        place(b, jingle(0.12), 0.04 + k * 0.09, 0.3, 0.2)
    place(b, room(np.zeros(10)), 0, 0, 0) if False else None
    return finish(b, 0.6, 0.15)


CUES = {
    'scatter_land_1': land_1,
    'scatter_land_2': land_2,
    'scatter_land_3': land_3,
    'scatter_anticipation_start': anticipation_start,
    'scatter_anticipation_loop': anticipation_loop,
    'scatter_bonus_trigger': bonus_trigger,
    'scatter_tree_magic': tree_magic,
    'scatter_anticipation_resolve': anticipation_resolve,
    'scatter_sleigh_swell': sleigh_swell,
    'scatter_sleigh_loop': sleigh_loop,
    'bauble_land': bauble_land,
    'bauble_reveal': bauble_reveal,
    'bauble_fall': bauble_fall,
    'bauble_fall_group': bauble_fall_group,
    'ice_crack': ice_crack,
    'ice_shatter_1': lambda: ice_shatter(1),
    'ice_shatter_2': lambda: ice_shatter(2),
    'ice_shatter_3': lambda: ice_shatter(3),
    'ice_shatter_group': lambda: ice_shatter(4, size=1.6),
    'bone_bell': bone_bell,
    'bell_ring': bell_ring,
    'akita_bark': akita_bark,
}


def write_wav(path, s):
    pcm = (np.clip(s, -1, 1) * 32767).astype('<i2')
    with wave.open(path, 'wb') as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    os.makedirs(APP_AUDIO, exist_ok=True)
    sprite = {}
    parts = []
    pos = 0
    gap = np.zeros((int(0.5 * SR), 2))
    for name, fn in CUES.items():
        s = fn()
        write_wav(os.path.join(OUT, f'{name}.wav'), s)
        loop = name.endswith('_loop')
        sprite[name] = [round(pos / SR * 1000, 1), round(len(s) / SR * 1000, 1)] + ([True] if loop else [])
        parts += [s, gap]
        pos += len(s) + len(gap)
        print(f'{name}: {len(s) / SR:.2f}s peak {np.max(np.abs(s)):.2f}')
    write_wav(os.path.join(OUT, 'scatter_sounds.wav'), np.concatenate(parts))  # the master stays out of the app
    json.dump({'sprite': sprite}, open(os.path.join(APP_AUDIO, 'scatter_sounds.json'), 'w'), indent=1)
