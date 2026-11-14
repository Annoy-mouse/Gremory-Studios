// Loads the bauble atlases (built by art/baubles/build_atlas.py). Shared by every bauble; never destroyed by one.
import { Assets, Rectangle, Texture } from 'pixi.js';

import bodyHd from './assets/body_hd.webp?url';
import bodySd from './assets/body_sd.webp?url';
import patternHd from './assets/pattern_hd.webp?url';
import patternSd from './assets/pattern_sd.webp?url';
import textHd from './assets/text_hd.webp?url';
import textSd from './assets/text_sd.webp?url';

export const BAUBLE_COLOURS = ['ruby', 'emerald', 'sapphire', 'amethyst', 'champagne', 'cyan', 'rose', 'pearl', 'copper', 'teal'] as const;
export type BaubleColour = (typeof BAUBLE_COLOURS)[number];
export const BAUBLE_VALUES = [2, 3, 4, 5, 10, 25, 50, 100, 200, 500, 1000] as const;
export type BaubleValue = (typeof BAUBLE_VALUES)[number];
/** what a bauble shows: a multiplier value, or WILD (the Wild symbol is the same bauble with WILD lettering) */
export type BaubleFace = BaubleValue | 'WILD';
export const BAUBLE_FACES: readonly BaubleFace[] = [...BAUBLE_VALUES, 'WILD'];

type Frames = Record<string, number[]>;
type Sheet = { file: string; size: [number, number]; frames: Frames };
type Meta = {
	geometry: { view: number; radius: number; centreY: number; textLon: number; textLat: number };
	tiers: Record<'hd' | 'sd', { body: Sheet; pattern: Sheet; text: Sheet }>;
};

const META = (import.meta.glob('./assets/baubles.json', { eager: true, import: 'default' }) as Record<string, Meta>)['./assets/baubles.json'];
const URLS = { hd: { body: bodyHd, pattern: patternHd, text: textHd }, sd: { body: bodySd, pattern: patternSd, text: textSd } };

export type BaubleAtlas = {
	tier: 'hd' | 'sd';
	geometry: Meta['geometry'];
	/** whole atlas textures (the body shader samples them) */
	body: Texture;
	pattern: Texture;
	text: Texture;
	/** sub-textures for the plain sprites */
	spec: Texture;
	cap: Texture;
	string: Texture;
	/** atlas rect in uv (x, y, w, h) */
	rect: (sheet: 'body' | 'pattern' | 'text', name: string) => [number, number, number, number];
};

const cache = new Map<string, Promise<BaubleAtlas>>();

export const loadBaubleAtlas = (tier: 'hd' | 'sd'): Promise<BaubleAtlas> => {
	if (!cache.has(tier)) {
		cache.set(
			tier,
			(async () => {
				const t = META.tiers[tier];
				const [body, pattern, text] = await Promise.all([
					Assets.load<Texture>(URLS[tier].body),
					Assets.load<Texture>(URLS[tier].pattern),
					Assets.load<Texture>(URLS[tier].text),
				]);
				const sub = (name: string) => {
					const f = t.body.frames[name];
					return new Texture({ source: body.source, frame: new Rectangle(f[0], f[1], f[2], f[3]) });
				};
				const rect = (sheet: 'body' | 'pattern' | 'text', name: string): [number, number, number, number] => {
					const s = t[sheet];
					const f = s.frames[name];
					if (!f) {
						console.warn(`[bauble] missing ${sheet} frame ${name}`);
						return [0, 0, 0, 0];
					}
					return [f[0] / s.size[0], f[1] / s.size[1], f[2] / s.size[0], f[3] / s.size[1]];
				};
				return { tier, geometry: META.geometry, body, pattern, text, spec: sub('spec'), cap: sub('cap'), string: sub('string'), rect };
			})(),
		);
	}
	return cache.get(tier)!;
};
