import type { Result } from './ipc.ts';

/**
 * Animation documents made in the Animation Studio. A document is a scene of
 * image layers plus a GSAP-style timeline: per layer, tracks of keyframes for
 * transform properties. The same data drives the editor preview (PixiJS +
 * GSAP in Studio) and the game (the runtime written by "Add to game").
 */

export const ANIM_SCHEMA_VERSION = 1;

export type AnimProp = 'x' | 'y' | 'scaleX' | 'scaleY' | 'rotation' | 'alpha' | 'tint' | 'blur';
export const ANIM_PROPS: AnimProp[] = ['x', 'y', 'scaleX', 'scaleY', 'rotation', 'alpha', 'tint', 'blur'];

export const EASES = [
  'none',
  'power1.out',
  'power2.out',
  'power3.out',
  'power2.in',
  'power2.inOut',
  'back.out(1.7)',
  'back.in(1.7)',
  'elastic.out(1,0.4)',
  'bounce.out',
  'expo.out',
  'sine.inOut',
  'circ.out',
] as const;
export type Ease = (typeof EASES)[number];

export interface Keyframe {
  /** Seconds from the start of the timeline. */
  t: number;
  value: number;
  /** Ease used to arrive at this keyframe from the previous one. */
  ease: Ease;
}

export interface AnimLayer {
  id: string;
  name: string;
  /** File name under the project's animations/assets folder, or null for a shape. */
  asset: string | null;
  shape: 'rect' | 'circle' | 'star' | null;
  color: string;
  width: number;
  height: number;
  /** Pivot as a fraction of the layer's size (0.5, 0.5 = centre). */
  pivotX: number;
  pivotY: number;
  visible: boolean;
  locked: boolean;
  blend: 'normal' | 'add' | 'screen' | 'multiply';
  /** Base values used where a property has no keyframes. */
  base: Record<AnimProp, number>;
  tracks: Partial<Record<AnimProp, Keyframe[]>>;
}

export interface AnimationDoc {
  $schema: 'gremory-studio/animation';
  schemaVersion: typeof ANIM_SCHEMA_VERSION;
  id: string;
  name: string;
  /** Stage size (design resolution). */
  width: number;
  height: number;
  background: string;
  duration: number;
  loop: boolean;
  speed: number;
  layers: AnimLayer[];
  createdAt: string;
  updatedAt: string;
  preset: string | null;
}

export interface AnimationSummary {
  id: string;
  name: string;
  duration: number;
  layers: number;
  updatedAt: string;
}

export interface AnimAsset {
  file: string;
  width: number;
  height: number;
  bytes: number;
}

export interface SpriteSheetBake {
  /** PNG as base64 (no data: prefix), rendered and packed in the renderer from real frames. */
  pngBase64: string;
  frames: { x: number; y: number; w: number; h: number }[];
  frameWidth: number;
  frameHeight: number;
  fps: number;
}

export const RESOLUTIONS: { id: string; label: string; width: number; height: number }[] = [
  { id: 'desktop', label: 'Desktop 1920×1080', width: 1920, height: 1080 },
  { id: 'stake', label: 'Stake frame 1200×675', width: 1200, height: 675 },
  { id: 'mobile', label: 'Mobile portrait 1080×1920', width: 1080, height: 1920 },
  { id: 'mobile-l', label: 'Mobile landscape 1920×1080', width: 1920, height: 1080 },
  { id: 'symbol', label: 'Symbol 512×512', width: 512, height: 512 },
];

export interface AnimationApi {
  list(projectId: string): Promise<Result<AnimationSummary[]>>;
  load(projectId: string, id: string): Promise<Result<AnimationDoc>>;
  save(projectId: string, doc: AnimationDoc): Promise<Result<AnimationSummary>>;
  duplicate(projectId: string, id: string): Promise<Result<AnimationSummary>>;
  remove(projectId: string, id: string): Promise<Result<boolean>>;
  importAsset(projectId: string, path?: string): Promise<Result<AnimAsset | null>>;
  /** For drag and drop: the renderer passes bytes of a dropped image file. */
  importAssetBytes(projectId: string, name: string, base64: string): Promise<Result<AnimAsset>>;
  assets(projectId: string): Promise<Result<AnimAsset[]>>;
  readAsset(projectId: string, file: string): Promise<Result<string>>;
  exportConfig(projectId: string, id: string): Promise<Result<string | null>>;
  bakeSpriteSheet(projectId: string, id: string, bake: SpriteSheetBake): Promise<Result<{ png: string; json: string } | null>>;
  addToGame(projectId: string, id: string): Promise<Result<{ app: string; files: string[]; needsInstall: boolean }>>;
}

