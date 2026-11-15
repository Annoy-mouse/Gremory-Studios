<script lang="ts" module>
	/** win multipliers (x the bet) where the count slows down to build suspense, then bursts through */
	export const SUSPENSE_STOPS = [15, 30, 50, 100, 250, 1000, 5000];
</script>

<script lang="ts">
	// A win count-up with suspense, a drop-in replacement for components-pixi's WinCountUpProvider (same snippet API).
	// The count is split at the multipliers in SUSPENSE_STOPS that the win passes: each stretch starts fast and slows
	// right down as it reaches the next stop, holds there for a moment, then bursts on (fast again) - and the final
	// stretch crawls up to the amount. The whole count takes PACE of the win level's own duration, and a press still
	// finishes it at once. Amounts are book amounts (100 = 1x the bet).
	import { type Snippet } from 'svelte';
	import { gsap } from 'gsap';

	type Props = {
		amount: number;
		/** ms, as WinCountUpProvider */
		duration: number;
		/** called with the value as it counts (and the final amount): e.g. the HUD's win follows the count */
		onupdate?: (value: number) => void;
		oncomplete: () => void;
		children: Snippet<
			[
				{
					countUpAmount: number;
					startCountUp: () => Promise<void>;
					finishCountUp: () => void;
					countUpCompleted: boolean;
				},
			]
		>;
	};

	const props: Props = $props();
	/** how long it holds at each stop (s), as a share of the count at most */
	const HOLD = 0.25;
	/** the share of the win level's duration the count takes (a little brisker than the level's own timing) */
	const PACE = 0.72;

	let value = $state(0);
	let countUpCompleted = $state(false);
	let tl: gsap.core.Timeline | undefined;
	let resolveRun: (() => void) | undefined;

	const build = () => {
		const total = Math.max(0.01, (props.duration / 1000) * PACE);
		const stops = SUSPENSE_STOPS.map((x) => x * 100).filter((s) => s < props.amount * 0.97);
		const marks = [...stops, props.amount];
		// each stretch's share of the time: later stretches (bigger numbers, closer to the end) take longer
		const weights = marks.map((_, i) => (i === marks.length - 1 ? 1.8 : 1 + i * 0.15));
		const holds = stops.length * Math.min(HOLD, total * 0.06);
		const move = Math.max(0.01, total - holds);
		const sum = weights.reduce((a, b) => a + b, 0);
		const o = { v: 0 };
		let at = 0;
		const t = gsap.timeline({
			paused: true,
			onUpdate: () => {
				value = o.v;
				props.onupdate?.(o.v);
			},
		});
		marks.forEach((m, i) => {
			const last = i === marks.length - 1;
			const d = (move * weights[i]) / sum;
			t.to(o, { v: m, duration: d, ease: last ? 'power3.out' : 'power2.out' }, at);
			at += d;
			if (!last) {
				const hold = Math.min(HOLD, total * 0.06);
				t.to({}, { duration: hold }, at); // the pause before it bursts on
				at += hold;
			}
		});
		return t;
	};

	const finish = () => {
		tl?.kill();
		tl = undefined;
		value = props.amount;
		props.onupdate?.(props.amount);
		if (!countUpCompleted) {
			countUpCompleted = true;
			props.oncomplete();
		}
		resolveRun?.();
		resolveRun = undefined;
	};

	const startCountUp = () =>
		new Promise<void>((resolve) => {
			countUpCompleted = false;
			value = 0;
			resolveRun = resolve;
			tl = build();
			tl.eventCallback('onComplete', finish);
			tl.play();
		});

	const finishCountUp = () => finish();

	$effect(() => () => {
		tl?.kill();
	});
</script>

{@render props.children({
	countUpAmount: value,
	startCountUp,
	finishCountUp,
	countUpCompleted,
})}
