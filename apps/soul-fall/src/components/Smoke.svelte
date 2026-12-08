<script lang="ts">
	// Puffs of smoke that billow out, rise and fade: a Soul's Choice miss evaporates into this.
	// Calls `done` once the smoke has cleared. PLACEHOLDER LOOK: drawn in code.
	import { onMount } from 'svelte';
	import { Graphics } from 'pixi-svelte';

	type Props = { width: number; height: number; duration: number; done?: () => void };
	const props: Props = $props();

	// fixed seed per mount so the puffs don't jump between frames
	const puffs = Array.from({ length: 34 }, () => ({
		x: (Math.random() - 0.5) * 0.8,
		y: (Math.random() - 0.5) * 0.9,
		dx: (Math.random() - 0.5) * 0.5,
		rise: 0.25 + Math.random() * 0.45,
		r: 0.08 + Math.random() * 0.12,
		grey: 0x8a + Math.floor(Math.random() * 0x40),
		delay: Math.random() * 0.25,
	}));

	let p = $state(0); // 0 -> 1
	onMount(() => {
		const start = performance.now();
		let frame = requestAnimationFrame(function tick(now) {
			p = Math.min(1, (now - start) / props.duration);
			if (p < 1) frame = requestAnimationFrame(tick);
			else props.done?.();
		});
		return () => cancelAnimationFrame(frame);
	});
</script>

<Graphics
	draw={(g) => {
		const W = props.width;
		const H = props.height;
		for (const f of puffs) {
			const k = Math.max(0, Math.min(1, (p - f.delay) / (1 - f.delay)));
			if (k <= 0) continue;
			const ease = 1 - (1 - k) ** 2;
			const x = (f.x + f.dx * ease) * W;
			const y = (f.y - f.rise * ease) * H;
			const r = f.r * W * (0.6 + ease * 1.6);
			const alpha = Math.sin(Math.PI * Math.min(1, k * 1.15)) * 0.55;
			const c = (f.grey << 16) | (f.grey << 8) | (f.grey + 8);
			// soft edge: a faint wide puff under a denser core
			g.circle(x, y, r * 1.35).fill({ color: c, alpha: alpha * 0.35 });
			g.circle(x, y, r).fill({ color: c, alpha: alpha * 0.6 });
			g.circle(x - r * 0.2, y - r * 0.25, r * 0.6).fill({ color: 0xd8d4e0, alpha: alpha * 0.35 });
		}
	}}
/>
