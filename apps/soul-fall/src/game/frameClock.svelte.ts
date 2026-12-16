// One shared frame clock (animation audit, Dec 16 2026): components that only need "the time this
// frame" read `frameClock.now` instead of each running a requestAnimationFrame loop of their own (every
// soul orb on the board had one), so the game does one update per frame instead of dozens.
// The loop starts on first use and runs for the page's life, like the game's own render loop.
const clock = $state({ now: typeof performance === 'undefined' ? 0 : performance.now() });
let started = false;

const start = () => {
	if (started || typeof requestAnimationFrame === 'undefined') return;
	started = true;
	const tick = (t: number) => {
		clock.now = t;
		requestAnimationFrame(tick);
	};
	requestAnimationFrame(tick);
};

export const frameClock = {
	/** the current frame's time, in ms (the same base as performance.now) */
	get now() {
		start();
		return clock.now;
	},
};
