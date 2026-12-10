<script lang="ts">
	// The Scales of Judgement, painted (Jessica's parts, assets/scale): Heaven's gold pan on the left,
	// Hell's iron pan on the right. Souls drop onto the pans one by one and the beam leans with the
	// weight; it hesitates, swinging back and forth, then the heavier side wins and tips all the way
	// down, its pan lights up and the verdict bursts from it (Mercy gold, Damnation fire).
	//   outcome 'heaven' -> Pearly Gates, 'hell' -> River Styx: 3 souls against 2.
	//   outcome 'split'  -> Six to Heaven: 3 against 3, the beam holds level, then breaks in half
	//                       at the pivot and both halves fall away in light.
	// Used by Soul's Choice and by the 5-Scatter tie-break in a feature. Calls `done` when it has played.
	//
	// The rig: the beam turns about its centre hole; each pan hangs from the beam's tip by its top ring
	// and stays level (it swings a little behind the beam, like a weight on chains); the cap sits on top
	// of the pivot and does not turn. All the numbers below are in the full-size cutouts' pixels (the
	// textures are smaller; anchors are fractions, so the texture size does not matter).
	import { onMount } from 'svelte';
	import { Container, Graphics, Sprite } from 'pixi-svelte';
	import { soulSfx } from '../game/soulSfx';
	import { shakeBoard } from '../game/juice.svelte';

	type Outcome = 'heaven' | 'hell' | 'split';
	type Props = { outcome: Outcome; size: number; turbo?: boolean; done?: () => void };
	const props: Props = $props();

	const TIP = 0.34; // radians of a full tip; + tips the right (Hell) pan down

	// the drop order: alternate sides, the winner's soul last
	const drops: ('heaven' | 'hell')[] =
		props.outcome === 'split'
			? ['heaven', 'hell', 'heaven', 'hell', 'heaven', 'hell']
			: props.outcome === 'heaven'
				? ['hell', 'heaven', 'hell', 'heaven', 'heaven']
				: ['heaven', 'hell', 'heaven', 'hell', 'hell'];
	// which slot on its pan each soul takes (0, 1, 2 ...)
	const slots = drops.map((side, i) => drops.slice(0, i).filter((x) => x === side).length);

	const speed = props.turbo ? 0.45 : 1;
	const T_APPEAR = 350 * speed;
	const T_GAP = 420 * speed; // between drops
	const T_FALL = 320 * speed;
	const T_SETTLE = 700 * speed;
	const T_SPLIT = 1100 * speed;
	const T_BURST = 900 * speed; // the verdict's burst, after the winner has tipped
	// the hesitation: after the last soul the beam wobbles back and forth before it commits
	const T_HESITATE = 1000 * speed;
	const landAt = drops.map((_, i) => T_APPEAR + i * T_GAP + T_FALL);
	const last = landAt[landAt.length - 1];
	const settled = last + T_HESITATE + T_SETTLE;
	const end = settled + (props.outcome === 'split' ? T_SPLIT : T_BURST);

	// the pans lag behind the beam: a damped swing driven by the beam's speed, so they feel heavy
	let t = $state(0);
	let swing = $state(0);
	onMount(() => {
		const start = performance.now();
		let prevTilt = 0;
		let vel = 0;
		// the sounds, each once: the chains creak as it hesitates, then the verdict (bell or fire)
		const cues = [
			{ at: last, play: () => soulSfx('scale_creak', 0.8) },
			props.outcome === 'split'
				? { at: settled, play: () => (soulSfx('mercy', 0.8), soulSfx('damnation', 0.7)) }
				: {
						at: settled - T_SETTLE * 0.25,
						play: () => {
							soulSfx(props.outcome === 'heaven' ? 'mercy' : 'damnation');
							shakeBoard(props.outcome === 'hell' ? 9 : 5, props.outcome === 'hell' ? 520 : 380);
						},
					},
		];
		let cue = 0;
		let frame = requestAnimationFrame(function tick(now) {
			t = Math.min(end, now - start);
			while (cue < cues.length && t >= cues[cue].at) cues[cue++].play();
			const lean = tiltAt(t);
			vel += -swing * 0.12 - vel * 0.18 - (lean - prevTilt) * 0.9;
			swing = Math.max(-0.15, Math.min(0.15, swing + vel));
			prevTilt = lean;
			if (now - start < end) frame = requestAnimationFrame(tick);
			else props.done?.();
		});
		return () => cancelAnimationFrame(frame);
	});

	const clamp = (x: number) => Math.max(0, Math.min(1, x));
	const easeOut = (x: number) => 1 - (1 - x) ** 3;

	// the beam's lean at time `at`: each landed soul pulls it towards the heavier pan, with a little bounce
	const tiltAt = (at: number) => {
		let heaven = 0;
		let hell = 0;
		let lean = 0;
		drops.forEach((side, i) => {
			if (at < landAt[i]) return;
			if (side === 'heaven') heaven++;
			else hell++;
			const target = Math.max(-1, Math.min(1, (hell - heaven) * 0.5)) * TIP;
			const k = clamp((at - landAt[i]) / (T_GAP * 0.9));
			const bounce = Math.sin(k * Math.PI * 3) * (1 - k) * 0.08 * (side === 'hell' ? 1 : -1);
			lean = lean + (target - lean) * easeOut(k) + bounce;
		});
		// after the last soul: the beam hesitates, swinging back and forth through level ...
		if (at > last) {
			const h = clamp((at - last) / T_HESITATE);
			const sway = Math.sin(h * Math.PI * 5) * TIP * 0.4 * (1 - 0.5 * h);
			lean = lean * (1 - 0.85 * h) + sway;
		}
		// ... then the winner tips all the way down, overshooting a little before it settles
		if (props.outcome !== 'split' && at > last + T_HESITATE) {
			const k = clamp((at - last - T_HESITATE) / T_SETTLE);
			const target = props.outcome === 'hell' ? TIP : -TIP;
			const overshoot = Math.sin(k * Math.PI * 2.5) * (1 - k) * 0.12 * Math.sign(target);
			lean = lean + (target - lean) * easeOut(k) + overshoot;
		}
		return lean;
	};
	const tilt = $derived(tiltAt(t));

	// Six to Heaven: 0 -> 1 as the beam breaks and the halves fall away
	const split = $derived(props.outcome === 'split' ? clamp((t - settled) / T_SPLIT) : 0);
	// the verdict: the winning pan glows and its burst grows out of it (starts as the tip lands)
	const verdict = $derived(
		props.outcome === 'split' ? 0 : clamp((t - settled + T_SETTLE * 0.25) / T_BURST),
	);
	const appear = $derived(easeOut(clamp(t / T_APPEAR)));

	// --- the rig, in full-size cutout pixels
	const S = $derived(props.size);
	const k = $derived((S * 0.42) / 561); // cutout pixels -> board units (a beam arm = 0.42 of the size)
	const OY = $derived(-S * 0.12); // the whole rig sits a little high so it is centred
	const TIP_L = { x: -561, y: 41.5 };
	const TIP_R = { x: 561, y: 41.5 };
	const PAN = {
		heaven: { key: 'scale.panGold', w: 557, h: 791, ring: { x: 278, y: 42 }, bowl: 590 },
		hell: { key: 'scale.panIron', w: 620, h: 792, ring: { x: 309, y: 42 }, bowl: 610 },
	} as const;
	const rot = (p: { x: number; y: number }, a: number) => ({
		x: p.x * Math.cos(a) - p.y * Math.sin(a),
		y: p.x * Math.sin(a) + p.y * Math.cos(a),
	});
	// each half of the beam: where its pivot is and how it is turned (on a split they part and fall)
	const half = (d: number) => ({
		x: d * split * S * 0.18,
		y: OY + split * split * S * 0.9,
		angle: tilt + d * split * 1.1,
		alpha: 1 - split,
	});
	const tipOf = (d: number) => {
		const h = half(d);
		const p = rot(d < 0 ? TIP_L : TIP_R, h.angle);
		return { x: h.x + p.x * k, y: h.y + p.y * k, alpha: h.alpha };
	};
	const SIDES = [
		{ d: -1, side: 'heaven' as const },
		{ d: 1, side: 'hell' as const },
	];
	// the soul sprites: Heaven's souls are the Golden Soul (Jessica's figures, a man and a woman in
	// turn, the same as on the board); Hell's souls are red flame
	const soulKey = (side: 'heaven' | 'hell', i: number) =>
		side === 'heaven' ? (i % 2 ? 'soul.GOLDEN.f' : 'soul.GOLDEN.m') : 'soul.tier.3.glow';
	const winSide = props.outcome === 'hell' ? 'hell' : 'heaven';
	const winD = props.outcome === 'hell' ? 1 : -1;
