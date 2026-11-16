import { defaultBase, type AnimLayer, type AnimProp, type AnimationDoc, type Ease, type Keyframe } from '@shared/animation.ts';

/**
 * Animation presets. Each one adds keyframes to the chosen layer starting at
 * time `t0` (and, for some, extra effect layers). They are ordinary keyframes,
 * so everything a preset creates can be edited afterwards.
 */

export interface PresetInfo {
  id: string;
  name: string;
  description: string;
}

export const PRESETS: PresetInfo[] = [
  { id: 'symbol-pop', name: 'Symbol Pop', description: 'Quick scale-up and settle, for a winning symbol.' },
  { id: 'bounce', name: 'Bounce', description: 'Jumps up and bounces back with a squash.' },
  { id: 'glow', name: 'Glow', description: 'Adds a soft, additive glow copy that pulses.' },
  { id: 'scatter-landing', name: 'Scatter Landing', description: 'Drops in from above, spins level and lands with a bounce.' },
  { id: 'wild-expansion', name: 'Wild Expansion', description: 'Stretches to fill the reel with a flash.' },
  { id: 'reel-stop', name: 'Reel Stop Impact', description: 'A short downward hit and elastic recovery.' },
  { id: 'explosion', name: 'Symbol Explosion', description: 'Swells, fades out and throws shards outwards.' },
  { id: 'win-celebration', name: 'Win Celebration', description: 'Pulses gold and bursts stars around the layer.' },
];

let counter = 0;
export const newId = (prefix = 'l') => `${prefix}${Date.now().toString(36)}${(counter++).toString(36)}`;

export function shapeLayer(name: string, shape: 'rect' | 'circle' | 'star', w: number, h: number, x: number, y: number, color: number): AnimLayer {
  return {
    id: newId(),
    name,
    asset: null,
    shape,
    color: `#${color.toString(16).padStart(6, '0')}`,
    width: w,
    height: h,
    pivotX: 0.5,
    pivotY: 0.5,
    visible: true,
    locked: false,
    blend: 'normal',
    base: { ...defaultBase(), x, y, tint: color },
    tracks: {},
  };
}

/** Replaces keyframes of `prop` from t0 to t0+span with `keys` (times relative to t0). */
function put(layer: AnimLayer, prop: AnimProp, t0: number, keys: [number, number, Ease][]): void {
  const span = keys[keys.length - 1][0];
  const kept = (layer.tracks[prop] ?? []).filter((k) => k.t < t0 - 1e-6 || k.t > t0 + span + 1e-6);
  const added: Keyframe[] = keys.map(([t, value, ease]) => ({ t: +(t0 + t).toFixed(3), value: +value.toFixed(3), ease }));
  layer.tracks[prop] = [...kept, ...added].sort((a, b) => a.t - b.t);
}

function extend(doc: AnimationDoc, end: number): void {
  if (end > doc.duration) doc.duration = +Math.min(120, end + 0.1).toFixed(2);
}

