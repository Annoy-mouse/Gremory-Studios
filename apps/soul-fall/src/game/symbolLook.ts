// The board symbols' edge (Jessica, 2026-12-14: "they look very small and blurry"). The gold royals,
// the swords and the Scatter sat on a blurred gold-and-orange backdrop with nothing between them, so
// their edges had almost no contrast and read as soft. Every symbol now gets a thin dark outline and a
// soft shadow, drawn by two filters over the symbol layer (one pass for the whole board, not one per
// symbol). Only the symbols: the fog, the zones and the souls are not outlined.
// Both filters render at the screen's own resolution ('inherit'); Pixi's default for filters is 1,
// which would make the whole board soft on a sharper screen.
import { DropShadowFilter, OutlineFilter } from 'pixi-filters';

/** the outline's thickness in screen pixels, at 1x; scaled to the screen's pixel density */
const OUTLINE_PX = 1.5;

const density = () => Math.max(1, Math.min(3, globalThis.devicePixelRatio || 1));

let filters: [OutlineFilter, DropShadowFilter] | undefined;

/** the two filters for a container of board symbols (one shared pair) */
export const symbolFilters = () => {
	if (!filters) {
		const outline = new OutlineFilter({
			thickness: OUTLINE_PX * density(),
			color: 0x120a06, // near-black, warm
			alpha: 0.9,
			quality: 0.25,
		});
		const shadow = new DropShadowFilter({
			offset: { x: 0, y: 2 },
			blur: 2,
			color: 0x000000,
			alpha: 0.6,
			quality: 3,
		});
		for (const f of [outline, shadow]) f.resolution = 'inherit';
		filters = [outline, shadow];
	}
	return filters;
};
