"""Cut Jessica's painted zombee clips (Dec 22, Gemini video on #FF00FF) into the mascot's frame pages.

  python3 key_mascot.py   (reads art/video/mascot/zombee_*.mp4, SOURCES below)

  main clip (12 s, 1280x720, 24 fps): 0-1.5 s side-on hover, drooling; 2-3.75 s lightning screech, side-on;
      4-6 s lightning screech facing out; 6-9 s front hover, snarling; 9-12 s a swarm ring (not used here).
  charge clip (3 s): he flies at the screen, crackling.
  Dec 23 clips: cower (3 s, he shrinks back, eyes dimming, trembling), cheer (6 s: legs up, slime spray, a loop-the-loop spin),
      blast (13 s: a blue flash knocks him spinning, lightning crackling).
      doze (4.3 s, 1920x1080 at 30 fps: asleep, eyes shut, slumped, drooling): scaled to 1280x720 at 24 fps, then
      moved and sized so his body lines up with the idle hover (ALIGN), so he doesn't jump as he nods off. zombee_extra.mp4 (17 s) is kept, unused.
  The shared crop box is the original clips' (main, charge) plus a margin, so the spin and the flash, which reach
  the video's edges, don't shrink him; their edges are feathered so nothing ends in a hard line.

Out: web/assets/img/zb/frames/zb_<page>.webp + frames.json, the same format js/fx.js (zbRig) already plays:
  {fps, size: [W, H], pages, place: [left, top, width, height] (% of the bee's box), clips: {name: [[page, x, y, w, h,
  rot, sx, sy], ...]}}. Loops (idle, watch, excited) play forward then back, so they have no seam; the one-shots
  (roar, tell, scared) play once and fall back to the mood's loop. Frames are stored facing right: the canvas is
  drawn mirrored, so on screen he faces left, at the reels.
No masters are kept: the source clips are in art/video/mascot/, and this script rebuilds every frame from them.
"""
import os, sys, json, subprocess, tempfile, shutil
import numpy as np
from PIL import Image
from key_polish import unmix, APP

OUT = os.path.join(APP, 'web', 'assets', 'img', 'zb', 'frames')
SRC = os.path.join(APP, 'art', 'video', 'mascot')
FPS = 24
LONG = 480      # canvas long side in px (the bee shows at about 330-460 stage px)
PAGE = 2048

# clip name -> (source, first frame, last frame (exclusive), loop?, step). The slow hover loops keep every other
# frame and show each twice (12 fps drawing, same timing), which halves their weight; the one-shots keep all 24.
CLIPS = {
    'idle':    ('main', 0, 36, True, 2),
    'scared':  ('main', 26, 41, False, 1),
    'excited': ('main', 48, 90, True, 2),
    'roar':    ('main', 98, 144, False, 1),
    'watch':   ('main', 146, 214, True, 2),
    'tell':    ('charge', 14, 72, False, 1),
    'cower':   ('cower', 0, 72, True, 1),
    'cheer':   ('cheer', 88, 136, False, 1),
    'blast':   ('blast', 246, 292, False, 1),
    'doze':    ('doze', 0, 104, True, 1),
}
SOURCES = {'main': 'zombee_main.mp4', 'charge': 'zombee_charge.mp4', 'cower': 'zombee_cower.mp4', 'cheer': 'zombee_cheer.mp4', 'blast': 'zombee_blast.mp4', 'doze': 'zombee_doze.mp4'}
ALIGN = {'doze': 'idle'}
# The everyday clips are packed on the first pages ('core' in frames.json): the game waits only for those, and
# loads the rest (the rarer moments) in the background after it starts.
CORE = ('idle', 'watch', 'excited', 'scared')   # roar and tell come early but not at once: they load first in the rest    # source -> clip whose drawn box it is moved and scaled onto
BASE = ('main', 'charge')   # the clips whose drawn area sets the crop box
MARGIN = (0.2, 0.1)         # added to that box (share of its width, height) for the new clips' spins and flashes
FEATHER = 28                # px at the box's edges where the alpha fades out

