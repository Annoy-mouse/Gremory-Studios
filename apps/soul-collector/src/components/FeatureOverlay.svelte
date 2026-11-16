<script lang="ts" module>
	import type { FeatureName } from '../game/soulFeature';

	type Split = { heaven: number; hell: number };
	export type EmitterEventFeatureOverlay =
		// feature intro: title, spins; a 5-Scatter tie-break first plays the scales
		| {
				type: 'featureIntro';
				feature: FeatureName;
				spins: number;
				tieBreak: boolean;
				split: Split;
				fullGrid: boolean;
		  }
		// a late Scatter upgraded the feature
		| {
				type: 'featureUpgrade';
				to: FeatureName;
				addedSpins: number;
				tieBreak: boolean;
				split: Split;
				fullGrid: boolean;
		  }
		// the feature's end: prisms, then the total counts up
		| { type: 'featureEnd'; before: number; prisms: number[]; after: number; capped: number };
</script>

<script lang="ts">
	// Feature splashes over the whole screen (front-end brief: Feature Intro, UPGRADE!, Feature End).
	// Each one is awaited by the book handler, so the round waits for it. Tap / Space skips ahead.
	// PLACEHOLDER LOOK: dark veil, gold text and code-drawn shapes until the art exists.
	import { Tween } from 'svelte/motion';
	import { cubicOut } from 'svelte/easing';
	import { Container, Rectangle, Text } from 'pixi-svelte';
	import { OnHotkey } from 'components-shared';
	import { MainContainer, OnPressFullScreen } from 'components-layout';
	import { stateBet } from 'state-shared';
	import { bookEventAmountToCurrencyString } from 'utils-shared/amount';

	import { getContext } from '../game/context';
	import { FEATURE_TITLES, tieBreakSide } from '../game/soulFeature';
	import SoulScales from './SoulScales.svelte';

	const context = getContext();

	type Panel =
		| {
				kind: 'intro' | 'upgrade';
				title: string;
				line: string;
				scales?: { side: 'heaven' | 'hell' } & Split;
				note?: string;
		  }
		| { kind: 'end'; prisms: number[]; capped: boolean };
	let panel = $state<Panel | undefined>();
	const alpha = new Tween(0, { duration: 220 });
	const amount = new Tween(0, { duration: 0, easing: cubicOut });
	let prismShown = $state(0);

	let skip: (() => void) | undefined;
	/** wait ms, or until the player taps */
	const hold = (ms: number) =>
		new Promise<void>((resolve) => {
			const t = setTimeout(done, ms);
			function done() {
				clearTimeout(t);
				skip = undefined;
				resolve();
			}
			skip = done;
		});
	const turbo = () => stateBet.isTurbo;

	const show = async (p: Panel, ms: number) => {
		panel = p;
		await alpha.set(1);
		await hold(turbo() ? ms * 0.4 : ms);
	};
	const hide = async () => {
		await alpha.set(0);
		panel = undefined;
	};

	context.eventEmitter.subscribeOnMount({
		featureIntro: async (e) => {
			const side = e.tieBreak ? tieBreakSide(e.feature) : undefined;
			await show(
				{
					kind: 'intro',
					title: FEATURE_TITLES[e.feature],
					line: `${e.spins} SPINS`,
					scales: side ? { side, ...e.split } : undefined,
					note: e.fullGrid ? 'THE WHOLE GRID IS OPEN' : undefined,
				},
				side ? 3200 : 2000,
			);
			await hide();
		},
		featureUpgrade: async (e) => {
			const side = e.tieBreak ? tieBreakSide(e.to) : undefined;
			await show(
				{
					kind: 'upgrade',
					title: 'UPGRADE!',
					line: `${FEATURE_TITLES[e.to]}  +${e.addedSpins} SPINS`,
					scales: side ? { side, ...e.split } : undefined,
					note: e.fullGrid ? 'THE WHOLE GRID IS OPEN' : undefined,
				},
				side ? 3000 : 1600,
			);
			await hide();
		},
		featureEnd: async (e) => {
			prismShown = 0;
			amount.set(e.before, { duration: 0 });
			panel = { kind: 'end', prisms: e.prisms, capped: e.capped < e.after };
			await alpha.set(1);
			// each Prism multiplies the total in turn
			let running = e.before;
			for (const m of e.prisms) {
				await hold(turbo() ? 200 : 500);
				prismShown++;
				running *= m;
				await amount.set(Math.min(running, e.capped), { duration: turbo() ? 250 : 700 });
			}
			if (!e.prisms.length) await hold(turbo() ? 300 : 800);
			await hold(turbo() ? 900 : 2200);
			await hide();
		},
	});

	const canvas = $derived(context.stateLayoutDerived.canvasSizes());
	const layout = $derived(context.stateLayoutDerived.mainLayout());
	const W = $derived(Math.min(layout.width, layout.height) * 0.9);
