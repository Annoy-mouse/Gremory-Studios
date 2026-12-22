"""Cut Jessica's painted zombee clips (Dec 22, Gemini video on #FF00FF) into the mascot's frame pages.

  python3 key_mascot.py [main_clip.mp4 charge_clip.mp4]   (default: art/video/mascot/zombee_main.mp4, zombee_charge.mp4)

  main clip (12 s, 1280x720, 24 fps): 0-1.5 s side-on hover, drooling; 2-3.75 s lightning screech, side-on;
      4-6 s lightning screech facing out; 6-9 s front hover, snarling; 9-12 s a swarm ring (not used here).
  charge clip (3 s): he flies at the screen, crackling.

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
}

def frames(video, tmp, tag):
    d = os.path.join(tmp, tag); os.makedirs(d, exist_ok=True)
    subprocess.run(['ffmpeg', '-v', 'error', '-i', video, '-vf', f'fps={FPS}', os.path.join(d, '%04d.png')], check=True)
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

def main(main_clip, charge_clip):
    tmp = tempfile.mkdtemp()
    try:
        src = {'main': frames(main_clip, tmp, 'main'), 'charge': frames(charge_clip, tmp, 'charge')}
        need = sorted({(s, i) for s, a, b, _, st in CLIPS.values() for i in range(a, b, st)})
        keyed = {k: key(src[k[0]][k[1]]) for k in need}
        # one crop box for every frame (the union of what is drawn), so he never jumps between frames
        boxes = [im.getbbox() for im in keyed.values() if im.getbbox()]
        x0, y0 = min(b[0] for b in boxes) - 6, min(b[1] for b in boxes) - 6
        x1, y1 = max(b[2] for b in boxes) + 6, max(b[3] for b in boxes) + 6
        k = LONG / max(x1 - x0, y1 - y0)
        W, H = round((x1 - x0) * k), round((y1 - y0) * k)
        cells = {}
        for (s, i), im in keyed.items():
            c = im.crop((x0, y0, x1, y1)).resize((W, H), Image.LANCZOS).transpose(Image.FLIP_LEFT_RIGHT)
            bb = c.getbbox() or (0, 0, 1, 1)
            cells[(s, i)] = (c.crop(bb), bb[0], bb[1])
        # shelf-pack the trimmed frames into square pages
        order = sorted(cells, key=lambda q: -cells[q][0].height)
        pages, rects, px, py, shelf = [Image.new('RGBA', (PAGE, PAGE))], {}, 2, 2, 0
        for q in order:
            im, sx, sy = cells[q]
            if px + im.width + 2 > PAGE: px, py, shelf = 2, py + shelf + 2, 0
            if py + im.height + 2 > PAGE: pages.append(Image.new('RGBA', (PAGE, PAGE))); px, py, shelf = 2, 2, 0
            pages[-1].paste(im, (px, py))
            rects[q] = [len(pages) - 1, px, py, im.width, im.height, 0, sx, sy]
            px += im.width + 2; shelf = max(shelf, im.height)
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
        wpct = 150.0; hpct = wpct * (H / W) / 0.957
        data = {'fps': FPS, 'size': [W, H], 'pages': len(pages),
                'place': [round(50 - wpct / 2, 2), round(52 - hpct / 2, 2), round(wpct, 2), round(hpct, 2)],
                'clips': clips}
        json.dump(data, open(os.path.join(OUT, 'frames.json'), 'w'), separators=(',', ':'))
        kb = sum(os.path.getsize(os.path.join(OUT, f'zb_{n}.webp')) for n in range(len(pages))) // 1024
        print(f'canvas {W}x{H}, {len(cells)} frames on {len(pages)} pages ({kb} KB)', {c: len(v) for c, v in clips.items()})
    finally:
        shutil.rmtree(tmp)

if __name__ == '__main__':
    a = sys.argv[1:] or [os.path.join(SRC, 'zombee_main.mp4'), os.path.join(SRC, 'zombee_charge.mp4')]
    main(*a)
