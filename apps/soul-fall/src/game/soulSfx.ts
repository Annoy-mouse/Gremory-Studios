// Soul Fall's own sound effects, one small file each. Jessica's real sounds live in assets/sounds
// (trimmed, faded and levelled); the older placeholders in assets/sfx stay silent (READY below).
// Only the sounds in READY play: a name whose sound isn't made yet is a quiet no-op, so every call
// site can stay wired.
// They sit beside the sample game's audio sprite (sound.ts) and obey the same mute and volume
// controls: Howler's global mute covers them, and each play reads the sound-effect volume.
import { Howl } from 'howler';
import { stateSoundDerived } from 'state-shared';

const FILES = {
	soul_land_small: new URL('../assets/sfx/soul_land_small.mp3', import.meta.url).href, // Blue Soul under 1x
	soul_land: new URL('../assets/sfx/soul_land.mp3', import.meta.url).href, // Blue Soul, and other souls
	soul_land_big: new URL('../assets/sfx/soul_land_big.mp3', import.meta.url).href, // Blue Soul 20x and up
	scatter_ping: new URL('../assets/sfx/scatter_ping.mp3', import.meta.url).href, // a Scatter lands
	hourglass: new URL('../assets/sfx/hourglass.mp3', import.meta.url).href, // Hourglass Soul / Mercy: sand pours
	gates_open: new URL('../assets/sfx/gates_open.mp3', import.meta.url).href, // Golden Soul, Heaven / Hell / the grid opening
	souls_fade: new URL('../assets/sfx/souls_fade.mp3', import.meta.url).href, // Black Soul banks the Blue Souls
	feature_bed: new URL('../assets/sfx/feature_bed.mp3', import.meta.url).href, // quiet bed under a feature
	// the showpieces (placeholder copies of the sounds above until the real ones exist: replace the files)
	late_drop_hold: new URL('../assets/sfx/late_drop_hold.mp3', import.meta.url).href, // a late Scatter: the board holds its breath
	late_drop_slam: new URL('../assets/sfx/late_drop_slam.mp3', import.meta.url).href, // ...and the feature slams in
	ladder_climb: new URL('../assets/sfx/ladder_climb.mp3', import.meta.url).href, // the feature climbs a rung
	// Jessica's sounds (assets/sounds)
	btn_spin: new URL('../assets/sounds/btn_spin.mp3', import.meta.url).href, // the spin button (other buttons: softer)
	symbol_land: new URL('../assets/sounds/symbol_land.mp3', import.meta.url).href, // symbols land
	symbol_burst: new URL('../assets/sounds/symbol_burst.mp3', import.meta.url).href, // a winning symbol bursts
	win_small: new URL('../assets/sounds/win_small.mp3', import.meta.url).href, // a small or medium win
	card_flip: new URL('../assets/sounds/card_flip.mp3', import.meta.url).href, // Soul's Choice: the card appears
	fog_clear: new URL('../assets/sounds/fog_clear.mp3', import.meta.url).href, // fog blown off opening cells
	scale_creak: new URL('../assets/sounds/scale_creak.mp3', import.meta.url).href, // the scales hesitate
	mercy: new URL('../assets/sounds/mercy.mp3', import.meta.url).href, // the verdict: Heaven
	damnation: new URL('../assets/sounds/damnation.mp3', import.meta.url).href, // the verdict: Hell
	bigwin: new URL('../assets/sounds/bigwin.mp3', import.meta.url).href, // BIG / SUPER WIN
	megawin: new URL('../assets/sounds/megawin.mp3', import.meta.url).href, // MEGA WIN
	epicwin: new URL('../assets/sounds/epicwin.mp3', import.meta.url).href, // EPIC WIN and above
	soul_land_v2: new URL('../assets/sounds/soul_land.mp3', import.meta.url).href,
	scatter_ping_v2: new URL('../assets/sounds/scatter_ping.mp3', import.meta.url).href,
} as const;

type FileName = keyof typeof FILES;
// what the game asks for -> the file that plays (the souls' three landings share Jessica's one)
const PLAYS = {
	soul_land_small: 'soul_land_v2',
	soul_land: 'soul_land_v2',
	soul_land_big: 'soul_land_v2',
	scatter_ping: 'scatter_ping_v2',
} as Partial<Record<FileName, FileName>>;
export type SoulSfxName = Exclude<FileName, 'soul_land_v2' | 'scatter_ping_v2'>;

// the sounds that are made (Jessica's files); the rest are silent until theirs exist
const READY = new Set<FileName>([
	'btn_spin',
	'symbol_land',
	'symbol_burst',
	'win_small',
	'card_flip',
	'fog_clear',
	'scale_creak',
	'mercy',
	'damnation',
	'bigwin',
	'megawin',
	'epicwin',
	'soul_land_v2',
	'scatter_ping_v2',
]);
// a sound asked for many times at once (a whole board landing) plays once
const MIN_GAP_MS: Partial<Record<FileName, number>> = {
	symbol_land: 70,
	symbol_burst: 90,
	fog_clear: 350,
	soul_land_v2: 60,
	scatter_ping_v2: 60,
};
const lastPlayed: Partial<Record<FileName, number>> = {};

// The sample game's audio-sprite effects (Sound.svelte) stay off: Soul Fall's sounds are Jessica's.
export const SFX_ENABLED = false;

const howls: Partial<Record<FileName, Howl>> = {};
const get = (name: FileName) =>
	(howls[name] ??= new Howl({ src: [FILES[name]], loop: name === 'feature_bed', preload: true }));

/** load them up front so the first soul isn't silent (called when the game mounts) */
export const preloadSoulSfx = () => {
	READY.forEach(get);
};

/** rate: playback speed, which also shifts the pitch (1.2 is higher and quicker, 0.8 deeper) */
export const soulSfx = (name: SoulSfxName, volume = 1, rate = 1) => {
	const file = PLAYS[name] ?? name;
	if (!READY.has(file)) return;
	const now = performance.now();
	if (now - (lastPlayed[file] ?? -1e9) < (MIN_GAP_MS[file] ?? 0)) return;
	lastPlayed[file] = now;
	try {
		const howl = get(file);
		const id = howl.play();
		howl.volume(volume * stateSoundDerived.volumeSoundEffect(), id);
		if (rate !== 1) howl.rate(rate, id);
	} catch {
		// sound is never worth breaking a round over
	}
};

const BED_VOLUME = 0.5;
let bedOn = false;
export const featureBed = (on: boolean) => {
	if (!READY.has('feature_bed')) return;
	try {
		const howl = get('feature_bed');
		if (on === bedOn) return;
		bedOn = on;
		const to = BED_VOLUME * stateSoundDerived.volumeSoundEffect();
		if (on) {
			howl.volume(0);
			howl.play();
			howl.fade(0, to, 1500);
		} else {
			howl.fade(howl.volume(), 0, 900);
			setTimeout(() => !bedOn && howl.stop(), 950);
		}
	} catch {
		// see above
	}
};
