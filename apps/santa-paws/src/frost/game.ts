// Frost symbols inside the Santa Paws game: one shared effects layer per PixiJS application, added on top of the
// stage so shatter debris can fly over the board frame and mask. Which symbols use frost art lives here too.
import type { Application } from 'pixi.js';

import { createFrostFx, type FrostFx, type FrostSymbolId, type Quality } from './index';

/** game symbol name -> frost symbol (the four low symbols) */
export const FROST_SYMBOLS: Record<string, FrostSymbolId> = { L1: 'A', L2: 'K', L3: 'Q', L4: 'J', H1: 'AKITA', H2: 'TEDDY', H3: 'BELL', H4: 'STAR', H5: 'GLOBE', H6: 'BONE', H7: 'GIFT' };

const fxByApp = new WeakMap<Application, FrostFx>();

/** a sensible default: phones and small screens get the mobile profile */
export const defaultQuality = (): Quality => {
	if (typeof window === 'undefined') return 'high';
	const touch = navigator.maxTouchPoints > 0 && Math.min(window.innerWidth, window.innerHeight) < 820;
	return touch ? 'mobile' : 'high';
};

export const getGameFrostFx = (app: Application): FrostFx => {
	let fx = fxByApp.get(app);
	if (!fx) {
		fx = createFrostFx(app.renderer, defaultQuality(), 2026);
		fx.layer.zIndex = 100000;
		app.stage.addChild(fx.layer);
		fxByApp.set(app, fx);
	}
	// keep the effects on top if other things were added to the stage since
	if (fx.layer.parent && fx.layer.parent.children[fx.layer.parent.children.length - 1] !== fx.layer) {
		fx.layer.parent.addChild(fx.layer);
	}
	return fx;
};