def frames(video, tmp, tag):
    d = os.path.join(tmp, tag); os.makedirs(d, exist_ok=True)
    subprocess.run(['ffmpeg', '-v', 'error', '-i', video, '-vf', f'fps={FPS},scale=1280:720', os.path.join(d, '%04d.png')], check=True)
    return [os.path.join(d, f) for f in sorted(os.listdir(d))]

def key(path):
    """key_polish's magenta key, with its thresholds moved to this frame's own backdrop: the video's magenta
    drifts darker after each cut (min(r, b) - g from about 200 down to 170), which the fixed key would keep."""
    a = np.asarray(Image.open(path).convert('RGB')).astype(np.float32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    m = np.minimum(r, b) - g
    edge = np.concatenate([m[:16].ravel(), m[-16:].ravel(), m[:, :16].ravel(), m[:, -16:].ravel()])
    bg = float(np.median(edge[edge > 100])) if (edge > 100).any() else 200.0
    lo, hi = bg - 115, bg - 22                      # opaque below lo, gone above hi
    alpha = 1 - np.clip((m - lo) / (hi - lo), 0, 1)
    spill = np.clip(m, 0, None) * np.clip((1 - alpha) * 2, 0, 1)
    out = np.dstack([np.clip(r - spill, 0, 255), g, np.clip(b - spill, 0, 255), alpha * 255]).astype(np.uint8)
    out[..., 3] = np.where(out[..., 3] < 24, 0, out[..., 3])  # compression speckle in the backdrop
    return unmix(Image.fromarray(out, 'RGBA'))

def main():
    tmp = tempfile.mkdtemp()
    try:
        src = {k: frames(os.path.join(SRC, f), tmp, k) for k, f in SOURCES.items()}
        need = sorted({(s, i) for s, a, b, _, st in CLIPS.values() for i in range(a, b, st)})
        keyed = {k: key(src[k[0]][k[1]]) for k in need}
        for s_, ref in ALIGN.items():   # move and size a source's frames onto a reference clip's median box
            med = lambda bbs: [float(np.median([b[j] for b in bbs])) for j in range(4)]
            rs, ra, rb, _, rst = CLIPS[ref]
            R = med([keyed[(rs, i)].getbbox() for i in range(ra, rb, rst)])
            mine = [q for q in keyed if q[0] == s_]
            M = med([keyed[q].getbbox() for q in mine])
            k_ = (R[3] - R[1]) / (M[3] - M[1])
            for q in mine:
                im = keyed[q]; im2 = im.resize((round(im.width * k_), round(im.height * k_)), Image.LANCZOS)
                out = Image.new('RGBA', im.size)
                out.alpha_composite(im2, (round((R[0] + R[2]) / 2 - (M[0] + M[2]) / 2 * k_), round(R[3] - M[3] * k_)))
                keyed[q] = out
        # one crop box for every frame (the union of what is drawn), so he never jumps between frames
        boxes = [im.getbbox() for q, im in keyed.items() if q[0] in BASE and im.getbbox()]
        bx0, by0 = min(b[0] for b in boxes) - 6, min(b[1] for b in boxes) - 6
        bx1, by1 = max(b[2] for b in boxes) + 6, max(b[3] for b in boxes) + 6
        vw, vh = next(iter(keyed.values())).size
        mx, my = round((bx1 - bx0) * MARGIN[0]), round((by1 - by0) * MARGIN[1])
        x0, y0, x1, y1 = max(0, bx0 - mx), max(0, by0 - my), min(vw, bx1 + mx), min(vh, by1 + my)
        long = round(LONG * max(x1 - x0, y1 - y0) / max(bx1 - bx0, by1 - by0))   # the bee keeps his resolution
        k = long / max(x1 - x0, y1 - y0)
        W, H = round((x1 - x0) * k), round((y1 - y0) * k)
        ramp = np.ones((y1 - y0, x1 - x0), np.float32)
        for ax, n in ((0, y1 - y0), (1, x1 - x0)):
            r = np.clip(np.minimum(np.arange(n), np.arange(n)[::-1]) / FEATHER, 0, 1)
            ramp *= r[:, None] if ax == 0 else r[None, :]
        cells = {}
        for (s, i), im in keyed.items():
            c = np.asarray(im.crop((x0, y0, x1, y1))).copy()
            c[..., 3] = (c[..., 3] * ramp).astype(np.uint8)
            c = Image.fromarray(c).resize((W, H), Image.LANCZOS).transpose(Image.FLIP_LEFT_RIGHT)
            bb = c.getbbox() or (0, 0, 1, 1)
            cells[(s, i)] = (c.crop(bb), bb[0], bb[1])
        # shelf-pack the trimmed frames into square pages: the core clips' frames first, then the rest on new pages
        core_q = {(CLIPS[c][0], i) for c in CORE for i in range(CLIPS[c][1], CLIPS[c][2], CLIPS[c][4])}
        pages, rects = [], {}
        n_core = 0
        for group in (sorted(q for q in cells if q in core_q), sorted(q for q in cells if q not in core_q)):
            order = sorted(group, key=lambda q: -cells[q][0].height)
            pages.append(Image.new('RGBA', (PAGE, PAGE))); px, py, shelf = 2, 2, 0
            for q in order:
                im, sx, sy = cells[q]
                if px + im.width + 2 > PAGE: px, py, shelf = 2, py + shelf + 2, 0
                if py + im.height + 2 > PAGE: pages.append(Image.new('RGBA', (PAGE, PAGE))); px, py, shelf = 2, 2, 0
                pages[-1].paste(im, (px, py))
                rects[q] = [len(pages) - 1, px, py, im.width, im.height, 0, sx, sy]
                px += im.width + 2; shelf = max(shelf, im.height)
            if not n_core: n_core = len(pages)
        clips = {}
        for name, (s, a, b, loop, st) in CLIPS.items():
            seq = list(range(a, b, st))
            if loop: seq = seq + seq[-2::-1]  # forward, back, ending on the first frame (the player skips the last)
            seq = [i for i in seq for _ in range(st)]
            if loop: seq = seq[:len(seq) - st + 1]
            clips[name] = [rects[(s, i)] for i in seq]
        os.makedirs(OUT, exist_ok=True)
        for f in os.listdir(OUT):
            if f.startswith('zb_') and f.endswith('.webp'): os.remove(os.path.join(OUT, f))
        for n, p in enumerate(pages):
            bb = p.getbbox(); p = p.crop((0, 0, PAGE, bb[3] + 2)) if bb else p
            p.save(os.path.join(OUT, f'zb_{n}.webp'), quality=80, method=6)
        # place: the canvas over the bee's box (the roaming wrapper), in % of it. Taller than the box, centred,
        # so the wings and drips can poke out of it.
        # The original clips' box keeps its old place (150% of the box's width, centred); the margin around it
        # extends past that (mirrored: the right margin is drawn on the left).
        bw, bh = bx1 - bx0, by1 - by0
        bwp = 150.0; bhp = bwp * (bh / bw) / 0.957
        px_w, px_h = bwp / bw, bhp / bh
        left = 50 - bwp / 2 - (x1 - bx1) * px_w; top = 52 - bhp / 2 - (by0 - y0) * px_h
        wpct, hpct = (x1 - x0) * px_w, (y1 - y0) * px_h
        data = {'fps': FPS, 'size': [W, H], 'pages': len(pages), 'core': n_core,
                'place': [round(left, 2), round(top, 2), round(wpct, 2), round(hpct, 2)],
                'clips': clips}
        json.dump(data, open(os.path.join(OUT, 'frames.json'), 'w'), separators=(',', ':'))
        kb = sum(os.path.getsize(os.path.join(OUT, f'zb_{n}.webp')) for n in range(len(pages))) // 1024
        print(f'canvas {W}x{H}, {len(cells)} frames on {len(pages)} pages ({kb} KB)', {c: len(v) for c, v in clips.items()})
    finally:
        shutil.rmtree(tmp)

if __name__ == '__main__':
    main()
