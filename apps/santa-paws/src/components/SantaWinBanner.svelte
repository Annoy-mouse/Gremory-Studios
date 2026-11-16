<script lang="ts">
	// Win banner above the count-up: WIN (nice / substantial), BIG WIN (big), PAWSOME (super / mega),
	// DIGGIN FOR GOLD (epic / max). Pops in, then breathes.
	import type * as PIXI from 'pixi.js';

	import PixiNode from './PixiNode.svelte';
	import { gsap, sprite, sparkles } from '../game/santaFx';
	import type { WinLevelAlias } from '../game/winLevelMap';

	type Props = { alias: WinLevelAlias; x?: number; y?: number; width?: number };

	const props: Props = $props();

	const BANNER: Partial<Record<WinLevelAlias, string>> = {
		nice: 'sp_banner_win',
		substantial: 'sp_banner_win',
		big: 'sp_banner_big_win',
		superwin: 'sp_banner_pawsome',
		mega: 'sp_banner_pawsome',
		epic: 'sp_banner_diggin_for_gold',
		max: 'sp_banner_diggin_for_gold',
	};

	const setup = (node: PIXI.Container) => {
		const key = BANNER[props.alias];
		if (!key) return;
		const banner = sprite(key, props.width ?? 560, node);
		const s = banner.scale.x;
		banner.scale.set(0);
		const tl = gsap
			.timeline()
			.to(banner.scale, { x: s, y: s, duration: 0.5, ease: 'back.out(2)' })
			.to(banner.scale, { x: s * 1.05, y: s * 1.05, duration: 0.5, yoyo: true, repeat: -1, ease: 'sine.inOut' });
		if (props.alias !== 'nice' && props.alias !== 'substantial') sparkles(node, 24);
		return () => tl.kill();
	};
</script>

<PixiNode x={props.x} y={props.y} {setup} />
