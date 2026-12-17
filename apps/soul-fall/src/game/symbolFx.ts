// Art for the symbols' win animations (SymbolSprite.svelte). Not `soul art` output: these are extra
// pictures a symbol changes into when it wins, so they live here and in src/assets/symbolfx/.
//
//   royal_<J|Q|K|A>_heaven / _hell   a winning royal turns into its Heaven or Hell letter, by the zone
//                                    it won in (Earth: Heaven on the even columns, Hell on the odd)
//   rig/<angel|demon>_*              the Angel (H1) and the Demon (H2) in parts, each on the symbol's 512
//                                    canvas: wings (they flap), the bust, and the bust with the win face
//                                    (built from their rigs by art/symbols/build_bust_symbols.py)
//   whip_<NN>.webp                   the whip cracks, frame by frame (Jessica's spiked chain whip,
//                                    built by art/symbols/build_whip_sword.py; 820 x 820, the symbol's
//                                    512 canvas centred in it)
//   scatter_ring / scatter_soul      the Scatter in two layers: the ring, and the soul that pulses in it
//   book_<L1|L2>_<NN>.webp           a winning book opens, frame by frame (Jessica's Gemini frames,
//                                    built by art/symbols/build_book_open.py; 768 x 768, the closed
//                                    book's 512 canvas centred in it, same scale)
import { BOOK_FRAMES } from './bookFrames';
import { WHIP_FRAMES } from './whipFrames';
import { SYMBOL_SIZE } from './constants';
import { zoneOf, type Zone } from './soulBoard';

const url = (file: string) => new URL(`../assets/symbolfx/${file}.png`, import.meta.url).href;
// the rig pieces live in a subfolder: Vite only finds files for a `${file}` that has no slash in it, so
// the subfolder needs its own pattern (with `rig/` inside `file`, every rig piece came out undefined)
const webpUrl = (file: string) => new URL(`../assets/symbolfx/${file}.webp`, import.meta.url).href;
/** the key of a book's opening frame n (1 to BOOK_FRAMES[symbol]) */
export const bookFrameKey = (symbol: keyof typeof BOOK_FRAMES, n: number) =>
	`fx.book.${symbol}.${String(n).padStart(2, '0')}`;
const bookArt = Object.fromEntries(
	(Object.keys(BOOK_FRAMES) as (keyof typeof BOOK_FRAMES)[]).flatMap((sym) =>
		Array.from({ length: BOOK_FRAMES[sym] }, (_, i) => {
			const k = bookFrameKey(sym, i + 1);
			return [k, { type: 'sprite' as const, src: webpUrl(`book_${sym}_${k.slice(-2)}`) }];
		}),
	),
);
/** the key of the whip's crack frame n (1 to WHIP_FRAMES; 1 is the symbol's rest pose) */
export const whipFrameKey = (n: number) => `fx.whip.${String(n).padStart(2, '0')}`;
const whipArt = Object.fromEntries(
	Array.from({ length: WHIP_FRAMES }, (_, i) => [
		whipFrameKey(i + 1),
		{ type: 'sprite' as const, src: webpUrl(`whip_${String(i + 1).padStart(2, '0')}`) },
	]),
);
const rigUrl = (file: string) => new URL(`../assets/symbolfx/rig/${file}.png`, import.meta.url).href;

export const symbolFxArt = {
	'fx.royal.J.heaven': { type: 'sprite', src: url('royal_J_heaven') },
	'fx.royal.Q.heaven': { type: 'sprite', src: url('royal_Q_heaven') },
	'fx.royal.K.heaven': { type: 'sprite', src: url('royal_K_heaven') },
	'fx.royal.A.heaven': { type: 'sprite', src: url('royal_A_heaven') },
	'fx.royal.J.hell': { type: 'sprite', src: url('royal_J_hell') },
	'fx.royal.Q.hell': { type: 'sprite', src: url('royal_Q_hell') },
	'fx.royal.K.hell': { type: 'sprite', src: url('royal_K_hell') },
	'fx.royal.A.hell': { type: 'sprite', src: url('royal_A_hell') },
	'rig.H1.bust': { type: 'sprite', src: rigUrl('angel_bust') },
	'rig.H1.grin': { type: 'sprite', src: rigUrl('angel_bust_grin') },
	'rig.H1.wingL': { type: 'sprite', src: rigUrl('angel_wingL') },
	'rig.H1.wingR': { type: 'sprite', src: rigUrl('angel_wingR') },
	'rig.H2.bust': { type: 'sprite', src: rigUrl('demon_bust') },
	'rig.H2.grin': { type: 'sprite', src: rigUrl('demon_bust_grin') },
	'rig.H2.wingL': { type: 'sprite', src: rigUrl('demon_wingL') },
	'rig.H2.wingR': { type: 'sprite', src: rigUrl('demon_wingR') },
	...whipArt,
	'fx.scatter.ring': { type: 'sprite', src: url('scatter_ring') },
	'fx.scatter.soul': { type: 'sprite', src: url('scatter_soul') },
	...bookArt,
} as const;

