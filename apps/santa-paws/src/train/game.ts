// The bonus train's game hooks (BonusTrain.svelte mounts the scene):
//   reset()   a reveal is starting: count Scatters afresh; in the base game the train goes back to its idle spot, in
//             free spins it stays parked at the centre (and is put there if it is not, e.g. a bonus resumed after a
//             reload); a retrigger in free spins (3 Scatters again) gives a puff of steam rather than a new journey
//   land()    a symbol landed (stateGame onSymbolLand): the third Scatter of the reveal sends the train to the centre
//   wait()    the arrival (bookEventHandlerMap awaits it before the bonus intro and the retrigger)
//   endBonus() the bonus is over (after the blizzard): the train shatters and rebuilds at its idle spot
import { TrainTrigger } from './route';

const trigger = new TrainTrigger();
type Scene = {
	play: () => Promise<void>;
	reset: () => void;
	park: () => void;
	atCentre: () => boolean;
	shatter: () => Promise<void>;
};
/** the blizzard clears for this long before the train shatters (so it is seen) */
const AFTER_BLIZZARD_MS = 1100;
let scene: Scene | undefined;
let running: Promise<void> = Promise.resolve();

export const trainGame = {
	mount(s: Scene) {
		scene = s;
		return () => {
			if (scene === s) scene = undefined;
		};
	},
	/** `bonus`: this reveal is a free spin (the train stays at the centre) */
	reset(bonus = false) {
		trigger.reset();
		if (!scene) return;
		if (!bonus) scene.reset();
		else if (!scene.atCentre()) scene.park();
	},
	land(scatter: boolean, tumble = false) {
		if (trigger.land(scatter, tumble) && scene) running = scene.play().catch(console.error);
	},
	wait() {
		return running;
	},
	/** the bonus is over: shatter and rebuild at the idle spot (does not hold the game up) */
	endBonus() {
		const s = scene;
		if (!s || !s.atCentre()) return;
		setTimeout(() => {
			if (scene === s && s.atCentre()) void s.shatter();
		}, AFTER_BLIZZARD_MS);
	},
};
