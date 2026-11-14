// Christmas Scatter sounds (art/scatter/make_sounds.py): one small Howler sprite, separate from the game's main
// sprite. Follows the game's sound-effect volume and Howler's global mute (browser autoplay rules, the game's own
// sound toggle). The anticipation bed is managed so only one ever plays and it always fades out.
import { Howl } from 'howler';
import { stateSoundDerived } from 'state-shared';

import oggUrl from './assets/audio/scatter_sounds.ogg?url';
import mp3Url from './assets/audio/scatter_sounds.mp3?url';
// the studio's own sleigh-bell recording, looped under the anticipation (its steady middle part, 0.35 - 4.5 s)
import sleighUrl from './assets/audio/anticipation_sleigh.mp3?url';
const SPRITE_JSON = import.meta.glob('./assets/audio/scatter_sounds.json', { eager: true, import: 'default' }) as Record<string, unknown>;
const spriteJson = SPRITE_JSON['./assets/audio/scatter_sounds.json'];

export type ScatterSound =
	| 'scatter_land_1'
	| 'scatter_land_2'
	| 'scatter_land_3'
	| 'scatter_anticipation_start'
	| 'scatter_anticipation_loop'
	| 'scatter_bonus_trigger'
	| 'scatter_tree_magic'
	| 'scatter_anticipation_resolve'
	| 'scatter_sleigh_swell'
	| 'scatter_sleigh_loop'
	| 'bauble_land'
	| 'bauble_reveal'
	| 'bauble_fall'
	| 'bauble_fall_group'
	| 'ice_crack'
	| 'ice_shatter_1'
	| 'ice_shatter_2'
	| 'ice_shatter_3'
	| 'ice_shatter_group'
	| 'bone_bell'
	| 'bell_ring'
	| 'akita_bark';

type Sprite = Record<ScatterSound, [number, number] | [number, number, boolean]>;

let howl: Howl | undefined;
let sleighHowl: Howl | undefined;
let enabled = true;
let loopId: number | undefined;
let sleighId: number | undefined;
let volumeOverride: number | undefined;

const get = () => {
	howl ??= new Howl({ src: [oggUrl, mp3Url], sprite: (spriteJson as { sprite: Sprite }).sprite, volume: 1, preload: true });
	return howl;
};

const getSleigh = () => {
	sleighHowl ??= new Howl({ src: [sleighUrl], sprite: { loop: [350, 4150, true] }, volume: 1, preload: true });
	return sleighHowl;
};

const volume = () => (volumeOverride ?? stateSoundDerived.volumeSoundEffect()) * 0.9;

export const scatterAudio = {
	/** load early (after the first user gesture is fine; Howler unlocks audio on it) */
	preload: () => {
		get();
		getSleigh();
	},
	/** turn the Scatter sounds on or off (Storybook's audio toggle; the game uses its own mute) */
	setEnabled(on: boolean) {
		enabled = on;
		if (!on) scatterAudio.stopAll();
	},
	/** fixed volume 0..1 (Storybook); undefined = follow the game's sound-effect volume */
	setVolume(v: number | undefined) {
		volumeOverride = v;
	},
	play(name: ScatterSound, gain = 1) {
		if (!enabled) return;
		const h = get();
		const id = h.play(name);
		h.volume(volume() * gain, id);
		return id;
	},
	/** the order of this Scatter in the spin decides the landing chime: 1st, 2nd, 3rd and later */
	land(order: number) {
		return scatterAudio.play(order >= 3 ? 'scatter_land_3' : order === 2 ? 'scatter_land_2' : 'scatter_land_1');
	},
	/** rising intro, then the adaptive bed loops until stopAnticipation */
	startAnticipation() {
		if (!enabled || loopId !== undefined) return;
		const h = get();
		scatterAudio.play('scatter_anticipation_start', 0.9);
		const id = h.play('scatter_anticipation_loop');
		loopId = id;
		h.loop(true, id);
		h.volume(0, id);
		h.fade(0, volume() * 0.75, 900, id);
		// the sleigh bells ring while the reels snow
		const sh = getSleigh();
		const sl = sh.play('loop');
		sleighId = sl;
		sh.loop(true, sl);
		sh.volume(0, sl);
		sh.fade(0, volume() * 0.85, 400, sl);
	},
	/** a reel starts snowing: sleigh bells shaken in over a gust of wind */
	sleighSwell() {
		return scatterAudio.play('scatter_sleigh_swell', 0.8);
	},
	/** fade the bed out; `resolved` plays the soft settle (no bonus), otherwise the bonus cue follows */
	stopAnticipation(resolved: boolean) {
		const h = howl;
		if (h && loopId !== undefined) {
			const id = loopId;
			const v = h.volume(id) as number;
			h.fade(v, 0, 350, id);
			setTimeout(() => h.stop(id), 380);
		}
		if (sleighHowl && sleighId !== undefined) {
			const sh = sleighHowl;
			const id = sleighId;
			sh.fade(sh.volume(id) as number, 0, 450, id);
			setTimeout(() => sh.stop(id), 480);
		}
		loopId = undefined;
		sleighId = undefined;
		if (resolved) scatterAudio.play('scatter_anticipation_resolve', 0.9);
	},
	bonus() {
		scatterAudio.stopAnticipation(false);
		scatterAudio.play('scatter_bonus_trigger');
	},
	magic() {
		scatterAudio.play('scatter_tree_magic', 0.8);
	},
	get anticipating() {
		return loopId !== undefined;
	},
	stopAll() {
		howl?.stop();
		sleighHowl?.stop();
		loopId = undefined;
		sleighId = undefined;
	},
};
