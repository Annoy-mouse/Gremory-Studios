<script lang="ts">
	// The scales of judgement: Heaven pan on the left, Hell pan on the right. Souls drop onto the pans
	// one by one and the beam leans with the weight; it hesitates, swinging back and forth, then the
	// heavier side wins and tips all the way down.
	//   outcome 'heaven' -> Pearly Gates, 'hell' -> River Styx: 3 souls against 2.
	//   outcome 'split'  -> Six to Heaven: 3 against 3, the beam holds level, then breaks in half.
	// Used by Soul's Choice, Judgement and the 5-Scatter tie-break in a feature. Calls `ontip` when the
	// verdict is in (the Angel and the Demon react to it) and `done` when it has played.
	// PLACEHOLDER LOOK: drawn in code until the scales art exists.
	import { onMount } from 'svelte';
	import { Container, Graphics } from 'pixi-svelte';

	type Outcome = 'heaven' | 'hell' | 'split';
	type Props = {
		outcome: Outcome;
		size: number;
		turbo?: boolean;
		/** the verdict is in: the beam commits (or, for a split, breaks) */
		ontip?: () => void;
		done?: () => void;
	};
	const props: Props = $props();

	const SOUL = { heaven: 0xbfe6ff, hell: 0xff5a3a };
	const TIP = 0.34; // radians of a full tip; + tips the right (Hell) pan down

	// the drop order: alternate sides, the winner's soul last
	const drops: ('heaven' | 'hell')[] =
		props.outcome === 'split'
			? ['heaven', 'hell', 'heaven', 'hell', 'heaven', 'hell']
			: props.outcome === 'heaven'
				? ['hell', 'heaven', 'hell', 'heaven', 'heaven']
				: ['heaven', 'hell', 'heaven', 'hell', 'hell'];

	const speed = props.turbo ? 0.45 : 1;
	const T_APPEAR = 350 * speed;
	const T_GAP = 420 * speed; // between drops
	const T_FALL = 320 * speed;
	const T_SETTLE = 700 * speed;
	const T_SPLIT = 1100 * speed;
	// the hesitation: after the last soul the beam wobbles back and forth before it commits
	const T_HESITATE = 1000 * speed;
	const landAt = drops.map((_, i) => T_APPEAR + i * T_GAP + T_FALL);
	const last = landAt[landAt.length - 1];
	const end = last + T_HESITATE + T_SETTLE + (props.outcome === 'split' ? T_SPLIT : 0);

	let t = $state(0);
	const tipAt = last + T_HESITATE + (props.outcome === 'split' ? T_SETTLE : 0);
	let tipped = false;
	$effect(() => {
		if (t >= tipAt && !tipped) {
			tipped = true;
			props.ontip?.();
		}
	});
	onMount(() => {
		const start = performance.now();
		let frame = requestAnimationFrame(function tick(now) {
			t = now - start;
			if (t < end) frame = requestAnimationFrame(tick);
			else {
				t = end;
				props.done?.();
			}
		});
		return () => cancelAnimationFrame(frame);
	});

	const clamp = (x: number) => Math.max(0, Math.min(1, x));
	const easeOut = (x: number) => 1 - (1 - x) ** 3;

	// the beam's lean: each landed soul pulls it towards the heavier pan, with a little bounce
	const tilt = $derived.by(() => {
		let heaven = 0;
		let hell = 0;
		let lean = 0;
		drops.forEach((side, i) => {
			if (t < landAt[i]) return;
			if (side === 'heaven') heaven++;
			else hell++;
			const target = Math.max(-1, Math.min(1, (hell - heaven) * 0.5)) * TIP;
			const k = clamp((t - landAt[i]) / (T_GAP * 0.9));
			const bounce = Math.sin(k * Math.PI * 3) * (1 - k) * 0.08 * (side === 'hell' ? 1 : -1);
			lean = lean + (target - lean) * easeOut(k) + bounce;
		});
		// after the last soul: the beam hesitates, swinging back and forth through level ...
		if (t > last) {
			const h = clamp((t - last) / T_HESITATE);
			const swing = Math.sin(h * Math.PI * 5) * TIP * 0.4 * (1 - 0.5 * h);
			lean = lean * (1 - 0.85 * h) + swing;
		}
		// ... then the winner tips all the way down
		if (props.outcome !== 'split' && t > last + T_HESITATE) {
			const k = easeOut(clamp((t - last - T_HESITATE) / T_SETTLE));
			lean = lean + ((props.outcome === 'hell' ? TIP : -TIP) - lean) * k;
		}
		return lean;
	});
	// Six to Heaven: 0 -> 1 as the beam breaks and the halves fall away
	const split = $derived(props.outcome === 'split' ? clamp((t - last - T_HESITATE - T_SETTLE) / T_SPLIT) : 0);
	const appear = $derived(easeOut(clamp(t / T_APPEAR)));
	const S = $derived(props.size);
</script>

<Container alpha={appear} scale={0.85 + 0.15 * appear}>
	<Graphics
		draw={(g) => {
			const arm = S * 0.42;
			const drop = S * 0.3;
			const panW = S * 0.13;
			const soulR = S * 0.035;
			const crack = split > 0;
			// post and base
			g.moveTo(0, -S * 0.06)
				.lineTo(0, S * 0.5)
				.stroke({ color: 0xd9b54a, width: S * 0.03 });
			g.roundRect(-S * 0.16, S * 0.48, S * 0.32, S * 0.06, S * 0.03).fill(0xd9b54a);
			if (!crack) g.circle(0, 0, S * 0.04).fill(0xf5e3a3);
			for (const d of [-1, 1] as const) {
				const side = d < 0 ? 'heaven' : 'hell';
				// each half of the beam leans with the scales; on a split it swings down and falls away
				const angle = tilt + d * split * 1.1;
				const cx = d * split * S * 0.18 + (crack ? d * S * 0.03 * Math.min(1, split * 6) : 0);
				const cy = split * split * S * 0.9;
				const a = 1 - split;
				const ex = cx + d * arm * Math.cos(angle);
				const ey = cy + d * arm * Math.sin(angle);
				g.moveTo(cx, cy)
					.lineTo(ex, ey)
					.stroke({ color: 0xf5e3a3, width: S * 0.025, alpha: a });
				// chains and pan, hanging straight down
				const py = ey + drop;
				g.moveTo(ex, ey)
					.lineTo(ex - panW * 0.8, py)
					.stroke({ color: 0xd9b54a, width: 1.5, alpha: a });
				g.moveTo(ex, ey)
					.lineTo(ex + panW * 0.8, py)
					.stroke({ color: 0xd9b54a, width: 1.5, alpha: a });
				g.ellipse(ex, py, panW, S * 0.035).fill({
					color: d < 0 ? 0x9fd8ff : 0xff6a4a,
					alpha: 0.9 * a,
				});
				// souls fall from above onto the pan, then sit stacked on it
				let n = 0;
				drops.forEach((s, i) => {
					if (s !== side) return;
					const slot = n++;
					const k = clamp((t - (landAt[i] - T_FALL)) / T_FALL);
					if (k <= 0) return;
					const sx = ex + [0, -1.9, 1.9][slot % 3] * soulR;
					const restY = py - soulR * (1 + (slot === 0 ? 0 : 0.2) + (slot >= 3 ? 1.6 : 0));
					const sy = restY - (1 - easeOut(k)) * S * 0.6;
					g.circle(sx, sy, soulR * 1.6).fill({ color: SOUL[side], alpha: 0.25 * a * k });
					g.circle(sx, sy, soulR).fill({ color: SOUL[side], alpha: a * k });
				});
			}
		}}
	/>
</Container>
