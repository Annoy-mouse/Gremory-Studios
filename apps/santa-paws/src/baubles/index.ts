// Gremory Christmas bauble multipliers: Blender art layers + a globe-spin shader (PixiJS) + GSAP choreography.
// Uses the frost effects layer (particles, textures) so baubles and frost symbols share one layer on top.
export { Bauble, type BaubleOptions } from './Bauble';
export { loadBaubleAtlas, BAUBLE_COLOURS, BAUBLE_VALUES, type BaubleAtlas, type BaubleColour, type BaubleValue } from './assets';
export { BAUBLE } from './config';

import { gsap } from 'gsap';

import type { Bauble } from './Bauble';

/** release several baubles with a small stagger; resolves when all have fallen off-screen */
export const releaseBaubles = (baubles: Bauble[], stagger = 0.06) =>
	Promise.all(baubles.map((b, i) => new Promise<void>((resolve) => gsap.delayedCall(i * stagger, () => b.release().then(resolve)))));
