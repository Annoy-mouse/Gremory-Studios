"""Trim and level Jessica's sound effects for the game.

Usage: python3 art/tools/make_sfx.py <folder with her sfx mp3s> web/assets/audio/sfx

For each file: cut leading and trailing silence (below -50 dBFS), level it so its loud part sits at about -19 dBFS RMS
(the same loudness as the music files, which js/audio.js then plays a little under the music), cap peaks at -3 dBFS,
add a 30 ms fade at the end, and save as mono mp3, 44.1 kHz, 80 kb/s to keep the download small.
Needs ffmpeg and numpy.
"""
import subprocess, sys, os, tempfile
import numpy as np

SR, TARGET_RMS, PEAK, TH = 44100, -19.0, -3.0, -50.0
NAMES = ['spin_start', 'reel_stop', 'scatter_radio', 'anticipation', 'small_win_plucks', 'zombee_hit',
         'button_click', 'loud_quick_buzzing', 'horror_ambient', 'honey_drip_landing', 'quick_win_tally',
         'bonus_trigger_creepy', 'satisfying_ding']
# the Dec 23 pack (art/source/sfx_pack): python3 art/tools/make_sfx.py art/source/sfx_pack web/assets/audio/sfx $(PACK)
PACK = ['win_bug_spray', 'big_win', 'tier_big', 'tier_mega', 'tier_super', 'tier_hidden', 'bloom_land', 'win_fuel_can', 'win_crowbar',
        'win_flashlight', 'win_radio', 'win_canned_food', 'win_snacks', 'win_batteries', 'win_keys', 'win_beeswax_wild',
        'win_bloom', 'day_start', 'day_survived', 'multiplier_up', 'swarm_meter', 'zombee_tell', 'door_slam', 'glass_break',
        'shield_zap', 'overrun', 'door_knock_one', 'door_creak', 'helicopter', 'zombee_poke', 'zombee_snore', 'zombee_cheer',
        'zombee_zapped', 'zombee_whimper', 'zombee_frenzy', 'power_flicker']

def db(a): return 20 * np.log10(np.sqrt(np.mean(a ** 2)) + 1e-12)

def one(src, dst):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', src, '-ar', str(SR), '-ac', '1', '-f', 'f32le', '-'],
                         check=True, capture_output=True).stdout
    x = np.frombuffer(raw, np.float32).copy()
    th = 10 ** (TH / 20)
    loud = np.nonzero(np.abs(x) > th)[0]
    x = x[max(0, loud[0] - int(0.005 * SR)):loud[-1] + int(0.02 * SR)]
    w = int(0.05 * SR)
    frames = [x[i:i + w] for i in range(0, len(x) - w + 1, w // 2)] or [x]
    lv = np.array([db(f) for f in frames])
    active = lv[lv > lv.max() - 15]
    rms = 10 * np.log10(np.mean(10 ** (active / 10)))
    g = 10 ** ((TARGET_RMS - rms) / 20)
    pk = np.abs(x).max() * g
    if pk > 10 ** (PEAK / 20): g *= 10 ** (PEAK / 20) / pk
    x = x * g
    n = min(len(x), int(0.03 * SR)); x[-n:] *= np.linspace(1, 0, n)
    with tempfile.TemporaryDirectory() as d:
        p = os.path.join(d, 'a.raw'); x.astype(np.float32).tofile(p)
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', p,
                        '-c:a', 'libmp3lame', '-b:a', '80k', dst], check=True)
    print(f'{os.path.basename(dst)}: {len(x) / SR:.2f} s, gain {20 * np.log10(g):+.1f} dB, active rms was {rms:.1f} dBFS')

if __name__ == '__main__':
    src, out = sys.argv[1], sys.argv[2]
    os.makedirs(out, exist_ok=True)
    only = sys.argv[3:]   # optional: just these names, or 'pack' for the Dec 23 pack
    if only == ['pack']: only = PACK
    for n in (only or NAMES):
        f = next((os.path.join(src, n + e) for e in ('.mp3', '.wav') if os.path.exists(os.path.join(src, n + e))), None)
        if f: one(f, os.path.join(out, n + '.mp3'))
        else: print(f'{n}: no source file')
