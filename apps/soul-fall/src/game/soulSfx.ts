// Soul Fall's own sound effects (Jessica's placeholders), one small file each in assets/sfx.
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
} as const;

export type SoulSfxName = keyof typeof FILES;

// All sound effects are off for now: the only sound in the game is Jessica's music loop (soulMusic.ts).
// Every call site stays wired, so turning this back on (with the new sounds dropped into assets/sfx)
// brings them all back. Sound.svelte reads it too, for the sample's audio-sprite effects.
export const SFX_ENABLED = false;

const howls: Partial<Record<SoulSfxName, Howl>> = {};
const get = (name: SoulSfxName) =>
	(howls[name] ??= new Howl({ src: [FILES[name]], loop: name === 'feature_bed', preload: true }));

/** load them up front so the first soul isn't silent (called when the game mounts) */
export const preloadSoulSfx = () => {
	if (SFX_ENABLED) (Object.keys(FILES) as SoulSfxName[]).forEach(get);
};

export const soulSfx = (name: SoulSfxName, volume = 1) => {
	if (!SFX_ENABLED) return;
	try {
		const howl = get(name);
		const id = howl.play();
		howl.volume(volume * stateSoundDerived.volumeSoundEffect(), id);
	} catch {
		// sound is never worth breaking a round over
	}
};

const BED_VOLUME = 0.5;
let bedOn = false;
export const featureBed = (on: boolean) => {
	if (!SFX_ENABLED) return;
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
