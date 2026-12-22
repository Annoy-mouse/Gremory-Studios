// "Tap to finish": a tap on the game while a round is playing ends it quickly. Waits end at once,
// animations run at their short (turbo) lengths, and the events still to come are jumped over, down to
// the round's result (utils.ts playBet). The result itself is unchanged: it was decided before the
// round started, and the round is still closed through the RGS as usual.
let skipping = false;
let playing = false;
const pending = new Set<() => void>();

export const isSkipping = () => skipping;
export const isRoundPlaying = () => playing;

/** a round starts or ends */
export const setRoundPlaying = (value: boolean) => {
	playing = value;
	skipping = false;
	pending.clear();
};

/** the player tapped: finish the round quickly (does nothing between rounds) */
export const requestSkip = () => {
	if (!playing || skipping) return false;
	skipping = true;
	for (const resolve of [...pending]) resolve();
	pending.clear();
	return true;
};

// Misclick insurance (Jessica, 2026-12-14): a tap on the game finishes the round only as the second of two
// quick taps; one stray tap does nothing. The same tap can reach two listeners (the game's and a feature
// overlay's): within TAP_SAME_MS it gets the first listener's answer, so it never counts as two.
// Taps are timed by when the finger touched (the browser's event time), not by when the game gets to
// them: in a busy cascade the game can handle two quick taps half a second apart, and they used to miss
// the window (Dec 22 2026: the double tap "doesn't work").
const DOUBLE_TAP_MS = 550;
const TAP_SAME_MS = 40;
let tapAt = -Infinity;
let tapDouble = false;
/** the time a tap happened: Pixi's pointer event carries the browser's own event and its time */
type Tap = { nativeEvent?: { timeStamp?: number } } | undefined;
const tapTime = (e: Tap) => {
	const t = e?.nativeEvent?.timeStamp;
	// the event's time and performance.now() share a clock; anything else (no event, a 0) falls back
	return t && t > 0 && t <= performance.now() + 1 ? t : performance.now();
};
/** call on every tap on the game, with its pointer event: true when this tap is the second of a quick pair */
export const isDoubleTap = (e?: Tap) => {
	const now = tapTime(e);
	if (Math.abs(now - tapAt) < TAP_SAME_MS) return tapDouble;
	tapDouble = !tapDouble && now - tapAt < DOUBLE_TAP_MS;
	tapAt = now;
	return tapDouble;
};

/** wait ms, or until the player taps to finish; no wait at all once they have */
export const skippableWait = (ms: number) =>
	new Promise<void>((resolve) => {
		if (skipping) return resolve();
		const done = () => {
			clearTimeout(timer);
			pending.delete(done);
			resolve();
		};
		const timer = setTimeout(done, ms);
		pending.add(done);
	});
