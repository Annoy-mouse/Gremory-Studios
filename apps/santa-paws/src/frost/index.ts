// Gremory frost symbols: layered Blender art + PixiJS + GSAP. See README.md in this folder.
import { gsap } from 'gsap';
import { Physics2DPlugin } from 'gsap/Physics2DPlugin';
import { Container, type Renderer } from 'pixi.js';

import { QUALITY, type Quality } from './config';
import type { FrostFx } from './FrostSymbol';
import { getFxTextures } from './fxTextures';
import { ParticleField } from './particles';
import { mulberry32 } from './rng';

gsap.registerPlugin(Physics2DPlugin);

export { FrostSymbol, type FrostFx, type FrostSymbolOptions } from './FrostSymbol';
export { loadFrostAtlas, peekFrostAtlas, FROST_LAYERS, FROST_SYMBOL_IDS, type FrostAtlas, type FrostLayer, type FrostSymbolId } from './assets';
export { playGroupWins, type WinGroup } from './group';
export { QUALITY, WIN, LOOK, type Quality, type QualityProfile } from './config';

/** Create the shared effects layer for a board. Add `fx.layer` above the board (outside any board mask). */
export const createFrostFx = (renderer: Renderer, quality: Quality, seed = 1): FrostFx => {
	const layer = new Container();
	layer.label = 'frost-fx';
	const particles = new ParticleField(mulberry32(seed));
	particles.density = QUALITY[quality].particles;
	layer.addChild(particles.container);
	return { renderer, layer, particles, tex: getFxTextures(), quality };
};

export const destroyFrostFx = (fx: FrostFx) => {
	fx.particles.destroy();
	fx.layer.destroy({ children: true });
};
