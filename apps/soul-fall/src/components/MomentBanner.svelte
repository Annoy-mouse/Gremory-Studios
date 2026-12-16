<script lang="ts" module>
	// A short title over the board when a base-game moment starts, so players learn the moments' names
	// (the Soul Fall, the Rift). Screen space, so it reads upright on the sideways board too. It never
	// holds the round up: it plays alongside the moment and fades.
	export type EmitterEventMomentBanner = {
		type: 'momentBanner';
		title: string;
		line?: string;
		side: 'heaven' | 'hell' | 'both';
	};
</script>

<script lang="ts">
	import { BaseSprite, Container, Graphics, Sprite, Text } from 'pixi-svelte';
	import { softGlow } from '../game/softGlow';
	import { MainContainer } from 'components-layout';
	import { stateBet } from 'state-shared';

	import { getContext } from '../game/context';
	import { TITLE_FONT, TEXT_FONT } from '../game/fonts';
	import { isSkipping } from '../game/skip';

	const context = getContext();
	const layout = $derived(context.stateLayoutDerived.mainLayout());
	const wide = $derived(context.stateLayoutDerived.layoutType() !== 'portrait');

	const COLORS = {
		heaven: { fill: 0xfff1c4, stroke: 0x6a4a10, glow: 0xffd56a },
		hell: { fill: 0xffc2a0, stroke: 0x4a0d06, glow: 0xff5a1e },
		both: { fill: 0xf3e2ff, stroke: 0x3a1a5a, glow: 0xc58cff },
	};

	// Jessica's painted titles (art/fx/build_moment_fx.py, 1536x576 each, the lettering centred); a title
	// without one falls back to the game font
	const TITLE_ART: Record<string, string> = {
		'SOUL FALL': 'moment.titleSoulFall',
		MERCY: 'moment.titleMercy',
		CLAIM: 'moment.titleClaim',
		'THE RIFT': 'moment.titleRift',
		'MAX OR NOTHING': 'moment.titleMaxOrNothing',
		HEAVEN: 'moment.titleHeaven',
		HELL: 'moment.titleHell',
		BLESSING: 'moment.titleBlessing',
		BURNING: 'moment.titleBurning',
	};

	let shown = $state<(EmitterEventMomentBanner & { start: number; ms: number }) | null>(null);
	let now = $state(performance.now());
	$effect(() => {
		if (!shown) return;
		let raf = requestAnimationFrame(function tick() {
			now = performance.now();
			if (shown && now - shown.start > shown.ms) shown = null;
			else raf = requestAnimationFrame(tick);
		});
		return () => cancelAnimationFrame(raf);
	});

	context.eventEmitter.subscribeOnMount({
		momentBanner: (e) => {
			if (isSkipping()) return;
			const turbo = stateBet.isTurbo;
			now = performance.now();
			shown = { ...e, start: now, ms: turbo ? 900 : 1900 };
		},
	});

	// in, hold, out: scale pops from 0.7, alpha fades over the last third
	const t = $derived(shown ? Math.max(0, Math.min(1, (now - shown.start) / shown.ms)) : 0);
	const inP = $derived(Math.min(1, t / 0.14));
	const scale = $derived(0.7 + 0.3 * (1 - Math.pow(1 - inP, 3)) + (t > 0.14 ? (t - 0.14) * 0.06 : 0));
	const alpha = $derived(t < 0.14 ? inP : t > 0.68 ? Math.max(0, 1 - (t - 0.68) / 0.32) : 1);
	const size = $derived(Math.min(layout.width, layout.height) * (wide ? 0.085 : 0.095));
</script>

{#if shown}
	{@const c = COLORS[shown.side]}
	<MainContainer>
		<Container x={layout.width / 2} y={layout.height * (wide ? 0.13 : 0.17)} {scale} {alpha}>
			<!-- a soft dark band that fades out at its ends, so the title reads over a busy board without a
			     hard box (animation audit, Dec 16 2026), a glow of the side's colour behind the title, and
			     gold rules above and below that draw outward from the centre as it appears -->
			{@const art = TITLE_ART[shown.title]}
			{@const w = size * Math.max(art ? 6.2 : 5.2, art ? 0 : shown.title.length * 0.78, (shown.line?.length ?? 0) * 0.3 + 0.9)}
			{@const h = size * (art ? (shown.line ? 2.7 : 2.2) : shown.line ? 2.05 : 1.45)}
			{@const midY = shown.line ? size * (art ? 0.35 : 0.25) : 0}
			{@const lineY = size * (art ? 1.18 : 0.85)}
			<BaseSprite texture={softGlow()} anchor={0.5} y={midY} width={w * 1.7} height={h * 2} tint={0x000000} alpha={0.9} />
			<BaseSprite
				texture={softGlow()}
				anchor={0.5}
				width={w * 1.15}
				height={size * 2.1}
				tint={c.glow}
				alpha={0.32 + 0.25 * (1 - inP)}
				blendMode="add"
			/>
			<Graphics
				draw={(g) => {
					g.clear();
					const reach = (w / 2) * (0.2 + 0.8 * (1 - Math.pow(1 - inP, 3)));
					const SEG = 18;
					for (const y of [midY - h / 2, midY + h / 2]) {
						for (let i = 0; i < SEG; i++) {
							const k = i / SEG;
							const a = Math.pow(1 - k, 1.6);
							for (const sgn of [-1, 1])
								g.moveTo(sgn * reach * k, y)
									.lineTo(sgn * reach * (k + 1 / SEG), y)
									.stroke({ color: 0xf1cf7a, alpha: 0.85 * a, width: Math.max(1.5, size * 0.035) });
						}
						g.circle(0, y, Math.max(2, size * 0.06)).fill({ color: 0xfff1c4, alpha: 0.95 });
					}
				}}
			/>
			{#if art}
				<!-- the painted title stands a little taller than the font did, its wings past the rules -->
				<Sprite key={art} anchor={0.5} y={-size * 0.08} width={size * 5.6} height={size * 2.1} />
			{:else}
				<Text
					anchor={0.5}
					text={shown.title}
					style={{
						fontFamily: TITLE_FONT,
						fontWeight: '700',
						fontSize: size,
						fill: c.fill,
						stroke: { color: c.stroke, width: Math.max(3, size * 0.09) },
						dropShadow: { color: c.glow, blur: size * 0.35, distance: 0, alpha: 0.9 },
						letterSpacing: size * 0.04,
					}}
				/>
			{/if}
			{#if shown.line}
				<Text
					anchor={0.5}
					y={lineY}
					text={shown.line}
					style={{
						fontFamily: TEXT_FONT,
						fontWeight: '800',
						fontSize: size * 0.36,
						fill: 0xffffff,
						stroke: { color: 0x120a18, width: Math.max(2, size * 0.05) },
						letterSpacing: size * 0.05,
					}}
				/>
			{/if}
		</Container>
	</MainContainer>
{/if}
