export interface Bounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function validBounds(b: unknown): Bounds | null {
  const o = b as Partial<Bounds> | null;
  if (!o) return null;
  const vals = [o.x, o.y, o.width, o.height];
  if (!vals.every((v) => typeof v === 'number' && Number.isFinite(v))) return null;
  return { x: Math.max(0, Math.round(o.x!)), y: Math.max(0, Math.round(o.y!)), width: Math.max(0, Math.min(10_000, Math.round(o.width!))), height: Math.max(0, Math.min(10_000, Math.round(o.height!))) };
}
