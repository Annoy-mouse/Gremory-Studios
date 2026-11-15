// Ice sounds for the frost symbols (A, K, Q, J): a dry crackle as the ice starts to split, then a crisp shatter -
// glassy shards and tinkling debris, never an explosion. Synthesised in art/scatter/make_sounds.py (ice_crack,
// ice_shatter_1..3, ice_shatter_group), played from the Christmas sound sprite on the game's volume and mute.
//
// Mixing: symbols that break in the same moment share one sound (3+ use the fuller group shatter); the three
// variations rotate so repeats don't sound identical; shatters rippling reel by reel step down a little in level so
// they never pile up into clipping. A shatter tells the baubles to duck under it.
import { baubleAudio } from '../baubles/audio';
import { scatterAudio } from '../scatter/audio';

export const ICE_MIX = {
	crack: 0.45,
	shatter: 0.85,
	/** shatters requested within this many ms are one sound */
	batchMs: 35,
	/** 3 or more symbols breaking together use the group shatter */
	groupFrom: 3,
	/** each further shatter within `stackMs` of the last plays this much quieter */
	stackStep: 0.75,
	stackMs: 400,
	crackGapMs: 70,
};

let variant = 0;
let batch = 0;
let batchTimer: ReturnType<typeof setTimeout> | undefined;
let lastShatter = -1e9;
let stack = 0;
let lastCrack = -1e9;
let lastBell = -1e9;
let lastRing = -1e9;
let lastBark = -1e9;
let lastJingle = -1e9;
let lastGift = -1e9;

const flush = () => {
	const count = batch;
	batch = 0;
	batchTimer = undefined;
	if (!count) return;
	const now = performance.now();
	stack = now - lastShatter < ICE_MIX.stackMs ? stack + 1 : 0;
	lastShatter = now;
	const gain = ICE_MIX.shatter * ICE_MIX.stackStep ** Math.min(stack, 4);
	const name = count >= ICE_MIX.groupFrom ? 'ice_shatter_group' : (['ice_shatter_1', 'ice_shatter_2', 'ice_shatter_3'] as const)[variant++ % 3];
	scatterAudio.play(name, gain);
	baubleAudio.noteShatter();
};

export const frostAudio = {
	/** the Bone's bell rings when it connects */
	bell() {
		// several Bones connecting together ring once
		const now = performance.now();
		if (now - lastBell < 150) return;
		lastBell = now;
		scatterAudio.play('bone_bell', 0.6);
	},
	/** the Bell symbol rings when it connects */
	bellRing() {
		const now = performance.now();
		if (now - lastRing < 150) return;
		lastRing = now;
		scatterAudio.play('bell_ring', 0.7);
	},
	/** the Akita's win: a happy bark and a jingle */
	akita() {
		const now = performance.now();
		if (now - lastBark < 200) return;
		lastBark = now;
		// a real recorded bark can replace this: drop it in like the sleigh bells (audio.ts)
		scatterAudio.play('bone_bell', 0.55);
	},
	/** the Teddy Bear's win: the jingle bell on his scarf */
	teddy() {
		const now = performance.now();
		if (now - lastJingle < 150) return;
		lastJingle = now;
		scatterAudio.play('bone_bell', 0.5);
	},
	/** the Gift's lid pops off: a bright jingle (several Gifts opening together play once) */
	gift() {
		const now = performance.now();
		if (now - lastGift < 150) return;
		lastGift = now;
		scatterAudio.play('bone_bell', 0.45);
	},
	/** the ice starts to split */
	crack() {
		const now = performance.now();
		if (now - lastCrack < ICE_MIX.crackGapMs) return;
		lastCrack = now;
		scatterAudio.play('ice_crack', ICE_MIX.crack);
	},
	/** one symbol shatters (calls in the same moment are merged into one sound) */
	shatter() {
		batch++;
		batchTimer ??= setTimeout(flush, ICE_MIX.batchMs);
	},
};