export function applyPreset(doc: AnimationDoc, layerId: string, presetId: string, t0: number): string[] {
  const layer = doc.layers.find((l) => l.id === layerId);
  if (!layer) throw new Error('Choose a layer first.');
  const b = layer.base;
  const sx = b.scaleX;
  const sy = b.scaleY;
  const added: string[] = [];
  const insertAbove = (l: AnimLayer, below = false) => {
    const i = doc.layers.indexOf(layer);
    doc.layers.splice(below ? i : i + 1, 0, l);
    added.push(l.id);
  };
  switch (presetId) {
    case 'symbol-pop':
      put(layer, 'scaleX', t0, [[0, sx, 'none'], [0.15, sx * 1.25, 'back.out(1.7)'], [0.45, sx, 'power2.out']]);
      put(layer, 'scaleY', t0, [[0, sy, 'none'], [0.15, sy * 1.25, 'back.out(1.7)'], [0.45, sy, 'power2.out']]);
      extend(doc, t0 + 0.45);
      break;
    case 'bounce':
      put(layer, 'y', t0, [[0, b.y, 'none'], [0.25, b.y - layer.height * 0.35, 'power2.out'], [0.7, b.y, 'bounce.out']]);
      put(layer, 'scaleY', t0, [[0, sy, 'none'], [0.08, sy * 0.85, 'power1.out'], [0.25, sy * 1.08, 'power2.out'], [0.7, sy, 'bounce.out']]);
      put(layer, 'scaleX', t0, [[0, sx, 'none'], [0.08, sx * 1.12, 'power1.out'], [0.25, sx * 0.95, 'power2.out'], [0.7, sx, 'bounce.out']]);
      extend(doc, t0 + 0.7);
      break;
    case 'glow': {
      const g: AnimLayer = { ...(JSON.parse(JSON.stringify(layer)) as AnimLayer), id: newId(), name: `${layer.name} glow`, blend: 'add', tracks: {} };
      g.base = { ...g.base, alpha: 0, blur: 10 };
      put(g, 'alpha', t0, [[0, 0, 'none'], [0.5, 0.85, 'sine.inOut'], [1, 0, 'sine.inOut']]);
      put(g, 'scaleX', t0, [[0, sx, 'none'], [0.5, sx * 1.15, 'sine.inOut'], [1, sx, 'sine.inOut']]);
      put(g, 'scaleY', t0, [[0, sy, 'none'], [0.5, sy * 1.15, 'sine.inOut'], [1, sy, 'sine.inOut']]);
      put(g, 'blur', t0, [[0, 10, 'none'], [1, 10, 'none']]);
      insertAbove(g, true);
      extend(doc, t0 + 1);
      break;
    }
    case 'scatter-landing':
      put(layer, 'y', t0, [[0, b.y - 320, 'none'], [0.55, b.y, 'bounce.out']]);
      put(layer, 'alpha', t0, [[0, 0, 'none'], [0.2, 1, 'power1.out']]);
      put(layer, 'rotation', t0, [[0, b.rotation - 20, 'none'], [0.5, b.rotation, 'back.out(1.7)']]);
      put(layer, 'scaleX', t0, [[0, sx * 1.3, 'none'], [0.55, sx, 'power2.out'], [0.7, sx * 1.1, 'power2.out'], [0.9, sx, 'power2.inOut']]);
      put(layer, 'scaleY', t0, [[0, sy * 1.3, 'none'], [0.55, sy, 'power2.out'], [0.7, sy * 1.1, 'power2.out'], [0.9, sy, 'power2.inOut']]);
      extend(doc, t0 + 0.9);
      break;
    case 'wild-expansion': {
      put(layer, 'scaleY', t0, [[0, sy, 'none'], [0.45, sy * 3, 'expo.out']]);
      put(layer, 'scaleX', t0, [[0, sx, 'none'], [0.15, sx * 1.1, 'power2.out'], [0.45, sx, 'power2.out']]);
      put(layer, 'tint', t0, [[0, b.tint, 'none'], [0.1, 0xfff2b0, 'power1.out'], [0.6, b.tint, 'power2.out']]);
      const flash = shapeLayer('Expansion flash', 'rect', layer.width * sx, layer.height * sy * 3, b.x, b.y, 0xffffff);
      flash.blend = 'add';
      flash.base.alpha = 0;
      put(flash, 'alpha', t0, [[0, 0, 'none'], [0.15, 0.7, 'power2.out'], [0.6, 0, 'power2.in']]);
      put(flash, 'scaleY', t0, [[0, 0.33, 'none'], [0.45, 1, 'expo.out']]);
      insertAbove(flash);
      extend(doc, t0 + 0.6);
      break;
    }
    case 'reel-stop':
      put(layer, 'y', t0, [[0, b.y - 40, 'none'], [0.08, b.y + 18, 'power2.in'], [0.45, b.y, 'elastic.out(1,0.4)']]);
      put(layer, 'scaleY', t0, [[0, sy * 1.05, 'none'], [0.08, sy * 0.88, 'power2.in'], [0.45, sy, 'elastic.out(1,0.4)']]);
      extend(doc, t0 + 0.45);
      break;
    case 'explosion': {
      put(layer, 'scaleX', t0, [[0, sx, 'none'], [0.15, sx * 1.2, 'power2.out'], [0.4, sx * 1.6, 'power2.in']]);
      put(layer, 'scaleY', t0, [[0, sy, 'none'], [0.15, sy * 1.2, 'power2.out'], [0.4, sy * 1.6, 'power2.in']]);
      put(layer, 'alpha', t0, [[0, 1, 'none'], [0.15, 1, 'none'], [0.4, 0, 'power2.in']]);
      const n = 10;
      const r = Math.max(layer.width * sx, layer.height * sy) * 1.4;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + 0.3;
        const s = shapeLayer(`Shard ${i + 1}`, i % 2 ? 'star' : 'rect', 26, 26, b.x, b.y, i % 3 === 0 ? 0xffd34d : 0xffffff);
        s.base.alpha = 0;
        put(s, 'alpha', t0, [[0, 0, 'none'], [0.14, 0, 'none'], [0.15, 1, 'none'], [0.75, 0, 'power2.in']]);
        put(s, 'x', t0, [[0.15, b.x, 'none'], [0.75, b.x + Math.cos(a) * r, 'power3.out']]);
        put(s, 'y', t0, [[0.15, b.y, 'none'], [0.75, b.y + Math.sin(a) * r + 40, 'power2.out']]);
        put(s, 'rotation', t0, [[0.15, 0, 'none'], [0.75, (i % 2 ? 1 : -1) * 300, 'power2.out']]);
        insertAbove(s);
      }
      extend(doc, t0 + 0.75);
      break;
    }
    case 'win-celebration': {
      put(layer, 'scaleX', t0, [[0, sx, 'none'], [0.2, sx * 1.3, 'back.out(1.7)'], [0.5, sx * 1.1, 'power2.inOut'], [0.8, sx * 1.3, 'power2.inOut'], [1.2, sx, 'power2.out']]);
      put(layer, 'scaleY', t0, [[0, sy, 'none'], [0.2, sy * 1.3, 'back.out(1.7)'], [0.5, sy * 1.1, 'power2.inOut'], [0.8, sy * 1.3, 'power2.inOut'], [1.2, sy, 'power2.out']]);
      put(layer, 'tint', t0, [[0, b.tint, 'none'], [0.2, 0xffe08a, 'power1.out'], [1.2, b.tint, 'power2.out']]);
      const n = 12;
      const r = Math.max(layer.width * sx, layer.height * sy) * 1.2;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const delay = (i % 3) * 0.08;
        const st = shapeLayer(`Star ${i + 1}`, 'star', 40, 40, b.x, b.y, [0xffd34d, 0xff8a9c, 0xffffff][i % 3]);
        st.blend = 'add';
        st.base.alpha = 0;
        put(st, 'alpha', t0, [[0, 0, 'none'], [0.1 + delay, 0, 'none'], [0.2 + delay, 1, 'power1.out'], [1.1 + delay, 0, 'power2.in']]);
        put(st, 'x', t0, [[0.1 + delay, b.x, 'none'], [1.1 + delay, b.x + Math.cos(a) * r, 'expo.out']]);
        put(st, 'y', t0, [[0.1 + delay, b.y, 'none'], [1.1 + delay, b.y + Math.sin(a) * r, 'expo.out']]);
        put(st, 'scaleX', t0, [[0.1 + delay, 0.3, 'none'], [0.4 + delay, 1.2, 'back.out(1.7)'], [1.1 + delay, 0.6, 'power2.in']]);
        put(st, 'scaleY', t0, [[0.1 + delay, 0.3, 'none'], [0.4 + delay, 1.2, 'back.out(1.7)'], [1.1 + delay, 0.6, 'power2.in']]);
        put(st, 'rotation', t0, [[0.1 + delay, 0, 'none'], [1.1 + delay, 180, 'power1.out']]);
        insertAbove(st);
      }
      extend(doc, t0 + 1.35);
      break;
    }
    default:
      throw new Error('Unknown preset.');
  }
  return added;
}
