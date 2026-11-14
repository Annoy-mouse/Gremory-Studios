// Baubles inside the Santa Paws game.
//
// The multiplier VALUE always comes from the game result (rawSymbol.multiplier). The COLOUR is decoration only:
// picked at random when a bauble first appears, and remembered by screen position so the copy the game shows
// over the board (the multiplier board) wears the same colour as the bauble it copies.
import { BAUBLE_COLOURS, BAUBLE_VALUES, type BaubleColour, type BaubleValue } from './assets';

// Colours are remembered per board cell for the current spin. A bauble keeps the colour it was given and keeps
// writing it to whichever cell it is in, so any copy the game makes in that cell later (after the reels settle,
// on the tumble board, after sliding down) wears the same colour. A new spin starts a fresh memory.
let round = 0;
const colourAt = new Map<string, BaubleColour>();
const key = (reel: number, row: number) => `${round}|${reel}|${row}`;

/** call at the start of every spin (the game's reveal) */
export const newBaubleRound = () => {
	round++;
	colourAt.clear();
};

/** the colour for a bauble in this cell this spin (a random one if the cell has none yet) */
export const baubleColourAt = (reel: number, row: number): BaubleColour => {
	let c = colourAt.get(key(reel, row));
	if (!c) {
		c = BAUBLE_COLOURS[Math.floor(Math.random() * BAUBLE_COLOURS.length)];
		colourAt.set(key(reel, row), c);
	}
	return c;
};

/** a bauble writes its colour to the cell it is in */
export const rememberBaubleColour = (reel: number, row: number, colour: BaubleColour) => colourAt.set(key(reel, row), colour);

/** the game's multiplier value as a bauble value (every published value is supported) */
export const toBaubleValue = (multiplier: number | undefined): BaubleValue => {
	const v = (BAUBLE_VALUES as readonly number[]).includes(multiplier ?? -1) ? multiplier : undefined;
	if (v === undefined) console.warn(`[bauble] unexpected multiplier ${multiplier}; showing the nearest value`);
	return (v ?? BAUBLE_VALUES.reduce((a, b) => (Math.abs(b - (multiplier ?? 2)) < Math.abs(a - (multiplier ?? 2)) ? b : a))) as BaubleValue;
};

/** baubles are drawn a little larger than a cell so the value reads well on phones (the string hangs above) */
export const BAUBLE_SCALE = 1.25;
