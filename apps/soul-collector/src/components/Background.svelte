<script lang="ts">
	// PLACEHOLDER backdrop: plain darkness with a soft glow behind the board, until Soul Collector has
	// its own background art. (The sample game's mine scene was removed.) The glow warms slightly in a
	// feature; the light rays and the Earth / Hell glows come from BoardGlow.svelte.
	import { Graphics, Rectangle } from 'pixi-svelte';
	import { FadeContainer } from 'components-pixi';
	import { SECOND } from 'constants-shared/time';

	import { getContext } from '../game/context';

	const context = getContext();
	const canvas = $derived(context.stateLayoutDerived.canvasSizes());
	const inFeature = $derived(context.stateGame.gameType === 'freegame');

	// a cheap radial gradient: rings of faint colour, widest first
	const glow = (color: number) => (g: any) => {
		const cx = canvas.width / 2;
		const cy = canvas.height * 0.45;
		const R = Math.max(canvas.width, canvas.height) * 0.75;
		const RINGS = 14;
		for (let i = 0; i < RINGS; i++)
			g.circle(cx, cy, R * (1 - i / RINGS)).fill({ color, alpha: 0.035 });
	};
</script>

<Rectangle {...canvas} backgroundColor={0x07050d} zIndex={-3} />

<FadeContainer show={!inFeature} duration={SECOND} zIndex={-2}>
	<Graphics draw={glow(0x4a2f8a)} />
</FadeContainer>

<FadeContainer show={inFeature} duration={SECOND} zIndex={-1}>
	<Graphics draw={glow(0x6a3a9a)} />
</FadeContainer>
