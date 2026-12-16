// Symbols coming alive between spins (display idea 6, Jessica 2026-12-15): while the board rests, every
// few seconds one symbol does a small move of its own (BaseMoments.svelte picks the cell, SymbolSprite plays
// it). A plain listener set rather than the game's event emitter, so a symbol drawn outside the game (the
// Storybook symbol pages) needs no game context.
type Listener = (reel: number, row: number) => void;
const listeners = new Set<Listener>();

/** a symbol listens for its own cell; returns the unsubscribe */
export const onFidget = (fn: Listener) => {
	listeners.add(fn);
	return () => listeners.delete(fn);
};

/** the symbol at this cell (math row, column) does its small move */
export const fidget = (reel: number, row: number) => {
	for (const fn of listeners) fn(reel, row);
};
