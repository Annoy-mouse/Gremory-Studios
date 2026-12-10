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
