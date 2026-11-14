// Loads a frost symbol's layer atlas (built by art/frost/build_atlas.py) and cuts it into one texture per layer.
// Textures are shared by every symbol of that kind and are never destroyed by symbol cleanup.
import { Assets, Rectangle, Texture } from 'pixi.js';
import type { AkitaRigMeta } from './akitaRig';

import hdA from './assets/A_hd.webp?url';
import sdA from './assets/A_sd.webp?url';
import hdK from './assets/K_hd.webp?url';
import sdK from './assets/K_sd.webp?url';
import hdQ from './assets/Q_hd.webp?url';
import sdQ from './assets/Q_sd.webp?url';
import hdJ from './assets/J_hd.webp?url';
import sdJ from './assets/J_sd.webp?url';
import hdStar from './assets/STAR_hd.webp?url';
import sdStar from './assets/STAR_sd.webp?url';
import hdBone from './assets/BONE_hd.webp?url';
import sdBone from './assets/BONE_sd.webp?url';
import hdBell from './assets/BELL_hd.webp?url';
import sdBell from './assets/BELL_sd.webp?url';
import hdAkita from './assets/AKITA_hd.webp?url';
import sdAkita from './assets/AKITA_sd.webp?url';

export const FROST_LAYERS = ['bg', 'env', 'rear', 'frost', 'shadow', 'letter', 'core', 'deco', 'trim', 'spec', 'glow', 'snow', 'front'] as const;
/** layers only some symbols have (the Star's glowing heart); missing ones are simply empty */
const OPTIONAL_LAYERS: readonly string[] = ['core', 'deco', 'trim'];
export type FrostLayer = (typeof FROST_LAYERS)[number];
export type FrostSymbolId = 'A' | 'K' | 'Q' | 'J' | 'STAR' | 'BONE' | 'BELL' | 'AKITA';
export const FROST_SYMBOL_IDS: FrostSymbolId[] = ['A', 'K', 'Q', 'J', 'STAR', 'BONE', 'BELL', 'AKITA'];

type AtlasMeta = {
	view: number;
	/** pivot points (tile fractions) for layers that swing or bounce on their own (Bone: bow 'core', bell 'deco') */
	anchors?: Record<string, [number, number]>;
	/** the Akita's rig (akitaRig.ts) */
	rig?: AkitaRigMeta;
	tiers: Record<string, { tile: number; frames: Record<string, number[]> }>;
};

// atlas descriptions written by build_atlas.py
const META = import.meta.glob('./assets/*.json', { eager: true, import: 'default' }) as Record<string, AtlasMeta>;

const SOURCES: Record<FrostSymbolId, { meta: AtlasMeta; urls: Record<'hd' | 'sd', string> }> = {
	A: { meta: META['./assets/A.json'], urls: { hd: hdA, sd: sdA } },
	K: { meta: META['./assets/K.json'], urls: { hd: hdK, sd: sdK } },
	Q: { meta: META['./assets/Q.json'], urls: { hd: hdQ, sd: sdQ } },
	J: { meta: META['./assets/J.json'], urls: { hd: hdJ, sd: sdJ } },
	STAR: { meta: META['./assets/STAR.json'], urls: { hd: hdStar, sd: sdStar } },
	BONE: { meta: META['./assets/BONE.json'], urls: { hd: hdBone, sd: sdBone } },
	BELL: { meta: META['./assets/BELL.json'], urls: { hd: hdBell, sd: sdBell } },
	AKITA: { meta: META['./assets/AKITA.json'], urls: { hd: hdAkita, sd: sdAkita } },
};

export type FrostAtlas = {
	id: FrostSymbolId;
	tier: 'hd' | 'sd';
	/** art covers -view..view cell half-sizes */
	view: number;
	/** texture pixels per tile */
	tile: number;
	textures: Record<FrostLayer, Texture>;
	anchors: Record<string, [number, number]>;
	rig?: AkitaRigMeta;
	/** layers that were missing from the atlas (drawn as empty) */
	missing: FrostLayer[];
};

const loaded = new Map<string, Promise<FrostAtlas>>();
const ready = new Map<string, FrostAtlas>();

/** the atlas if it has already loaded (cells that are rebuilt can then show their art on the same frame) */
export const peekFrostAtlas = (id: FrostSymbolId, tier: 'hd' | 'sd') => ready.get(`${id}:${tier}`);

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
						if (!OPTIONAL_LAYERS.includes(layer)) missing.push(layer);
						textures[layer] = Texture.EMPTY;
						continue;
					}
					textures[layer] = new Texture({ source: base.source, frame: new Rectangle(f[0], f[1], f[2], f[3]) });
				}
				if (missing.length) console.warn(`[frost] ${id} ${tier}: missing layers ${missing.join(', ')}`);
				const atlas = { id, tier, view: src.meta.view, tile: info?.tile ?? 256, textures, missing, anchors: src.meta.anchors ?? {}, rig: src.meta.rig };
				ready.set(key, atlas);
				return atlas;
			})(),
		);
	}
	return loaded.get(key)!;
};
