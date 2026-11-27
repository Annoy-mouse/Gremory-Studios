// Drop-in art: put an image in src/assets/art/ under one of the file names below and the game uses it
// in place of the piece's code-drawn placeholder. No code change is needed: the files are found when
// the game is built (Vite's import.meta.glob), and a piece without a file keeps its drawing.
// READMEART.md gives the size to paint each one at.
const files = import.meta.glob('../assets/art/*.{png,jpg,jpeg,webp}', {
	eager: true,
	query: '?url',
	import: 'default',
}) as Record<string, string>;

/** asset key -> file name (without its extension) in src/assets/art/ */
export const ART_SLOTS = {
	'soul.BLACK': 'soul_black', // the Black Soul (256 x 256)
	'chain.heaven': 'chain_link_heaven', // one gold chain link, seen flat (96 x 128)
	'chain.hell': 'chain_link_hell', // one iron chain link, seen flat (96 x 128)
	'chain.hook': 'chain_hook', // the hook on a cell (96 x 96)
	'earth.portal': 'earth_portal', // the Earth portal strip, long side up (256 x 1792)
	'feature.plaque': 'feature_plaque', // the feature plaque (1680 x 300)
	'spins.orb': 'spins_orb', // the spins orb (512 x 512)
	'meter.empty': 'meter_slot_empty', // a Scatter meter slot, empty (160 x 160)
	'meter.lit': 'meter_slot_lit', // a Scatter meter slot, lit (160 x 160)
	'zone.heavenWide': 'zone_heaven_wide', // Heaven's picture for the sideways board (1792 x 1536)
	'showpiece.burst': 'showpiece_burst', // the showpieces' burst (1024 x 1024)
	'fog.heaven': 'fog_heaven', // the clouds veiling Heaven's locked space, opaque (2048 x 2048)
	'fog.heavenWisps': 'fog_heaven_wisps', // loose clouds drifting over them, transparent (2048 x 2048)
	'fog.hell': 'fog_hell', // the smoke veiling Hell's locked space, opaque (2048 x 2048)
	'fog.hellWisps': 'fog_hell_wisps', // loose smoke drifting over it, transparent (2048 x 2048)
} as const;

export type ArtSlot = keyof typeof ART_SLOTS;

const byName: Record<string, string> = {};
for (const [path, url] of Object.entries(files)) {
	const name = path
		.split('/')
		.pop()!
		.replace(/\.\w+$/, '');
	byName[name] = url;
}

/** the slots that have a file, as engine assets (assets.ts adds them) */
export const dropInArt = Object.fromEntries(
	Object.entries(ART_SLOTS)
		.filter(([, name]) => byName[name])
		.map(([key, name]) => [key, { type: 'sprite' as const, src: byName[name] }]),
);

export const hasArt = (slot: ArtSlot) => slot in dropInArt;
