// Loads the Christmas tree Scatter atlas (built by art/scatter/build_atlas.py) and cuts it into one texture per frame.
// Textures are shared by every tree and never destroyed by tree cleanup.
import { Assets, Rectangle, Texture } from 'pixi.js';

import hdUrl from './assets/scatter_hd.webp?url';
import sdUrl from './assets/scatter_sd.webp?url';

/** a frame's place in the atlas (fractions) and on the symbol (cell units: the cell spans -1..1, y up) */
export type ScatterFrame = { u: number; v: number; uw: number; vh: number; cx: number; cy: number; w: number; h: number };
export type ScatterMeta = {
	view: number;
	frames: Record<string, ScatterFrame>;
	/** fairy-light bulbs that can be seen (cell units) and their colour */
	lights: { x: number; y: number; colour: string }[];
	/** baubles: centre, radius and the top of the cap (the sway pivot), plus their frame */
	baubles: { x: number; y: number; r: number; top: number; frame: string }[];
	star: [number, number];
};

const META = import.meta.glob('./assets/scatter.json', { eager: true, import: 'default' }) as Record<string, ScatterMeta>;
export const SCATTER_META: ScatterMeta = META['./assets/scatter.json'];

export type ScatterAtlas = {
	tier: 'hd' | 'sd';
	meta: ScatterMeta;
	textures: Record<string, Texture>;
};

/**
 * The tree's size and vertical offset (pixels) so all of its art - pot to star tip - fits inside a cell of `cell`
 * pixels with `margin` (fraction of the cell) to spare, centred. The board mask clips anything outside the cell, so
 * on the top row an overhanging star would be cut off.
 */
export const fitScatterInCell = (cell: number, margin = 0.03) => {
	const fs = Object.values(SCATTER_META.frames);
	const top = Math.max(...fs.map((f) => f.cy + f.h / 2));
	const bottom = Math.min(...fs.map((f) => f.cy - f.h / 2));
	const left = Math.min(...fs.map((f) => f.cx - f.w / 2));
	const right = Math.max(...fs.map((f) => f.cx + f.w / 2));
	const k = Math.min(1, (2 * (1 - margin)) / (top - bottom), (2 * (1 - margin)) / (right - left));
	const size = cell * k;
	// art is centred at (top + bottom) / 2 cell units above the cell centre; move it down by that (y down in pixels)
	return { size, offsetY: ((top + bottom) / 2) * (size / 2) };
};

const loaded = new Map<string, Promise<ScatterAtlas>>();

export const loadScatterAtlas = (tier: 'hd' | 'sd'): Promise<ScatterAtlas> => {
	if (!loaded.has(tier)) {
		loaded.set(
			tier,
			(async () => {
				const base = await Assets.load<Texture>(tier === 'hd' ? hdUrl : sdUrl);
				const W = base.source.width;
				const H = base.source.height;
				const textures: Record<string, Texture> = {};
				for (const [name, f] of Object.entries(SCATTER_META.frames)) {
					textures[name] = new Texture({
						source: base.source,
						frame: new Rectangle(Math.round(f.u * W), Math.round(f.v * H), Math.max(1, Math.round(f.uw * W)), Math.max(1, Math.round(f.vh * H))),
					});
				}
				return { tier, meta: SCATTER_META, textures };
			})(),
		);
	}
	return loaded.get(tier)!;
};