</script>

{#if panel}
	<Container alpha={alpha.current}>
		<Rectangle
			width={canvas.width}
			height={canvas.height}
			backgroundColor={0x07040c}
			backgroundAlpha={0.72}
		/>
	</Container>
	<MainContainer>
		<Container alpha={alpha.current} x={layout.width / 2} y={layout.height / 2}>
			{#if panel.kind === 'end'}
				<Text
					anchor={0.5}
					y={-W * 0.22}
					text="FEATURE WIN"
					style={{ fill: 0xf5e3a3, fontSize: W * 0.08, fontWeight: '900', fontFamily: 'Arial' }}
				/>
				<Text
					anchor={0.5}
					text={bookEventAmountToCurrencyString(Math.round(amount.current))}
					style={{
						fill: 0xffffff,
						fontSize: W * 0.12,
						fontWeight: '900',
						fontFamily: 'Arial',
						stroke: { color: 0x5a2a8a, width: 6 },
					}}
				/>
				{#if panel.prisms.length}
					<Text
						anchor={0.5}
						y={W * 0.14}
						text={panel.prisms
							.slice(0, prismShown)
							.map((m) => `×${m}`)
							.join('  ') || ' '}
						style={{ fill: 0xff9ae6, fontSize: W * 0.06, fontWeight: '800', fontFamily: 'Arial' }}
					/>
				{/if}
				{#if panel.capped && prismShown === panel.prisms.length}
					<Text
						anchor={0.5}
						y={W * 0.24}
						text="MAX WIN"
						style={{ fill: 0xffcf6a, fontSize: W * 0.06, fontWeight: '900', fontFamily: 'Arial' }}
					/>
				{/if}
			{:else}
				<Text
					anchor={{ x: 0.5, y: 1 }}
					y={panel.scales ? -W * 0.3 : -W * 0.02}
					text={panel.title}
					style={{
						fill: 0xf5e3a3,
						fontSize: W * 0.09,
						fontWeight: '900',
						fontFamily: 'Arial',
						align: 'center',
						wordWrap: true,
						wordWrapWidth: W,
					}}
				/>
				{#if panel.scales}
					<Container y={-W * 0.06}>
						<SoulScales side={panel.scales.side} size={W * 0.6} turbo={turbo()} />
					</Container>
				{/if}
				<Text
					anchor={0.5}
					y={panel.scales ? W * 0.32 : W * 0.04}
					text={panel.line}
					style={{
						fill: 0xffffff,
						fontSize: W * 0.06,
						fontWeight: '800',
						fontFamily: 'Arial',
						align: 'center',
						wordWrap: true,
						wordWrapWidth: W,
					}}
				/>
				{#if panel.note}
					<Text
						anchor={0.5}
						y={panel.scales ? W * 0.4 : W * 0.13}
						text={panel.note}
						style={{ fill: 0x9fe0ff, fontSize: W * 0.04, fontWeight: '700', fontFamily: 'Arial' }}
					/>
				{/if}
			{/if}
		</Container>
	</MainContainer>
	<OnHotkey hotkey="Space" onpress={() => skip?.()} />
	<OnPressFullScreen onpress={() => skip?.()} />
{/if}
