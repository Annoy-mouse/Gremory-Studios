import { TextureSource } from 'pixi.js';
import { symbolArt } from './symbolArt';
import { dropInArt } from './dropInArt';
import { angelArt } from './angelRig';
import { angel2Art } from './angelRig2';
import { demon2Art } from './demonRig2';
import { rigFaceArt } from './rigFaces';
import { symbolFxArt } from './symbolFx';

// '../../assets/...' entries are the engine sample's files in static/assets, which the build copies to
// assets/ beside index.html: they resolve at runtime, so each carries /* @vite-ignore */ to say so
// (otherwise every one is a "doesn't exist at build time" warning that hides real ones).

// Sharp at the sizes the game is drawn: no mipmaps (smaller copies made on load). Symbols are painted at
// 512 px and drawn at about 150-380 device px; there plain linear filtering of the full picture is the
// closest to an ideal (Lanczos) shrink. Measured on K, H1 and L1 (art/symbols, Dec 16 2026): at 300 px
// the mean error is 3-11 against 6-20 with 'nearest' mipmaps, which drew from the half-size copy
// and stretched it back up (the blur Jessica saw, "everything looks so blurry"); trilinear was
// softer still. Mipmaps only win below about 110 px, which the board never draws. Soul Fall only;
// set before anything loads.
TextureSource.defaultOptions.autoGenerateMipmaps = false;
TextureSource.defaultOptions.scaleMode = 'linear';

