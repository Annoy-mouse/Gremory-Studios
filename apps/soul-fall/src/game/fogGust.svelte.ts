// Fog blown off an opening cell. When a cell opens its frame snaps in (BoardZones) and blows the veil
// away (ZoneFog punches the hole); puffs of cloud (Heaven) or smoke (Hell) are flung off it and thin out
// as they drift over the board. ZoneFog calls `fling`; FogGust.svelte draws the puffs above the symbols.
// On the ladder climb (a feature upgrade, `gust`) there are more puffs and they go further.
import { SYMBOL_SIZE } from './constants';
import { getSymbolX } from './utils';
import { EARTH_ROW, OPEN_COLS } from './soulBoard';
import { soulSfx } from './soulSfx';

const S = SYMBOL_SIZE;

const PUFFS = 3;
const PUFFS_GUST = 6;
const PUFF_MS = 750;
const PUFF_GUST_MS = 1150;
const PUFF_SPEED = 2.2; // cells a second at the start (they slow down as they go)
const PUFF_GUST_SPEED = 4;
const MAX_PUFFS = 240; // the whole grid opening at once stays light
export const PUFF_COLOR = { heaven: 0xdcd2ff, earth: 0xc4f0e4, hell: 0xb39a90 } as const;

export type Puff = {
	x: number;
	y: number;
	vx: number;
	vy: number;
	start: number;
	life: number;
	size: number;
	color: number;
	spin: number;
};

export const fogGust = $state({ puffs: [] as Puff[] });

const seed = (a: number, b: number) => {
	const x = Math.sin(a * 91.3 + b * 47.9) * 43758.5453;
	return x - Math.floor(x);
};

export const fling = (reel: number, row: number, gust: boolean) => {
	// the 7th column has no veil (the Six to Heaven surprise), so there is nothing to blow away there
	if (reel >= OPEN_COLS || fogGust.puffs.length >= MAX_PUFFS) return;
	soulSfx('fog_clear', gust ? 0.8 : 0.45); // one whoosh however many cells open at once
	const t = performance.now();
	const x = getSymbolX(reel);
	const y = (row + 0.5) * S;
	const n = gust ? PUFFS_GUST : PUFFS;
	const speed = (gust ? PUFF_GUST_SPEED : PUFF_SPEED) * S;
	const color = PUFF_COLOR[row < EARTH_ROW ? 'heaven' : row > EARTH_ROW ? 'hell' : 'earth'];
	const added: Puff[] = [];
	for (let i = 0; i < n; i++) {
		// spread evenly round the cell, each a little off, so no two openings look stamped
		const a = ((i + seed(reel + i, row)) / n) * Math.PI * 2;
		const v = speed * (0.7 + 0.6 * seed(row + i, reel + 3));
		added.push({
			x: x + Math.cos(a) * S * 0.25,
			y: y + Math.sin(a) * S * 0.25,
			vx: Math.cos(a) * v,
			vy: Math.sin(a) * v,
			start: t,
			life: (gust ? PUFF_GUST_MS : PUFF_MS) * (0.8 + 0.4 * seed(i, reel + row)),
			size: S * (gust ? 0.7 : 0.55) * (0.8 + 0.4 * seed(reel, row + i)),
			color,
			spin: (seed(i + 7, row) - 0.5) * 2,
		});
	}
	fogGust.puffs = [...fogGust.puffs, ...added];
};

// moves the puffs on by dt ms (they slow down as they go) and drops the ones that have thinned out
export const stepPuffs = (t: number, dt: number) => {
	if (!fogGust.puffs.length) return;
	const drag = Math.exp(-dt / 260);
	for (const p of fogGust.puffs) {
		p.x += (p.vx * dt) / 1000;
		p.y += (p.vy * dt) / 1000;
		p.vx *= drag;
		p.vy *= drag;
	}
	const alive = fogGust.puffs.filter((p) => t - p.start < p.life);
	if (alive.length !== fogGust.puffs.length) fogGust.puffs = alive;
};

export const clearPuffs = () => {
	if (fogGust.puffs.length) fogGust.puffs = [];
};