export type SymbolFxKind = 'royal' | 'book' | 'slash' | 'lash' | 'smile' | 'scatter' | 'wild' | 'plain';

/** where each wing joins the shoulder, in the 512 canvas (from art/symbols/build_bust_symbols.py) */
export { WING_ROOTS } from './bustRig';

/** which win animation a painted symbol plays */
/** W2, W3, W5, W10, W500: every Wild, whatever its multiplier */
export const isWildSymbol = (symbol: string) => /^W\d+$/.test(symbol);

export const fxKindOf = (symbol: string): SymbolFxKind => {
	if (symbol === 'J' || symbol === 'Q' || symbol === 'K' || symbol === 'A') return 'royal';
	if (symbol === 'L1' || symbol === 'L2') return 'book';
	if (symbol === 'M2') return 'slash'; // the sword (was the spear)
	if (symbol === 'M1') return 'lash'; // the whip (was the trident)
	if (symbol === 'H1' || symbol === 'H2') return 'smile';
	if (symbol === 'S') return 'scatter';
	if (isWildSymbol(symbol)) return 'wild';
	return 'plain';
};

/**
 * How big each symbol is drawn in its cell (1 = the full cell). Bigger symbols read sharper on screen
 * (Jessica, 2026-12-14: "they look very small and blurry"), so every painting is drawn to fill about
 * 86% of its cell, measured from the art's visible part (alpha > 40) and the cell size painted() gives
 * it (0.94, the wilds 0.98): royals 80% of the canvas, books 90%, whip 71%, sword 81%, wild 77%. The
 * Angel and the Demon are busts with empty space above them, and the Scatter fills its canvas: those
 * three already filled their cells and are unchanged.
 */
export const symbolScale = (symbol: string): number => {
	if (symbol === 'J' || symbol === 'Q' || symbol === 'K' || symbol === 'A') return 1.14; // was 0.76
	if (symbol === 'H1' || symbol === 'H2') return 1; // square crops of the full figures that fill their canvas, edges faded (build_bust_symbols.py)
	if (symbol === 'L1' || symbol === 'L2') return 1.02; // was 0.76
	if (symbol === 'M1' || symbol === 'M2') return 1.14; // the new whip and sword fill 80% (build_whip_sword.py)
	if (isWildSymbol(symbol)) return 1.14; // was 1
	if (symbol === 'S') return 0.84;
	return 1;
};

/**
 * How far to shift a symbol up (negative) or down, in cells, so its painting sits in the middle of the
 * cell. Every painting is centred on its canvas now (the Angel's and the Demon's busts were painted low
 * until build_bust_symbols.py rebuilt them centred), so none is shifted; kept for art that needs it.
 */
export const symbolShiftY: (symbol: string) => number = () => 0;

/** the zone a symbol sits in, from its position on the board (board units, before any turn) */
export const zoneAt = (y: number | undefined): Zone | undefined =>
	y === undefined ? undefined : zoneOf(Math.max(0, Math.floor(y / SYMBOL_SIZE)));

/** the side a royal turns to when it wins */
export const royalSide = (zone: Zone | undefined, reel: number | undefined): 'heaven' | 'hell' => {
	if (zone === 'heaven' || zone === 'hell') return zone;
	return (reel ?? 0) % 2 === 0 ? 'heaven' : 'hell';
};

/** the tint of each symbol's light when it wins */
export const fxLight: Record<string, number> = {
	L1: 0xffe9a8, // the heaven book: gold sparkles
	L2: 0xff5a1a, // the hell book: embers
	M1: 0xff5a1f, // the whip: a hellfire crack
	M2: 0xfff0c0, // the sword: a white-gold edge
	W2: 0xffd66e, // the wild: gold
	W3: 0xffd66e,
	W5: 0xffd66e,
	W10: 0xffd66e,
	W500: 0xffd66e,
};