export const ANIMATION_CHANNELS = {
  'animation.list': 'gs:animation:list',
  'animation.load': 'gs:animation:load',
  'animation.save': 'gs:animation:save',
  'animation.duplicate': 'gs:animation:duplicate',
  'animation.remove': 'gs:animation:remove',
  'animation.importAsset': 'gs:animation:importAsset',
  'animation.importAssetBytes': 'gs:animation:importAssetBytes',
  'animation.assets': 'gs:animation:assets',
  'animation.readAsset': 'gs:animation:readAsset',
  'animation.exportConfig': 'gs:animation:exportConfig',
  'animation.bakeSpriteSheet': 'gs:animation:bakeSpriteSheet',
  'animation.addToGame': 'gs:animation:addToGame',
} as const;

export function isSafeId(s: unknown): s is string {
  return typeof s === 'string' && /^[a-z0-9][a-z0-9-]{0,63}$/.test(s);
}

export function defaultBase(): Record<AnimProp, number> {
  return { x: 0, y: 0, scaleX: 1, scaleY: 1, rotation: 0, alpha: 1, tint: 0xffffff, blur: 0 };
}

/** Value of a track at time t (used by the editor and the exported runtime alike for scrubbing). */
export function sampleTrack(track: Keyframe[] | undefined, base: number, t: number, ease: (name: Ease, p: number) => number): number {
  if (!track || track.length === 0) return base;
  const k = [...track].sort((a, b) => a.t - b.t);
  if (t <= k[0].t) return k[0].value;
  for (let i = 1; i < k.length; i++) {
    if (t <= k[i].t) {
      const span = k[i].t - k[i - 1].t;
      const p = span <= 0 ? 1 : (t - k[i - 1].t) / span;
      return k[i - 1].value + (k[i].value - k[i - 1].value) * ease(k[i].ease, p);
    }
  }
  return k[k.length - 1].value;
}

/** Validates a document from disk or the renderer. Returns problems (empty = valid). */
export function validateDoc(d: unknown): string[] {
  const p: string[] = [];
  const o = d as Partial<AnimationDoc> | null;
  if (!o || typeof o !== 'object') return ['Not an animation document.'];
  if (!isSafeId(o.id)) p.push('Invalid id.');
  if (typeof o.name !== 'string' || !o.name.trim() || o.name.length > 80) p.push('Name must be 1–80 characters.');
  for (const k of ['width', 'height'] as const) if (typeof o[k] !== 'number' || o[k]! < 16 || o[k]! > 8192) p.push(`${k} must be 16–8192.`);
  if (typeof o.duration !== 'number' || o.duration <= 0 || o.duration > 120) p.push('Duration must be 0–120 s.');
  if (!Array.isArray(o.layers) || o.layers.length > 200) p.push('Layers must be a list (max 200).');
  else
    for (const l of o.layers) {
      if (!l || typeof l.id !== 'string' || typeof l.name !== 'string') p.push('A layer is malformed.');
      else if (l.asset !== null && (typeof l.asset !== 'string' || !/^[A-Za-z0-9._-]+$/.test(l.asset))) p.push(`Layer “${l.name}” has an invalid asset name.`);
      else
        for (const [prop, keys] of Object.entries(l.tracks ?? {})) {
          if (!(ANIM_PROPS as string[]).includes(prop)) p.push(`Unknown property ${prop}.`);
          if (!Array.isArray(keys) || keys.some((k) => typeof k.t !== 'number' || typeof k.value !== 'number' || !(EASES as readonly string[]).includes(k.ease))) p.push(`Track ${prop} on “${l.name}” is malformed.`);
        }
    }
  return p;
}
