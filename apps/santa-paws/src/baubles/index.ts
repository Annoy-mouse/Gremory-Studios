// Gremory Christmas baubles - Multiplier Wilds and Wilds share one renderer: Blender art layers + a globe-spin shader
// (PixiJS) + GSAP choreography. Uses the frost effects layer (particles, textures) so baubles and frost symbols share
// one layer on top. Grouped actions play from one master timeline (director.ts) so baubles stay in exact sync.
export { Bauble, type BaubleOptions } from './Bauble';
export {
	loadBaubleAtlas,
	BAUBLE_COLOURS,
	BAUBLE_VALUES,
	BAUBLE_FACES,
	type BaubleAtlas,
	type BaubleColour,
	type BaubleValue,
	type BaubleFace,
} from './assets';
export { BAUBLE } from './config';
export { baubleDirector, activeGroups } from './director';
export { baubleAudio, BAUBLE_MIX } from './audio';

import { baubleDirector } from './director';
import type { Bauble } from './Bauble';

/** release several baubles together (one master timeline, same frame, same gravity); resolves when all are gone */
export const releaseBaubles = (baubles: Bauble[]) => baubleDirector.group('fall', baubles);
