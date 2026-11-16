// GSAP + PixiPlugin registration, done once per page.
//
// Call `registerGsapPixi()` before animating (every animation in this package does it for you). It is safe to call
// any number of times: the plugin is registered on the first call only. It does nothing during server-side rendering
// (SvelteKit), where there is no window or WebGL; the games render on the client only.
import * as PIXI from 'pixi.js';
import { gsap } from 'gsap';
import { PixiPlugin } from 'gsap/PixiPlugin';

let registered = false;

export const registerGsapPixi = (): typeof gsap => {
	if (registered || typeof window === 'undefined') return gsap;
	gsap.registerPlugin(PixiPlugin);
	PixiPlugin.registerPIXI(PIXI);
	registered = true;
	return gsap;
};

export const isGsapPixiRegistered = () => registered;

export { gsap, PixiPlugin };
