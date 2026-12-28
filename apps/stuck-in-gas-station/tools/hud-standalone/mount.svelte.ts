// A standalone build of the Gremory HUD for games that are not on the Svelte engine (Zombee). It keeps the old
// bundle's API: mountZombeeHud(root, { theme, info, values, actions }) -> { set(values), setReplay(r), setResume(r),
// setMessage(m), destroy() }. `values` is a plain object; set() replaces it and the HUD redraws.
import { mount, unmount } from 'svelte';
import GremoryHud from '../src/hud/GremoryHud.svelte';
import type { HudAdapter, HudReplay, HudResume, HudMessage } from '../src/hud/types';

export function mountZombeeHud(root: HTMLElement, opts: any) {
	const s = $state({ v: opts.values, replay: null as HudReplay | null, resume: null as HudResume | null, message: null as HudMessage | null });
	const a = opts.actions;
	const v = () => s.v;
	let featureHook = () => {};
	const adapter: HudAdapter = {
		balance: () => v().balance,
		win: () => v().win,
		bet: () => v().bet,
		betOptions: () => v().betOptions,
		// reads the values so every amount redraws when the game changes currency (it is set after the first draw)
		format: (n, d) => (v(), a.format(n, d)),
		spinState: () => v().spinState,
		isIdle: () => v().idle,
		insufficientBalance: () => v().insufficient,
		autoplayRemaining: () => v().autoRemaining,
		autoplayTotal: () => v().autoTotal,
		turbo: () => v().turbo,
		turboLevel: () => v().turboLevel,
		sound: () => v().sound,
		music: () => v().music,
		bonuses: () => v().bonuses,
		spinCostMultiplier: () => v().spinCost,
		history: () => v().history,
		replayRound: (id) => a.replayRound?.(id),
		capabilities: () => ({ autoplay: true, turbo: true, buyBonus: true, spacebar: true, sound: true, music: true, history: true, stopOnFeature: true, ...(v().capabilities || {}) }),
		social: () => !!v().social,
		spin: () => a.spin(),
		setBet: (n) => a.setBet(n),
		startAutoplay: (o) => a.startAutoplay(o),
		stopAutoplay: () => a.stopAutoplay(),
		setTurbo: (on) => a.setTurbo(on),
		setTurboLevel: (lv) => a.setTurboLevel?.(lv),
		setSound: (on) => a.setSound(on),
		setMusic: (on) => a.setMusic(on),
		buyBonus: (id) => a.buyBonus(id),
		deactivateBonus: (id) => a.deactivateBonus?.(id),
		notifyFeature: () => featureHook(),
		soundPress: () => a.soundPress?.(),
	};
	const app = mount(GremoryHud, {
		target: root,
		props: {
			adapter,
			info: opts.info,
			theme: opts.theme,
			keyboardSpin: opts.keyboardSpin ?? true,
			get replay() { return s.replay; },
			get resume() { return s.resume; },
			get message() { return s.message; },
		},
	});
	return {
		set: (values: any) => { s.v = values; },
		setReplay: (r: HudReplay | null) => { s.replay = r; },
		setResume: (r: HudResume | null) => { s.resume = r; },
		setMessage: (m: HudMessage | null) => { s.message = m; },
		onFeature: (f: () => void) => { featureHook = f; },
		destroy: () => unmount(app),
	};
}