// Jessica's soul art, two layers each (SoulOrb.svelte animates them apart): `soul.<ORB>` is the soul
// itself (the figure, the hourglass) and `soul.<ORB>.glow` the flame behind it. Not symbols in the
// game file, so they are plain sprites here, not `soul art` output.
const soulGlow = (orb: string) => ({
	type: 'sprite' as const,
	src: new URL(`../assets/souls/${orb}_glow.png`, import.meta.url).href,
});
// Jessica's soul figures (assets/souls/figures, 320 x 640, a man and a woman of each): a Blue Soul's
// figure and flame change colour with its value (SOUL_TIERS in SoulOrb.svelte); the Green and Golden
// Souls have their own figures. `.m` / `.f`: each soul picks one when it appears.
const fig = (file: string) => ({
	type: 'sprite' as const,
	src: new URL(`../assets/souls/figures/${file}.png`, import.meta.url).href,
});
const soulFigures = Object.fromEntries([
	...[0, 1, 2, 3, 4, 5].flatMap((t) => [
		[`soul.tier.${t}.m`, fig(`tier${t}_m`)],
		[`soul.tier.${t}.f`, fig(`tier${t}_f`)],
		[`soul.tier.${t}.glow`, fig(`tier${t}_glow`)],
	]),
	...['GREEN', 'GOLDEN'].flatMap((o) => [
		[`soul.${o}.m`, fig(`${o}_m`)],
		[`soul.${o}.f`, fig(`${o}_f`)],
	]),
]);
// The Scales of Judgement (SoulScales.svelte): Jessica's painted parts and the verdict's bursts. `file` has
// its extension: the repainted parts are WebP (art/hires/build_hires.py), the rest PNG
const scaleFile = (file: string) => ({
	type: 'sprite' as const,
	src: new URL(`../assets/scale/${file}`, import.meta.url).href,
});
const scaleArt = {
	'scale.pillar': scaleFile('scale_pillar.webp'),
	'scale.cap': scaleFile('scale_cap.webp'),
	'scale.beamL': scaleFile('scale_beamL.webp'),
	'scale.beamR': scaleFile('scale_beamR.webp'),
	'scale.panGold': scaleFile('scale_pan_gold.webp'),
	'scale.panIron': scaleFile('scale_pan_iron.webp'),
	'scale.glowHeaven': scaleFile('pan_glow_heaven.png'),
	'scale.glowHell': scaleFile('pan_glow_hell.png'),
	'scale.mercy': scaleFile('burst_mercy.webp'),
	'scale.damnation': scaleFile('burst_damnation.webp'),
};
// The win plaques (Win.svelte, SoulWin.svelte)
const winFile = (file: string) => ({
	type: 'sprite' as const,
	src: new URL(`../assets/wins/${file}`, import.meta.url).href,
});
const winArt = {
	'win.plaque.win': winFile('plaque_win.webp'),
	'win.plaque.big': winFile('plaque_big_win.webp'),
	'win.plaque.mega': winFile('plaque_mega_win.webp'),
	'win.plaque.epic': winFile('plaque_epic_win.webp'),
	'win.plaque.super': winFile('plaque_super_win.png'),
	'win.plaque.eternal': winFile('plaque_eternal_fortune.png'),
	'win.plaque.max': winFile('plaque_max_win.png'),
};
const soulArt = {
	'soul.BLUE.glow': soulGlow('BLUE'),
	'soul.GREEN.glow': soulGlow('GREEN'),
	'soul.PURPLE.glow': soulGlow('PURPLE'),
	'soul.GOLDEN.glow': soulGlow('GOLDEN'),
	'soul.PRISM.glow': soulGlow('PRISM'),
	'soul.BLACK.glow': soulGlow('BLACK'),
	'soul.SCATTER.glow': soulGlow('SCATTER'),
	'soul.BLACK': { type: 'sprite', src: new URL('../assets/souls/BLACK.png', import.meta.url).href },
	'soul.BLUE': { type: 'sprite', src: new URL('../assets/souls/BLUE.png', import.meta.url).href },
	'soul.GREEN': { type: 'sprite', src: new URL('../assets/souls/GREEN.png', import.meta.url).href },
	'soul.PURPLE': {
		type: 'sprite',
		src: new URL('../assets/souls/PURPLE.png', import.meta.url).href,
	},
	'soul.GOLDEN': {
		type: 'sprite',
		src: new URL('../assets/souls/GOLDEN.png', import.meta.url).href,
	},
	'soul.PRISM': { type: 'sprite', src: new URL('../assets/souls/PRISM.png', import.meta.url).href },
	// Jessica's plain souls (no figure) for the lost souls drifting in and out of the fog (BoardZones):
	// sources art/souls/gold_soul.kra and blue_soul.kra
	'soul.wanderGold': {
		type: 'sprite',
		src: new URL('../assets/souls/wander_gold.png', import.meta.url).href,
	},
	'soul.wanderBlue': {
		type: 'sprite',
		src: new URL('../assets/souls/wander_blue.png', import.meta.url).href,
	},
	// the cover (CoverArt.svelte): Jessica's key art as the blurred backdrop, and her logo. Loaded first,
	// with the background, so the cover is there while everything else loads
	'cover.backdrop': {
		type: 'sprite',
		src: new URL('../assets/cover/cover_backdrop.jpg', import.meta.url).href,
		preload: true,
	},
	// the base game's background (Background.svelte): the same key art, sharp (art/loading/key_art.png)
	'background.keyArt': {
		type: 'sprite',
		src: new URL('../assets/cover/key_art.jpg', import.meta.url).href,
		preload: true,
	},
	'cover.logo': {
		type: 'sprite',
		src: new URL('../assets/cover/logo.png', import.meta.url).href,
		preload: true,
	},
	// background (Background.svelte): Jessica's Heaven light above, Hell fire below
	// (source: art/background/soul_base_background.kra)
	background: {
		type: 'sprite',
		src: new URL('../assets/background/soul_base_background.jpg', import.meta.url).href,
		preload: true,
	},
	// PLACEHOLDER zone pictures, always behind Heaven / Hell, revealed as their cells open (BoardZones, ZoneFog)
	'zone.heaven': {
		type: 'sprite',
		src: new URL('../assets/zones/zone_heaven.jpg', import.meta.url).href,
	},
	'zone.hell': {
		type: 'sprite',
		src: new URL('../assets/zones/zone_hell.jpg', import.meta.url).href,
	},
	'soul.SCATTER': {
		type: 'sprite',
		src: new URL('../assets/souls/SCATTER.png', import.meta.url).href,
	},
} as const;

// Jessica's particle sheet (assets/particles, 256 x 256 each, cut from black): embers that cool to ash,
// gold sparkles, feathers, smoke puffs and blue soul wisps. Keys `p.<name>`; see particles.ts.
const particleArt = Object.fromEntries(
	[
		...[0, 1, 2, 3].map((i) => `ember${i}`),
		'ash0',
		'ash1',
		...[0, 1, 2, 3, 4, 5].map((i) => `spark${i}`),
		...[0, 1, 2, 3, 4, 5].map((i) => `feather${i}`),
		...[0, 1, 2, 3].map((i) => `smoke${i}`),
		'wisp0',
		'wisp1',
	].map((n) => [
		`p.${n}`,
		{ type: 'sprite' as const, src: new URL(`../assets/particles/${n}.png`, import.meta.url).href },
	]),
);

