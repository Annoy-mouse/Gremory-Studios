// Bauble sounds (Wilds and Multiplier Wilds share them), mixed to sit UNDER the symbol shatters:
//   priority: bonus trigger > symbol shatter > win feedback > bauble falling > decorative (land / reveal)
//   - low default gain (BAUBLE_MIX), on the game's sound-effect volume and mute
//   - one sound per group: several baubles falling together play the grouped cue once, never stacked copies
//   - voice limiting: a cue can't retrigger within a short window
//   - ducking: right after a shatter (noteShatter) bauble sounds play quieter; shatters are never ducked
// The cues live in the Christmas sound sprite (art/scatter/make_sounds.py: bauble_land, bauble_reveal, bauble_fall,
// bauble_fall_group).
import { scatterAudio } from '../scatter/audio';

export const BAUBLE_MIX = {
	land: 0.35,
	reveal: 0.3,
	fall: 0.55,
	/** a group of this many or more uses the grouped falling cue */
	groupFrom: 3,
	/** gain multiplier for bauble sounds while a shatter is ringing */
	duck: 0.45,
	duckMs: 450,
	/** minimum ms between two plays of the same bauble cue */
	voiceGapMs: 90,
};

let lastShatter = -1e9;
const lastPlay: Record<string, number> = {};
let master = 1;

const play = (name: 'bauble_land' | 'bauble_reveal' | 'bauble_fall' | 'bauble_fall_group', gain: number) => {
	const now = performance.now();
	if (now - (lastPlay[name] ?? -1e9) < BAUBLE_MIX.voiceGapMs) return;
	lastPlay[name] = now;
	const ducked = now - lastShatter < BAUBLE_MIX.duckMs ? BAUBLE_MIX.duck : 1;
	scatterAudio.play(name, gain * ducked * master);
};

export const baubleAudio = {
	land: () => play('bauble_land', BAUBLE_MIX.land),
	reveal: () => play('bauble_reveal', BAUBLE_MIX.reveal),
	/** `count` baubles let go together */
	fall: (count = 1) => play(count >= BAUBLE_MIX.groupFrom ? 'bauble_fall_group' : 'bauble_fall', BAUBLE_MIX.fall),
	/** a symbol shatter just played: bauble sounds duck under it for a moment */
	noteShatter: () => (lastShatter = performance.now()),
	/** bauble sound volume 0..1 on top of the game's volume (Storybook control) */
	setVolume: (v: number) => (master = v),
};
