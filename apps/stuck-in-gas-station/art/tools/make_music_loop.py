"""Bake Jessica's songs into seamless loops for the game.

Usage: python3 art/tools/make_music_loop.py <song.mp3> web/assets/audio/base_loop.mp3
       python3 art/tools/make_music_loop.py --bonus <bonusbee2.mp3> web/assets/audio/bonus_loop.mp3

Bonus song (bonusbee2.mp3, 0:54, about 112 bpm): kept from its first sound (0.099 s) to 49.644 s. The bar ending there
(a quieter break) is the closest match in the song to its opening bar (onset envelope and band-energy match), so that
bar is crossfaded into the opening over one bar (2.136 s). The last 4 s of the file (a louder ending and decay) are not
used. Loop length 47.4 s.

Base song:
The song (3:12) ends on a fade-out, so looping the whole file would dip to silence and restart. This keeps the song
from its first sound (0.143 s) to 189.479 s, where the fading tail's beats line up best with the song's opening
(onset envelope match over two beats; tempo measured at about 70.5 bpm), then crossfades that tail into the opening
over 1.7 s (equal power). The result loops end to start with no gap: the loop's last sample runs straight into its
first. Levelled to about -18 LUFS (ffmpeg loudnorm), mp3 160 kb/s. js/music.js plays it from a decoded buffer.
Needs ffmpeg and numpy. Change START/END/XFADE if the song changes.
"""
import subprocess, sys, tempfile, os
import numpy as np

SR = 44100
PRESETS = {'base': (0.143, 189.4787, 1.7), 'bonus': (0.0987, 49.644, 2.136)}

def main(src, dst, preset='base'):
    START, END, XFADE = PRESETS[preset]
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', src, '-ar', str(SR), '-ac', '2', '-f', 'f32le', '-'],
                         check=True, capture_output=True).stdout
    x = np.frombuffer(raw, dtype=np.float32).reshape(-1, 2)
    L = x[int(START * SR):int(END * SR)]
    n = int(XFADE * SR)
    ph = np.linspace(0, np.pi / 2, n)[:, None]
    loop = np.concatenate([L[n:-n], L[-n:] * np.cos(ph) + L[:n] * np.sin(ph)]).astype(np.float32)
    with tempfile.TemporaryDirectory() as d:
        p = os.path.join(d, 'loop.raw'); loop.tofile(p)
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', p,
                        '-af', 'loudnorm=I=-18:TP=-1.5:LRA=11', '-ar', str(SR), '-c:a', 'libmp3lame', '-b:a', '160k', dst], check=True)
    print(f'{dst}: {len(loop) / SR:.2f} s loop')

if __name__ == '__main__':
    a = sys.argv[1:]
    preset = 'base'
    if a and a[0] == '--bonus': preset, a = 'bonus', a[1:]
    main(a[0], a[1], preset)