// Soul's Choice (FeatureOverlay.svelte): Jessica's yin-yang card back; its fronts (her plain card frame
// holding the picture of the feature it picks, the same picture as that feature's buy card); the glowing
// outlines (plain while it waits, gold for Heaven, rainbow for Six to Heaven) and the rings under it
const choiceFile = (file: string) => ({
	type: 'sprite' as const,
	src: new URL(`../assets/soulchoice/${file}.png`, import.meta.url).href,
});
const choiceArt = {
	'choice.card': choiceFile('card_yinyang'),
	'choice.front.pearly_gates': choiceFile('front_pearly_gates'), // Angelic Blessing
	'choice.front.river_styx': choiceFile('front_river_styx'), // Demonic Rage
	'choice.front.six_to_heaven': choiceFile('front_six_to_heaven'), // Celestial Ascension
	'choice.front.soul_link': choiceFile('front_soul_link'), // the altar: the book and two linked souls
	'choice.front.soul_tied': choiceFile('front_soul_tied'), // the altar: four souls on a ring of light
	'choice.outline.plain': choiceFile('card_outline_plain'),
	'choice.outline.gold': choiceFile('card_outline_gold'),
	'choice.outline.rainbow': choiceFile('card_outline_rainbow'),
	'choice.ring.gold': choiceFile('ring_gold'),
	'choice.ring.red': choiceFile('ring_red'),
};
// the soul freed by a winning cluster (SoulWisps.svelte): Jessica's blue wisp trail, head on the left
const wispArt = {
	'soul.wisp': { type: 'sprite' as const, src: new URL('../assets/wisp/soul_wisp_streak.png', import.meta.url).href },
};

// Jessica's fog tiles (ZoneFog.svelte, FogGust.svelte): a cloud tile over every locked cell (tinted
// ember-red in Hell); golden puffs blown off Heaven's cells and smoke plumes off Hell's as they open
const fogTile = (file: string) => ({
	type: 'sprite' as const,
	src: new URL(`../assets/fogtiles/${file}.png`, import.meta.url).href,
});
const fogTileArt = Object.fromEntries([
	...[0, 1, 2, 3, 4, 5].map((i) => [`fogtile.heaven.${i}`, fogTile(`heaven_${i}`)]),
	...[0, 1, 2, 3, 4].map((i) => [`fogtile.hell.${i}`, fogTile(`hell_${i}`)]),
	...[0, 1, 2, 3, 4].map((i) => [`fogtile.puff.${i}`, fogTile(`puff_${i}`)]),
]);

// math rev 7's base-game moments (BaseMoments.svelte, FeatureOverlay.svelte): Jessica's art, keyed by
// art/fx/build_moment_fx.py
const momentFile = (file: string) => ({
	type: 'sprite' as const,
	src: new URL(`../assets/momentfx/${file}.webp`, import.meta.url).href,
});
const momentArt = {
	'moment.soul': momentFile('soul_orb'),
	'moment.trail': momentFile('soul_trail'),
	'moment.rift': momentFile('rift'),
	'moment.ringHeaven': momentFile('ring_heaven'),
	'moment.ringHell': momentFile('ring_hell'),
	'moment.titleBlessing': momentFile('title_blessing'),
	'moment.titleBurning': momentFile('title_burning'),
	// the moment banners' painted titles (MomentBanner.svelte), Dec 16 2026
	'moment.titleSoulFall': momentFile('title_soul_fall'),
	'moment.titleMercy': momentFile('title_mercy'),
	'moment.titleClaim': momentFile('title_claim'),
	'moment.titleRift': momentFile('title_the_rift'),
	'moment.titleMaxOrNothing': momentFile('title_max_or_nothing'),
	'moment.titleHeaven': momentFile('title_heaven'),
	'moment.titleHell': momentFile('title_hell'),
	// the background's weather events (BackgroundDrift.svelte)
	'moment.sunbeam': momentFile('sunbeam'),
	'moment.lava': momentFile('lava_flare'),
};

