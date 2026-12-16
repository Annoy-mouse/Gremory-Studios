"""Bake Jessica's base game song into a seamless loop for the game.

Usage: python3 art/tools/make_music_loop.py <song.mp3> web/assets/audio/base_loop.mp3

The song (3:12) ends on a fade-out, so looping the whole file would dip to silence and restart. This keeps the song
from its first sound (0.143 s) to 189.479 s, where the fading tail's beats line up best with the song's opening
(onset envelope match over two beats; tempo measured at about 70.5 bpm), then crossfades that tail into the opening
over 1.7 s (equal power). The result loops end to start with no gap: the loop's last sample runs straight into its
first. Levelled to about -18 LUFS (ffmpeg loudnorm), mp3 160 kb/s. js/music.js plays it from a decoded buffer.
Needs ffmpeg and numpy. Change START/END/XFADE if the song changes.
"""
import subprocess, sys, tempfile, os
import numpy as np

START, END, XFADE, SR = 0.143, 189.4787, 1.7, 44100

def main(src, dst):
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
    main(sys.argv[1], sys.argv[2])