</script>

<Container alpha={appear} scale={0.85 + 0.15 * appear}>
	<!-- the pillar (still) -->
	<Sprite
		key="scale.pillar"
		anchor={{ x: 258.5 / 516, y: 10 / 906 }}
		y={OY - 10 * k}
		width={516 * k}
		height={906 * k}
		alpha={1 - split * 0.5}
	/>

	{#each SIDES as { d, side }}
		{@const pan = PAN[side]}
		{@const tip = tipOf(d)}
		{@const bowlY = (pan.bowl - pan.ring.y) * k}
		<!-- the pan hanging from the beam's tip, level, swinging a little -->
		<Container x={tip.x} y={tip.y} rotation={swing * (1 - split)} alpha={tip.alpha}>
			{#if props.outcome === side && verdict > 0}
				<Sprite
					key={side === 'heaven' ? 'scale.glowHeaven' : 'scale.glowHell'}
					anchor={0.5}
					y={bowlY}
					width={pan.w * k * (1.1 + 0.15 * Math.sin(t / 120))}
					height={pan.w * k * 0.45 * (1.1 + 0.15 * Math.sin(t / 120))}
					alpha={Math.min(1, verdict * 3) * (0.75 + 0.25 * Math.sin(t / 90))}
					blendMode="add"
				/>
			{/if}
			<Sprite
				key={pan.key}
				anchor={{ x: pan.ring.x / pan.w, y: pan.ring.y / pan.h }}
				width={pan.w * k}
				height={pan.h * k}
			/>
			<!-- souls fall from above onto the pan, then sit in it -->
			{#each drops as s, i}
				{@const f = clamp((t - (landAt[i] - T_FALL)) / T_FALL)}
				{#if s === side && f > 0}
					{@const R = S * 0.05}
					{@const figure = side === 'heaven'}
					<!-- a figure (1 : 2) stands in the pan, feet in the bowl; a flame sits in it -->
					<Sprite
						key={soulKey(side, i)}
						anchor={figure ? { x: 0.5, y: 0.92 } : 0.5}
						x={[0, -1.6, 1.6][slots[i] % 3] * R}
						y={bowlY -
							(figure ? -R * 0.6 : R * 0.9) -
							R * (slots[i] >= 3 ? 1.4 : 0) -
							(1 - easeOut(f)) * S * 0.6}
						width={figure ? R * 1.7 : R * 2.6}
						height={figure ? R * 3.4 : R * 2.6}
						alpha={f}
					/>
				{/if}
			{/each}
		</Container>
	{/each}

	<!-- the beam: two halves that meet at the pivot (one piece until Six to Heaven breaks it) -->
	{#each SIDES as { d }}
		{@const h = half(d)}
		<Sprite
			key={d < 0 ? 'scale.beamL' : 'scale.beamR'}
			anchor={{ x: d < 0 ? 1 : 0, y: 286 / 410 }}
			x={h.x}
			y={h.y}
			rotation={h.angle}
			width={(d < 0 ? 611 : 612) * k}
			height={410 * k}
			alpha={h.alpha}
		/>
	{/each}

	<!-- the cap over the pivot (still) -->
	<Sprite
		key="scale.cap"
		anchor={{ x: 115.5 / 235, y: 576 / 587 }}
		y={OY + 20 * k}
		width={235 * k}
		height={587 * k}
		alpha={1 - split}
	/>

	<!-- the verdict: Mercy's light or Damnation's fire bursts from the winning pan -->
	{#if verdict > 0}
		{@const tip = tipOf(winD)}
		{@const pan = PAN[winSide]}
		{@const grow = easeOut(Math.min(1, verdict * 1.6))}
		<Sprite
			key={winSide === 'heaven' ? 'scale.mercy' : 'scale.damnation'}
			anchor={0.5}
			x={tip.x}
			y={tip.y + (pan.bowl - pan.ring.y) * k * 0.8}
			width={S * (0.25 + 0.95 * grow)}
			height={S * (0.25 + 0.95 * grow) * 1.12}
			rotation={verdict * 0.5 * winD}
			alpha={verdict < 0.6 ? 1 : 1 - (verdict - 0.6) / 0.4}
			blendMode="add"
		/>
	{/if}
	<!-- the verdict's shockwave: a ring of light racing out from the winning pan -->
	{#if verdict > 0 && verdict < 0.7}
		{@const tip = tipOf(winD)}
		{@const pan = PAN[winSide]}
		{@const w = verdict / 0.7}
		<Graphics
			x={tip.x}
			y={tip.y + (pan.bowl - pan.ring.y) * k}
			draw={(g) => {
				g.circle(0, 0, S * (0.08 + 0.9 * easeOut(w))).stroke({
					color: winSide === 'heaven' ? 0xffe6a0 : 0xff5a2a,
					alpha: 0.85 * (1 - w),
					width: 2 + 10 * (1 - w),
				});
			}}
		/>
	{/if}
	<!-- Six to Heaven: both bursts at the break -->
	{#if split > 0 && split < 1}
		{#each ['scale.mercy', 'scale.damnation'] as key, i}
			<Sprite
				{key}
				anchor={0.5}
				x={(i ? 1 : -1) * S * 0.12}
				y={OY}
				width={S * (0.2 + 0.7 * easeOut(split))}
				height={S * (0.2 + 0.7 * easeOut(split)) * 1.12}
				alpha={1 - split}
				blendMode="add"
			/>
		{/each}
	{/if}
</Container>