export default {
	...symbolArt,
	...momentArt,
	...fogTileArt,
	...choiceArt,
	...wispArt,
	...particleArt,
	...soulArt,
	...soulFigures,
	...scaleArt,
	...winArt,
	// the symbols' win animations (SymbolSprite.svelte): Heaven/Hell royals, smiles, book pages
	...symbolFxArt,
	// drop-in art (dropInArt.ts): only the pieces that have a file in src/assets/art
	...dropInArt,
	// the Angel's full-body rig (AngelRig.svelte), built by art/angel/build_angel.py
	...angelArt,
	// the Angel's jointed rig (AngelRig.svelte), built by art/angel/v2/build_angel2.py
	...angel2Art,
	// the Demon's full-body rig (DemonRig.svelte), built by art/demon/build_demon.py
	...demon2Art,
	// Jessica's expression heads for both rigs (art/faces/build_faces.py)
	...rigFaceArt,
	// the Demon with her whip (Jessica's full-body art): she takes her rig's place in River Styx
	'character.demonWhip': {
		type: 'sprite',
		src: new URL('../assets/characters/demon_whip.png', import.meta.url).href,
	},
	loader: {
		type: 'spine',
		src: {
			atlas: new URL(/* @vite-ignore */ '../../assets/spines/loader/loader.atlas', import.meta.url).href,
			skeleton: new URL(/* @vite-ignore */ '../../assets/spines/loader/loader.json', import.meta.url).href,
			scale: 2,
		},
		preload: true,
	},
	pressToContinueText: {
		type: 'sprites',
		src: new URL(/* @vite-ignore */ '../../assets/sprites/pressToContinueText/MM_pressanywhere.json', import.meta.url)
			.href,
		preload: true,
	},
	H1: {
		type: 'spine',
		src: {
			atlas: new URL(/* @vite-ignore */ '../../assets/spines/symbols/symbols.atlas', import.meta.url).href,
			skeleton: new URL(/* @vite-ignore */ '../../assets/spines/symbols/h1.json', import.meta.url).href,
			scale: 2,
		},
	},
	H2: {
		type: 'spine',
		src: {
			atlas: new URL(/* @vite-ignore */ '../../assets/spines/symbols/symbols.atlas', import.meta.url).href,
			skeleton: new URL(/* @vite-ignore */ '../../assets/spines/symbols/h2.json', import.meta.url).href,
			scale: 2,
		},
	},
	H3: {
		type: 'spine',
		src: {
			atlas: new URL(/* @vite-ignore */ '../../assets/spines/symbols/symbols.atlas', import.meta.url).href,
			skeleton: new URL(/* @vite-ignore */ '../../assets/spines/symbols/h3.json', import.meta.url).href,
			scale: 2,
		},
	},
	H4: {
		type: 'spine',
		src: {
			atlas: new URL(/* @vite-ignore */ '../../assets/spines/symbols/symbols.atlas', import.meta.url).href,
			skeleton: new URL(/* @vite-ignore */ '../../assets/spines/symbols/h4.json', import.meta.url).href,
			scale: 2,
		},
	},
	H5: {
		type: 'spine',
		src: {
			atlas: new URL(/* @vite-ignore */ '../../assets/spines/symbols/symbols.atlas', import.meta.url).href,
			skeleton: new URL(/* @vite-ignore */ '../../assets/spines/symbols/h5.json', import.meta.url).href,
			scale: 2,
		},
	},
	L1: {
		type: 'spine',
		src: {
			atlas: new URL(/* @vite-ignore */ '../../assets/spines/symbols/symbols.atlas', import.meta.url).href,
			skeleton: new URL(/* @vite-ignore */ '../../assets/spines/symbols/l1.json', import.meta.url).href,
			scale: 2,
		},
	},
	L2: {
		type: 'spine',
		src: {
			atlas: new URL(/* @vite-ignore */ '../../assets/spines/symbols/symbols.atlas', import.meta.url).href,
			skeleton: new URL(/* @vite-ignore */ '../../assets/spines/symbols/l2.json', import.meta.url).href,
			scale: 2,
		},
	},
	L3: {
		type: 'spine',
		src: {
			atlas: new URL(/* @vite-ignore */ '../../assets/spines/symbols/symbols.atlas', import.meta.url).href,
			skeleton: new URL(/* @vite-ignore */ '../../assets/spines/symbols/l3.json', import.meta.url).href,
			scale: 2,
		},
	},
	L4: {
		type: 'spine',
		src: {
			atlas: new URL(/* @vite-ignore */ '../../assets/spines/symbols/symbols.atlas', import.meta.url).href,
			skeleton: new URL(/* @vite-ignore */ '../../assets/spines/symbols/l4.json', import.meta.url).href,
			scale: 2,
		},
	},
	S: {
		type: 'spine',
		src: {
			atlas: new URL(/* @vite-ignore */ '../../assets/spines/symbols2/symbols2.atlas', import.meta.url).href,
			skeleton: new URL(/* @vite-ignore */ '../../assets/spines/symbols2/S.json', import.meta.url).href,
			scale: 2,
		},
	},
	explosion: {
		type: 'spine',
		src: {
			atlas: new URL(/* @vite-ignore */ '../../assets/spines/symbols3/symbols3.atlas', import.meta.url).href,
			skeleton: new URL(/* @vite-ignore */ '../../assets/spines/symbols3/explosion.json', import.meta.url).href,
			scale: 2,
		},
	},
	W: {
		type: 'spine',
		src: {
			atlas: new URL(/* @vite-ignore */ '../../assets/spines/symbols3/symbols3.atlas', import.meta.url).href,
			skeleton: new URL(/* @vite-ignore */ '../../assets/spines/symbols3/W.json', import.meta.url).href,
			scale: 2,
		},
	},
	anticipation: {
		type: 'spine',
		src: {
			atlas: new URL(/* @vite-ignore */ '../../assets/spines/anticipation/anticipation.atlas', import.meta.url).href,
			skeleton: new URL(/* @vite-ignore */ '../../assets/spines/anticipation/anticipation.json', import.meta.url).href,
			scale: 2,
		},
	},
	bigwin: {
		type: 'spine',
		src: {
			atlas: new URL(/* @vite-ignore */ '../../assets/spines/bigwin/big_wins.atlas', import.meta.url).href,
			skeleton: new URL(/* @vite-ignore */ '../../assets/spines/bigwin/mm_bigwin.json', import.meta.url).href,
			scale: 2,
		},
	},
	globalMultiplier: {
		type: 'spine',
		src: {
			atlas: new URL(/* @vite-ignore */ '../../assets/spines/globalMultiplier/multiframe.atlas', import.meta.url).href,
			skeleton: new URL(/* @vite-ignore */ '../../assets/spines/globalMultiplier/multiframe.json', import.meta.url)
				.href,
			scale: 2,
		},
	},
	fsIntro: {
		type: 'spine',
		src: {
			atlas: new URL(/* @vite-ignore */ '../../assets/spines/fsIntro/fs_screen.atlas', import.meta.url).href,
			skeleton: new URL(/* @vite-ignore */ '../../assets/spines/fsIntro/fs_screen.json', import.meta.url).href,
			scale: 2,
		},
	},
	fsIntroNumber: {
		type: 'spine',
		src: {
			atlas: new URL(/* @vite-ignore */ '../../assets/spines/fsIntro/fs_screen.atlas', import.meta.url).href,
			skeleton: new URL(/* @vite-ignore */ '../../assets/spines/fsIntro/fs_screen_number.json', import.meta.url).href,
			scale: 2,
		},
	},
	fsOutroNumber: {
		type: 'spine',
		src: {
			atlas: new URL(/* @vite-ignore */ '../../assets/spines/fsIntro/fs_screen.atlas', import.meta.url).href,
			skeleton: new URL(/* @vite-ignore */ '../../assets/spines/fsIntro/fs_total_number.json', import.meta.url).href,
			scale: 2,
		},
	},
	freeSpins: {
		type: 'sprites',
		src: new URL(/* @vite-ignore */ '../../assets/sprites/freeSpins/freeSpins.json', import.meta.url).href,
	},
	winSmall: {
		type: 'sprites',
		src: new URL(/* @vite-ignore */ '../../assets/sprites/winSmall/MM_Localisation_winsmall.json', import.meta.url)
			.href,
	},
	symbolsStatic: {
		type: 'sprites',
		src: new URL(/* @vite-ignore */ '../../assets/sprites/symbolsStatic/symbolsStatic.json', import.meta.url).href,
	},
	coins: {
		type: 'spriteSheet',
		src: new URL(/* @vite-ignore */ '../../assets/sprites/coin/SD2_Coin.json', import.meta.url).href,
	},
	sound: {
		type: 'audio',
		src: new URL(/* @vite-ignore */ '../../assets/audio/sounds.json', import.meta.url).href,
		preload: true,
	},
} as const;
