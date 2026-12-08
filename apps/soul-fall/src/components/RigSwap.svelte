<script lang="ts">
	// One slot of a character rig whose picture changes (an arm going from open hand to fist, the wings
	// going up): instead of snapping, the new picture fades in over the old one. Two sprites are always
	// present and take turns, so the slot never changes its place in the drawing order.
	import { Sprite } from 'pixi-svelte';

	type Piece = { x: number; y: number; w: number; h: number };
	type Props = {
		/** asset key prefix, e.g. 'angel' */
		rig: string;
		/** the piece to show */
		piece: string;
		pieces: Record<string, Piece>;
		/** how long the change takes, in ms */
		fade?: number;
	};
	const props: Props = $props();

	let a = $state(props.piece);
	let b = $state(props.piece);
	let front = $state<'a' | 'b'>('a'); // the one being shown (or fading in)
	let mix = $state(1); // 0 -> 1 as the change plays

	let shown = props.piece;
	let frame = 0;
	$effect(() => {
		const next = props.piece;
		if (next === shown) return;
		shown = next;
		// the slot that is not in front takes the new picture
		if (front === 'a') b = next;
		else a = next;
		front = front === 'a' ? 'b' : 'a';
		mix = 0;
		const start = performance.now();
		const ms = props.fade ?? 160;
		cancelAnimationFrame(frame);
		frame = requestAnimationFrame(function tick(now) {
			mix = Math.min(1, (now - start) / ms);
			if (mix < 1) frame = requestAnimationFrame(tick);
		});
	});
	$effect(() => () => cancelAnimationFrame(frame));

	// the old picture holds until halfway, so the two never show through each other
	const incoming = $derived(Math.min(1, mix * 2));
	const outgoing = $derived(Math.min(1, (1 - mix) * 2));
	const alphaA = $derived(front === 'a' ? incoming : outgoing);
	const alphaB = $derived(front === 'b' ? incoming : outgoing);
	const P = (k: string) => props.pieces[k];
</script>

<Sprite key="{props.rig}.{a}" x={P(a).x} y={P(a).y} alpha={alphaA} visible={alphaA > 0.001} />
<Sprite key="{props.rig}.{b}" x={P(b).x} y={P(b).y} alpha={alphaB} visible={alphaB > 0.001} />
