// Hand-drawn (canvas) textures for the snowstorm anticipation: crystal snowflakes, soft bokeh flakes, window frost,
// icicles and a snowdrift. Drawn once and shared by every reel; never destroyed.
import { Texture } from 'pixi.js';

export type SnowTextures = {
	crystals: Texture[];
	bokeh: Texture;
	frost: Texture;
	icicle: Texture;
	drift: Texture;
	glow: Texture;
};

let cache: SnowTextures | undefined;

const canvas = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => {
	const c = document.createElement('canvas');
	c.width = w;
	c.height = h;
	draw(c.getContext('2d')!);
	return Texture.from(c);
};

/** a six-armed snow crystal; `style` changes the branch pattern so flakes don't all look alike */
const crystal = (style: number) =>
	canvas(128, 128, (g) => {
		g.translate(64, 64);
		g.lineCap = 'round';
		g.shadowColor = 'rgba(170,215,255,0.9)';
		g.shadowBlur = 6;
		g.strokeStyle = 'rgba(255,255,255,0.97)';
		for (let a = 0; a < 6; a++) {
			g.save();
			g.rotate((a * Math.PI) / 3);
			g.lineWidth = 4.5;
			g.beginPath();
			g.moveTo(0, 0);
			g.lineTo(0, -54);
			g.stroke();
			g.lineWidth = 3;
			const branches = style === 0 ? [[18, 14], [32, 12], [44, 8]] : style === 1 ? [[24, 20], [40, 10]] : [[14, 9], [26, 15], [38, 12], [48, 6]];
			for (const [d, len] of branches) {
				for (const s of [-1, 1]) {
					g.beginPath();
					g.moveTo(0, -d);
					g.lineTo(s * len * 0.8, -d - len * 0.75);
					g.stroke();
				}
			}
			if (style === 1) {
				// little plate at the arm tip
				g.beginPath();
				g.arc(0, -52, 5, 0, Math.PI * 2);
				g.stroke();
			}
			g.restore();
		}
		g.fillStyle = 'rgba(255,255,255,1)';
		g.beginPath();
		g.arc(0, 0, style === 2 ? 9 : 6, 0, Math.PI * 2);
		g.fill();
	});

/** frost on glass along a reel edge: branching ice that is thick at the edge (x = 0) and fades inwards */
const frost = () =>
	canvas(160, 512, (g) => {
		let seed = 7;
		const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
		const grad = g.createLinearGradient(0, 0, 160, 0);
		grad.addColorStop(0, 'rgba(225,242,255,0.55)');
		grad.addColorStop(0.35, 'rgba(210,235,255,0.18)');
		grad.addColorStop(1, 'rgba(210,235,255,0)');
		g.fillStyle = grad;
		g.fillRect(0, 0, 160, 512);
		g.strokeStyle = 'rgba(255,255,255,0.85)';
		g.shadowColor = 'rgba(160,210,255,0.8)';
		g.shadowBlur = 3;
		const branch = (x: number, y: number, ang: number, len: number, w: number, depth: number) => {
			if (depth === 0 || len < 4) return;
			const x2 = x + Math.cos(ang) * len;
			const y2 = y + Math.sin(ang) * len;
			g.lineWidth = w;
			g.beginPath();
			g.moveTo(x, y);
			g.lineTo(x2, y2);
			g.stroke();
			branch(x2, y2, ang + (r() - 0.5) * 0.5, len * 0.78, w * 0.75, depth - 1);
			branch(x2, y2, ang + (r() < 0.5 ? -1 : 1) * (0.6 + r() * 0.5), len * 0.55, w * 0.6, depth - 1);
		};
		for (let i = 0; i < 26; i++) branch(0, r() * 512, (r() - 0.5) * 1.2, 18 + r() * 26, 2.4, 6);
	});

const icicle = () =>
	canvas(32, 128, (g) => {
		const grad = g.createLinearGradient(0, 0, 32, 0);
		grad.addColorStop(0, 'rgba(170,215,255,0.75)');
		grad.addColorStop(0.45, 'rgba(255,255,255,0.98)');
		grad.addColorStop(1, 'rgba(150,200,250,0.7)');
		g.fillStyle = grad;
		g.beginPath();
		g.moveTo(2, 0);
		g.quadraticCurveTo(10, 60, 16, 126);
		g.quadraticCurveTo(22, 60, 30, 0);
		g.closePath();
		g.fill();
		g.fillStyle = 'rgba(255,255,255,0.9)';
		g.fillRect(11, 6, 3, 60);
	});

const drift = () =>
	canvas(256, 96, (g) => {
		const grad = g.createLinearGradient(0, 0, 0, 96);
		grad.addColorStop(0, 'rgba(255,255,255,1)');
		grad.addColorStop(0.6, 'rgba(225,238,255,1)');
		grad.addColorStop(1, 'rgba(190,215,245,1)');
		g.fillStyle = grad;
		g.beginPath();
		g.moveTo(0, 96);
		for (const [x, y] of [[0, 60], [40, 34], [90, 46], [140, 22], [190, 40], [230, 30], [256, 52]]) g.lineTo(x, y);
		g.lineTo(256, 96);
		g.closePath();
		g.fill();
		// soft top highlight
		g.strokeStyle = 'rgba(255,255,255,0.9)';
		g.lineWidth = 3;
		g.stroke();
	});

const radialSoft = (inner: string) =>
	canvas(64, 64, (g) => {
		const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
		grad.addColorStop(0, inner);
		grad.addColorStop(1, 'rgba(255,255,255,0)');
		g.fillStyle = grad;
		g.fillRect(0, 0, 64, 64);
	});

/** cold light falling from the top of the reel */
const glow = () =>
	canvas(64, 256, (g) => {
		const v = g.createLinearGradient(0, 0, 0, 256);
		v.addColorStop(0, 'rgba(255,255,255,0.9)');
		v.addColorStop(0.5, 'rgba(255,255,255,0.35)');
		v.addColorStop(1, 'rgba(255,255,255,0.08)');
		g.fillStyle = v;
		g.fillRect(0, 0, 64, 256);
		const h = g.createLinearGradient(0, 0, 64, 0);
		h.addColorStop(0, 'rgba(0,0,0,1)');
		h.addColorStop(0.5, 'rgba(0,0,0,0)');
		h.addColorStop(1, 'rgba(0,0,0,1)');
		g.globalCompositeOperation = 'destination-out';
		g.fillStyle = h;
		g.fillRect(0, 0, 64, 256);
	});

export const getSnowTextures = (): SnowTextures => {
	cache ??= {
		crystals: [crystal(0), crystal(1), crystal(2)],
		bokeh: radialSoft('rgba(255,255,255,0.95)'),
		frost: frost(),
		icicle: icicle(),
		drift: drift(),
		glow: glow(),
	};
	return cache;
};
