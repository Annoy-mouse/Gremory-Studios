// Small effect textures drawn once on a 2D canvas: soft dots, sparkles, ice slivers, snow clumps, light streaks,
// a shockwave ring and the light-sweep band. Shared by every symbol; never destroyed by symbol cleanup.
import { Texture } from 'pixi.js';

export type FxTextures = {
	dot: Texture;
	sparkle: Texture;
	shard: Texture;
	snow: Texture;
	streak: Texture;
	ring: Texture;
	sweep: Texture;
};

let cache: FxTextures | undefined;

const make = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => {
	const c = document.createElement('canvas');
	c.width = w;
	c.height = h;
	draw(c.getContext('2d')!);
	return Texture.from(c);
};

const radial = (g: CanvasRenderingContext2D, x: number, y: number, r: number, stops: [number, string][]) => {
	const grad = g.createRadialGradient(x, y, 0, x, y, r);
	for (const [o, c] of stops) grad.addColorStop(o, c);
	g.fillStyle = grad;
	g.beginPath();
	g.arc(x, y, r, 0, Math.PI * 2);
	g.fill();
};

export const getFxTextures = (): FxTextures => {
	if (cache) return cache;
	const dot = make(64, 64, (g) =>
		radial(g, 32, 32, 32, [
			[0, 'rgba(255,255,255,1)'],
			[0.35, 'rgba(255,255,255,0.55)'],
			[1, 'rgba(255,255,255,0)'],
		]),
	);
	const sparkle = make(96, 96, (g) => {
		g.translate(48, 48);
		for (const [len, wid, rot] of [
			[46, 3.2, 0],
			[46, 3.2, Math.PI / 2],
			[24, 2, Math.PI / 4],
			[24, 2, -Math.PI / 4],
		]) {
			g.save();
			g.rotate(rot);
			const grad = g.createLinearGradient(-len, 0, len, 0);
			grad.addColorStop(0, 'rgba(255,255,255,0)');
			grad.addColorStop(0.5, 'rgba(255,255,255,1)');
			grad.addColorStop(1, 'rgba(255,255,255,0)');
			g.fillStyle = grad;
			g.beginPath();
			g.moveTo(-len, 0);
			g.quadraticCurveTo(0, -wid, len, 0);
			g.quadraticCurveTo(0, wid, -len, 0);
			g.fill();
			g.restore();
		}
		radial(g, 0, 0, 12, [
			[0, 'rgba(255,255,255,1)'],
			[1, 'rgba(255,255,255,0)'],
		]);
	});
	const shard = make(48, 48, (g) => {
		const grad = g.createLinearGradient(8, 6, 40, 42);
		grad.addColorStop(0, 'rgba(255,255,255,0.95)');
		grad.addColorStop(0.5, 'rgba(205,235,255,0.75)');
		grad.addColorStop(1, 'rgba(150,200,255,0.35)');
		g.fillStyle = grad;
		g.beginPath();
		g.moveTo(24, 2);
		g.lineTo(34, 30);
		g.lineTo(22, 46);
		g.lineTo(14, 22);
		g.closePath();
		g.fill();
		g.strokeStyle = 'rgba(255,255,255,0.9)';
		g.lineWidth = 1.2;
		g.beginPath();
		g.moveTo(24, 2);
		g.lineTo(22, 46);
		g.stroke();
	});
	const snow = make(64, 64, (g) => {
		for (const [x, y, r] of [
			[32, 34, 20],
			[22, 30, 13],
			[42, 28, 14],
			[30, 22, 12],
			[38, 40, 12],
		])
			radial(g, x, y, r, [
				[0, 'rgba(255,255,255,1)'],
				[0.7, 'rgba(240,247,255,0.9)'],
				[1, 'rgba(230,240,255,0)'],
			]);
	});
	const streak = make(128, 16, (g) => {
		const grad = g.createLinearGradient(0, 0, 128, 0);
		grad.addColorStop(0, 'rgba(255,255,255,0)');
		grad.addColorStop(0.75, 'rgba(255,255,255,1)');
		grad.addColorStop(1, 'rgba(255,255,255,0)');
		g.fillStyle = grad;
		g.beginPath();
		g.ellipse(64, 8, 64, 3.5, 0, 0, Math.PI * 2);
		g.fill();
	});
	const ring = make(128, 128, (g) =>
		radial(g, 64, 64, 64, [
			[0, 'rgba(255,255,255,0)'],
			[0.72, 'rgba(255,255,255,0)'],
			[0.86, 'rgba(255,255,255,0.9)'],
			[1, 'rgba(255,255,255,0)'],
		]),
	);
	const sweep = make(64, 256, (g) => {
		const grad = g.createLinearGradient(0, 0, 64, 0);
		grad.addColorStop(0, 'rgba(255,255,255,0)');
		grad.addColorStop(0.45, 'rgba(255,255,255,0.85)');
		grad.addColorStop(0.55, 'rgba(255,255,255,0.85)');
		grad.addColorStop(1, 'rgba(255,255,255,0)');
		g.fillStyle = grad;
		g.fillRect(0, 0, 64, 256);
	});
	cache = { dot, sparkle, shard, snow, streak, ring, sweep };
	return cache;
};
