// Loads a frost symbol's layer atlas (built by art/frost/build_atlas.py) and cuts it into one texture per layer.
// Textures are shared by every symbol of that kind and are never destroyed by symbol cleanup.
import { Assets, Rectangle, Texture } from 'pixi.js';

import hdA from './assets/A_hd.webp?url';
import sdA from './assets/A_sd.webp?url';
import hdK from './assets/K_hd.webp?url';
import sdK from './assets/K_sd.webp?url';
import hdQ from './assets/Q_hd.webp?url';
import sdQ from './assets/Q_sd.webp?url';
import hdJ from './assets/J_hd.webp?url';
import sdJ from './assets/J_sd.webp?url';

export const FROST_LAYERS = ['bg', 'env', 'rear', 'frost', 'shadow', 'letter', 'spec', 'glow', 'snow', 'front'] as const;
export type FrostLayer = (typeof FROST_LAYERS)[number];
export type FrostSymbolId = 'A' | 'K' | 'Q' | 'J';
export const FROST_SYMBOL_IDS: FrostSymbolId[] = ['A', 'K', 'Q', 'J'];

type AtlasMeta = {
	view: number;
	tiers: Record<string, { tile: number; frames: Record<string, number[]> }>;
};

// atlas descriptions written by build_atlas.py
const META = import.meta.glob('./assets/*.json', { eager: true, import: 'default' }) as Record<string, AtlasMeta>;

const SOURCES: Record<FrostSymbolId, { meta: AtlasMeta; urls: Record<'hd' | 'sd', string> }> = {
	A: { meta: META['./assets/A.json'], urls: { hd: hdA, sd: sdA } },
	K: { meta: META['./assets/K.json'], urls: { hd: hdK, sd: sdK } },
	Q: { meta: META['./assets/Q.json'], urls: { hd: hdQ, sd: sdQ } },
	J: { meta: META['./assets/J.json'], urls: { hd: hdJ, sd: sdJ } },
};

export type FrostAtlas = {
	id: FrostSymbolId;
	tier: 'hd' | 'sd';
	/** art covers -view..view cell half-sizes */
	view: number;
	/** texture pixels per tile */
	tile: number;
	textures: Record<FrostLayer, Texture>;
	/** layers that were missing from the atlas (drawn as empty) */
	missing: FrostLayer[];
};

const loaded = new Map<string, Promise<FrostAtlas>>();

export const loadFrostAtlas = (id: FrostSymbolId, tier: 'hd' | 'sd'): Promise<FrostAtlas> => {
	const key = `${id}:${tier}`;
	if (!loaded.has(key)) {
		loaded.set(
			key,
			(async () => {
				const src = SOURCES[id];
				const info = src.meta.tiers[tier];
				const base = await Assets.load<Texture>(src.urls[tier]);
				const missing: FrostLayer[] = [];
				const textures = {} as Record<FrostLayer, Texture>;
				for (const layer of FROST_LAYERS) {
					const f = info?.frames[layer];
					if (!f) {
						missing.push(layer);
						textures[layer] = Texture.EMPTY;
						continue;
					}
					textures[layer] = new Texture({ source: base.source, frame: new Rectangle(f[0], f[1], f[2], f[3]) });
				}
				if (missing.length) console.warn(`[frost] ${id} ${tier}: missing layers ${missing.join(', ')}`);
				return { id, tier, view: src.meta.view, tile: info?.tile ?? 256, textures, missing };
			})(),
		);
	}
	return loaded.get(key)!;
};
