// Soul Fall's type (art direction: carved, divine, gold): Cinzel Decorative for titles, Cinzel for
// everything else, numbers included. Both are free under the SIL Open Font License 1.1 (licences in
// src/assets/fonts/). They ship inside the game and are loaded from their bytes with the FontFace API:
// the production build inlines assets as data: URLs, which Stake's CSP blocks for fonts (font-src),
// but a FontFace made from bytes is not a load (see assetBytes.ts).
import cinzelUrl from '../assets/fonts/Cinzel.woff2?url';
import cinzelDecorativeUrl from '../assets/fonts/CinzelDecorative-Bold.woff2?url';
import { assetBytes } from './assetBytes';

/** titles: the logo, feature names, big-win titles */
export const TITLE_FONT = '"Cinzel Decorative", Georgia, serif';
/** everything else: labels, numbers, win amounts */
export const TEXT_FONT = 'Cinzel, Georgia, serif';

/** the gold win-amount look (it replaces the sample's "gold" bitmap font); spread it into a text style */
export const GOLD_TEXT = {
	fontFamily: TEXT_FONT,
	fontWeight: '900',
	fill: 0xf5dea0,
	stroke: { color: 0x3a2206, width: 4 },
} as const;

let ready: Promise<void> | undefined;
/** Load the fonts once. Text drawn before they are in uses Georgia, so the game waits for this. */
export const loadFonts = () =>
	(ready ??= (async () => {
		try {
			const faces = [
				new FontFace('Cinzel', await assetBytes(cinzelUrl), { weight: '400 900' }),
				new FontFace('Cinzel Decorative', await assetBytes(cinzelDecorativeUrl), { weight: '700' }),
			];
			for (const face of faces) document.fonts.add(await face.load());
		} catch (error) {
			console.warn('Soul Fall fonts did not load; using Georgia', error);
		}
	})());
