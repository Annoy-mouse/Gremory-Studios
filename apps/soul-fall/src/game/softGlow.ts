// One smooth radial glow, drawn once on a canvas and shared (animation audit, Dec 16 2026): glows
// built from stacked flat circles showed hard rings. White, so `tint` colours it; draw it with
// blendMode 'add' and anchor 0.5, sized to the glow's diameter.
import * as PIXI from 'pixi.js';

let cached: PIXI.Texture | undefined;

export const softGlow = (): PIXI.Texture => {
	if (cached) return cached;
	if (typeof document === 'undefined') return PIXI.Texture.WHITE;
	const N = 256;
	const c = document.createElement('canvas');
	c.width = c.height = N;
	const g = c.getContext('2d')!;
	const grad = g.createRadialGradient(N / 2, N / 2, 0, N / 2, N / 2, N / 2);
	// a smooth falloff: bright core, long soft tail, exactly 0 at the edge
	for (let i = 0; i <= 16; i++) {
		const t = i / 16;
		const a = Math.pow(1 - t, 2.2) * (1 - t * t * 0.15);
		grad.addColorStop(t, `rgba(255,255,255,${a.toFixed(4)})`);
	}
	g.fillStyle = grad;
	g.fillRect(0, 0, N, N);
	cached = PIXI.Texture.from(c);
	return cached;
};
