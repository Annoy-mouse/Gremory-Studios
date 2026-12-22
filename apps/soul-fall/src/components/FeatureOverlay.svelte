<script lang="ts" module>
	/** the face a Soul's Choice card turns over to (a "five" card shows the feature its Scatters open) */
	export type SoulsChoiceFace =
		| 'earth_bound'
		| 'soul_link'
		| 'soul_tied'
		| 'pearly_gates'
		| 'river_styx'
		| 'six_to_heaven';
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
				columns: number;
				earthOnly?: boolean;
		  }
		// a late Scatter upgraded the feature
		| {
				type: 'featureUpgrade';
				to: FeatureName;
				addedSpins: number;
				tieBreak: boolean;
				split: Split;
				fullGrid: boolean;
				columns: number;
		  }
		// the feature's end: prisms, then the total counts up
		| { type: 'featureEnd'; before: number; prisms: number[]; after: number; capped: number }
		// Soul's Choice: the mystery card, before the spin
		| {
				type: 'soulsChoice';
				branch: SoulsChoiceFace;
				/** a "five Scatters with Judgement" card: the scales badge shows on its face */
				judgement?: boolean;
		  }
		// Judgement (math rev 5): the scales weigh Heaven against Hell on a feature's last spin
		| {
				type: 'judgement';
				verdict: 'mercy' | 'damnation';
				addedSpins?: number;
				multiplier?: number;
		  }
		// math rev 7: a base-game cascade chain tipped the Scales
		| { type: 'scalesJudgement'; side: 'heaven' | 'hell'; effect: 'blessing' | 'burning' };
</script>

<script lang="ts">
	// Feature splashes over the whole screen (front-end brief: Feature Intro, UPGRADE!, Feature End), and the
	// Soul's Choice reveal. Each one is awaited by the book handler, so the round waits for it.
	// Tap / Space skips ahead.
	//
	// Soul's Choice (the reveal, no wording): a mystery card appears, then
	//   earth_bound                -> the card sinks to Earth (Earth Bound: the Earth row only);
	//   soul_link / soul_tied      -> the card turns over to its altar picture and bursts into the feature;
	//   pearly_gates / river_styx  -> (a "five Scatters" card, by the side its Scatters open) the scales
	//                                 appear, souls land on the pans, the heavier side wins; a Judgement card
	//                                 carries the scales badge on its face;
	//   six_to_heaven              -> the pans fill evenly, the scales hold level, then split in half.
	// A 5-Scatter tie-break in a feature plays the same scales before its title.
	// PLACEHOLDER LOOK: dark veil, gold text and code-drawn shapes until the art exists.
	import { TITLE_FONT, TEXT_FONT } from '../game/fonts';
	import { Tween } from 'svelte/motion';
	import { cubicOut } from 'svelte/easing';
	import { Container, Graphics, Rectangle, Sprite, Text } from 'pixi-svelte';
	import { OnHotkey } from 'components-shared';
	import { MainContainer, OnPressFullScreen } from 'components-layout';
	import { isDoubleTap, isSkipping, requestSkip } from '../game/skip';
	import { stateBet } from 'state-shared';
	import { bookEventAmountToCurrencyString } from 'utils-shared/amount';

	import { getContext } from '../game/context';
	import { FEATURE_TITLES, tieBreakSide } from '../game/soulFeature';
	import SoulScales from './SoulScales.svelte';
	import SoulOrb from './SoulOrb.svelte';
	import AngelRig from './AngelRig.svelte';
	import DemonRig from './DemonRig.svelte';
	import type { OrbKind } from '../game/soulFeature';
	import { soulSfx } from '../game/soulSfx';

	// Teach as you go (change list item 9): the intro lists the souls the feature can produce
	const SOUL_LINES: Partial<Record<OrbKind, string>> = {
		BLUE: 'Holds a value',
		PURPLE: 'Buys time: +spins',
		GOLDEN: 'Opens locked cells',
		GREEN: 'Multiplies Blue Souls',
		BLACK: 'Banks every Blue Soul',
		PRISM: 'Multiplies the whole win',
	};
	const PRISM_FEATURES = ['PEARLY_GATES', 'RIVER_STYX', 'SIX_TO_HEAVEN', 'ETERNAL_SOUL_COLLECT'];
	const soulsOf = (feature: string): OrbKind[] =>
		feature === 'EARTH_BOUND'
			? ['BLUE']
			: [
					'BLUE',
					'PURPLE',
					...(feature === 'ETERNAL_SOUL_COLLECT' ? [] : (['GOLDEN'] as OrbKind[])), // every cell is open
					'GREEN',
					'BLACK',
					...(PRISM_FEATURES.includes(feature) ? (['PRISM'] as OrbKind[]) : []),
				];
	const SAMPLE: Record<string, { value?: number; spins?: number; opened?: number; mult?: number }> =
		{
			BLUE: { value: 500 },
			PURPLE: { spins: 2 },
			GOLDEN: { opened: 5 },
			GREEN: { mult: 3 },
			BLACK: { stored: 0 } as never,
			PRISM: { mult: 5 },
		};

	const context = getContext();

	type Panel =
		| {
				kind: 'intro' | 'upgrade';
				title: string;
				line: string;
				note?: string;
				souls?: OrbKind[]; // the intro teaches the souls this feature can produce
				angel?: boolean; // Heaven's features: the Angel presents the Golden Soul beside the title
				demon?: boolean; // Hell's feature: the Demon holds up hellfire on the other side
				titleArt?: string; // a painted title (asset key) in place of the title text
		  }
		| { kind: 'end'; prisms: number[]; capped: boolean }
		| { kind: 'card'; fading?: boolean; branch: SoulsChoiceBranch; judgement?: boolean }
		| { kind: 'scales'; outcome: 'heaven' | 'hell' | 'split' };
	let panel = $state<Panel | undefined>();
	const alpha = new Tween(0, { duration: 220 });
	const veil = new Tween(1, { duration: 220 }); // the dark backdrop alone (a miss fades it under the smoke)
	const amount = new Tween(0, { duration: 0, easing: cubicOut });
	let prismShown = $state(0);

	let skip: (() => void) | undefined;
	/** wait ms, or until the player taps */
	const hold = (ms: number) =>
		new Promise<void>((resolve) => {
			if (isSkipping()) return resolve(); // the player tapped to finish the round
			const t = setTimeout(done, ms);
			function done() {
				clearTimeout(t);
				skip = undefined;
				resolve();
			}
			skip = done;
		});
	const turbo = () => stateBet.isTurbo || isSkipping();

	// a panel (a feature's name, an upgrade, the end total) holds READ times longer than it did, so the
	// player can read it (Jessica, 2026-12-15); turbo still plays it short, and a tap still skips it
	const READ = 1.4;
	const show = async (p: Panel, ms: number) => {
		panel = p;
		await alpha.set(1);
		await hold(turbo() ? ms * 0.4 : ms * READ);
	};
	const hide = async () => {
		await alpha.set(0);
		panel = undefined;
	};

	// a panel that plays an animation and says when it is done (scales, smoke); a tap skips it
	let animationDone: (() => void) | undefined;
	const play = (p: Panel) =>
		new Promise<void>((resolve) => {
			const finish = () => {
				animationDone = undefined;
				skip = undefined;
				resolve();
			};
			animationDone = finish;
			skip = finish;
			panel = p;
		});
	const weigh = async (outcome: 'heaven' | 'hell' | 'split') => {
		await play({ kind: 'scales', outcome });
		await hold(turbo() ? 150 : 450);
	};

	// the mystery card (Jessica's yin-yang card back in a plain glowing outline): grows in and pulses,
	// then flips over to the picture of the feature it picked (the same picture as that feature's buy
	// card) and shows its side: a gold outline and a gold ring under it for Heaven, a red ring for Hell, a
	// rainbow outline over both rings for Six to Heaven. Earth Bound never turns over: it sinks away.
	const cardScale = new Tween(0.6, { duration: 300, easing: cubicOut });
	const cardAlpha = new Tween(1, { duration: 250 });
	const reveal = new Tween(0, { duration: 260, easing: cubicOut });
	const flip = new Tween(0, { duration: 0 }); // 0 = back up, 1 = turned over
	type SoulsChoiceBranch = SoulsChoiceFace;
	const showCard = async (branch: SoulsChoiceBranch, judgement = false) => {
		cardScale.set(0.6, { duration: 0 });
		cardAlpha.set(1, { duration: 0 });
		reveal.set(0, { duration: 0 });
		flip.set(0, { duration: 0 });
		panel = { kind: 'card', branch, judgement };
		soulSfx('card_flip');
		alpha.set(1);
		await cardScale.set(1);
		for (let i = 0; i < 2; i++) {
			await cardScale.set(1.08, { duration: turbo() ? 90 : 200 });
			await cardScale.set(1, { duration: turbo() ? 90 : 200 });
		}
		if (branch === 'earth_bound') return;
		soulSfx('card_flip');
		await flip.set(1, { duration: turbo() ? 220 : 480, easing: cubicOut });
		await reveal.set(1, { duration: turbo() ? 120 : 260 });
		await hold(turbo() ? 250 : 700); // a look at the picture before it bursts into the feature
	};

	context.eventEmitter.subscribeOnMount({
		soulsChoice: async (e) => {
			await showCard(e.branch, e.judgement);
			if (e.branch === 'earth_bound') {
				// the miss: the card sinks down to Earth and is gone; Earth Bound's intro follows
				cardAlpha.set(0, { duration: turbo() ? 250 : 600 });
				await cardScale.set(0.25, { duration: turbo() ? 250 : 600 });
				await hide();
				return;
			}
			// the card bursts into light, then the souls are weighed (Soul Link and Soul Tied go straight in)
			cardAlpha.set(0, { duration: 200 });
			await cardScale.set(1.6, { duration: 200 });
			if (e.branch === 'soul_link' || e.branch === 'soul_tied') {
				await hide();
				return;
			}
			await weigh(
				e.branch === 'pearly_gates' ? 'heaven' : e.branch === 'river_styx' ? 'hell' : 'split',
			);
			await hide();
		},
		featureIntro: async (e) => {
			// Soul Collect 3 comes about every 30 spins: its intro is a quick title, with no soul legend
			const quick = e.feature === 'SOUL_COLLECT_3';
			const side = e.tieBreak ? tieBreakSide(e.feature) : undefined;
			if (side) {
				alpha.set(1);
				await weigh(side);
			}
			await show(
				{
					kind: 'intro',
					title: FEATURE_TITLES[e.feature],
					line: `${e.spins} SPINS`,
					note: e.fullGrid
						? e.columns > 6
							? 'THE WHOLE GRID OPENS... AND A 7TH COLUMN!'
							: 'EVERY CELL IS OPEN'
						: e.earthOnly
							? 'ONLY THE EARTH ROW'
							: e.feature === 'PEARLY_GATES'
								? 'ALL OF HEAVEN OPENS'
								: e.feature === 'RIVER_STYX'
									? 'ALL OF HELL OPENS'
									: undefined,
					souls: quick ? [] : soulsOf(e.feature),
					angel: e.feature === 'PEARLY_GATES' || e.feature === 'SIX_TO_HEAVEN',
					demon: e.feature === 'RIVER_STYX',
				},
				quick ? 1100 : 4200,
			);
			await hide();
		},
		featureUpgrade: async (e) => {
			const side = e.tieBreak ? tieBreakSide(e.to) : undefined;
			if (side) {
				alpha.set(1);
				await weigh(side);
			}
			await show(
				{
					kind: 'upgrade',
					title: 'UPGRADE!',
					line: `${FEATURE_TITLES[e.to]}  +${e.addedSpins} SPINS`,
					note: e.fullGrid
						? e.columns > 6
							? 'THE WHOLE GRID OPENS... AND A 7TH COLUMN!'
							: 'EVERY CELL IS OPEN'
						: undefined,
				},
				1600,
			);
			await hide();
		},
		judgement: async (e) => {
			alpha.set(1);
			await show({ kind: 'upgrade', title: 'JUDGEMENT', line: 'HEAVEN OR HELL?' }, 900);
			await weigh(e.verdict === 'mercy' ? 'heaven' : 'hell');
			await show(
				e.verdict === 'mercy'
					? { kind: 'upgrade', title: 'MERCY', line: `+${e.addedSpins} SPINS` }
					: { kind: 'upgrade', title: 'DAMNATION', line: `BLUE SOULS ×${e.multiplier}` },
				1500,
			);
			await hide();
		},
		scalesJudgement: async (e) => {
			alpha.set(1);
			await show({ kind: 'upgrade', title: 'JUDGEMENT', line: 'THE SCALES TIP' }, turbo() ? 300 : 700);
			await weigh(e.side);
			await show(
				e.effect === 'blessing'
					? { kind: 'upgrade', title: 'BLESSING', line: 'WILDS FALL FROM HEAVEN', titleArt: 'moment.titleBlessing' }
					: { kind: 'upgrade', title: 'BURNING', line: 'THE ROYALS BURN', titleArt: 'moment.titleBurning' },
				turbo() ? 500 : 1200,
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
				await amount.set(Math.min(running, e.capped), { duration: turbo() ? 250 : 1000 });
			}
			if (!e.prisms.length) await hold(turbo() ? 300 : 800);
			await hold(turbo() ? 900 : 2200);
			await hide();
		},
	});

	const canvas = $derived(context.stateLayoutDerived.canvasSizes());
	const layout = $derived(context.stateLayoutDerived.mainLayout());
	const W = $derived(Math.min(layout.width, layout.height) * 0.9);
	const wide = $derived(context.stateLayoutDerived.layoutType() !== 'portrait');
</script>

{#if panel}
	<Container alpha={alpha.current}>
		<Rectangle
			width={canvas.width}
			height={canvas.height}
			backgroundColor={0x07040c}
			backgroundAlpha={0.72 * veil.current}
		/>
	</Container>
	<MainContainer>
		{#if panel.kind === 'intro' && panel.angel}
			<!-- the Angel claims the soul: beside the title on a wide screen, above it on a phone -->
			<AngelRig
				mode="claim"
				alpha={alpha.current}
				x={wide ? layout.width * 0.14 : layout.width / 2}
				y={wide ? layout.height * 0.86 : layout.height / 2 - W * 0.1}
				height={wide ? layout.height * 0.76 : layout.height * 0.36}
			/>
		{/if}
		{#if panel.kind === 'intro' && panel.demon}
			<!-- the Demon holds up hellfire: on Hell's side (right) on a wide screen, above the title on a phone -->
			<DemonRig
				mode="claim"
				alpha={alpha.current}
				x={wide ? layout.width * 0.86 : layout.width / 2}
				y={wide ? layout.height * 0.86 : layout.height / 2 - W * 0.1}
				height={wide ? layout.height * 0.76 : layout.height * 0.36}
			/>
		{/if}
		<!-- on a wide screen the panel sits in the space above the control bar, a little smaller -->
		<Container
			alpha={alpha.current}
			x={layout.width / 2}
			y={wide ? layout.height * 0.4 : layout.height / 2}
			scale={wide ? 0.88 : 1}
		>
			{#if panel.kind === 'card'}
				{@const CW = W * 0.34}
				{@const CH = CW * (998 / 640)}
				{@const b = panel.branch}
				{@const r = reveal.current}
				<Container scale={cardScale.current} alpha={cardAlpha.current}>
					<!-- the rings light under the card: Heaven gold, Hell red, both for Six to Heaven -->
					{#if r > 0.01 && (b === 'pearly_gates' || b === 'six_to_heaven')}
						<Sprite
							key="choice.ring.gold"
							anchor={0.5}
							x={b === 'six_to_heaven' ? -CW * 0.32 : 0}
							y={CH * 0.5}
							width={CW * 1.5 * (0.8 + 0.2 * r)}
							height={CW * 1.5 * (297 / 492) * (0.8 + 0.2 * r)}
							alpha={r}
							blendMode="add"
						/>
					{/if}
					{#if r > 0.01 && (b === 'river_styx' || b === 'six_to_heaven')}
						<Sprite
							key="choice.ring.red"
							anchor={0.5}
							x={b === 'six_to_heaven' ? CW * 0.32 : 0}
							y={CH * 0.5}
							width={CW * 1.5 * (0.8 + 0.2 * r)}
							height={CW * 1.5 * (284 / 492) * (0.8 + 0.2 * r)}
							alpha={r}
							blendMode="add"
						/>
					{/if}
					<!-- the plain outline while it waits, then its side's (Hell keeps the plain one, burning red) -->
					<Sprite
						key="choice.outline.plain"
						anchor={0.5}
						width={CW * 1.24}
						height={CH * 1.14}
						alpha={b === 'river_styx' ? 1 : 1 - r}
						tint={b === 'river_styx' && r > 0 ? 0xff6a3a : 0xffffff}
						blendMode="add"
					/>
					{#if r > 0.01 && b !== 'river_styx' && b !== 'earth_bound'}
						<Sprite
							key={b === 'six_to_heaven' ? 'choice.outline.rainbow' : 'choice.outline.gold'}
							anchor={0.5}
							width={CW * 1.42}
							height={CH * 1.22}
							alpha={r}
							blendMode="add"
						/>
					{/if}
					<!-- the card turns over about its upright middle: narrows to an edge, then widens on its face -->
					{@const f = flip.current}
					<Sprite
						key={f > 0.5 && b !== 'earth_bound' ? `choice.front.${b}` : 'choice.card'}
						anchor={0.5}
						width={CW * Math.max(0.02, Math.abs(Math.cos(Math.PI * f)))}
						height={CH * (1 + 0.06 * Math.sin(Math.PI * f))}
					/>
					{#if panel.judgement && r > 0.01}
						<!-- the Judgement badge: a gold balance on a dark seal, on the card's nameplate -->
						<Graphics
							y={CH * 0.395}
							alpha={r}
							draw={(g) => {
								const s = CW * 0.13;
								g.circle(0, 0, s).fill({ color: 0x1a1020, alpha: 0.92 }).stroke({ color: 0xe9c46a, width: s * 0.12 });
								g.moveTo(0, -s * 0.62).lineTo(0, s * 0.5).stroke({ color: 0xf5e3a3, width: s * 0.1 });
								g.moveTo(-s * 0.6, -s * 0.38).lineTo(s * 0.6, -s * 0.38).stroke({ color: 0xf5e3a3, width: s * 0.1 });
								g.moveTo(-s * 0.32, s * 0.5).lineTo(s * 0.32, s * 0.5).stroke({ color: 0xf5e3a3, width: s * 0.1 });
								for (const x of [-s * 0.6, s * 0.6]) {
									g.moveTo(x, -s * 0.38).lineTo(x - s * 0.22, s * 0.12).lineTo(x + s * 0.22, s * 0.12).closePath()
										.stroke({ color: 0xf5e3a3, width: s * 0.06 });
									g.arc(x, s * 0.12, s * 0.24, 0, Math.PI).fill({ color: 0xe9c46a });
								}
							}}
						/>
					{/if}
				</Container>
			{:else if panel.kind === 'scales'}
				{#key panel}
					<SoulScales
						outcome={panel.outcome}
						size={W * 0.75}
						turbo={turbo()}
						done={() => animationDone?.()}
					/>
				{/key}
			{:else if panel.kind === 'end'}
				<Text
					anchor={0.5}
					y={-W * 0.22}
					text="FEATURE WIN"
					style={{ fill: 0xf5e3a3, fontSize: W * 0.08, fontWeight: '900', fontFamily: TITLE_FONT }}
				/>
				<Text
					anchor={0.5}
					text={bookEventAmountToCurrencyString(Math.round(amount.current))}
					style={{
						fill: 0xffffff,
						fontSize: W * 0.12,
						fontWeight: '900',
						fontFamily: TEXT_FONT,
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
						style={{ fill: 0xff9ae6, fontSize: W * 0.06, fontWeight: '800', fontFamily: TEXT_FONT }}
					/>
				{/if}
				{#if panel.capped && prismShown === panel.prisms.length}
					<Text
						anchor={0.5}
						y={W * 0.24}
						text="MAX WIN"
						style={{ fill: 0xffcf6a, fontSize: W * 0.06, fontWeight: '900', fontFamily: TEXT_FONT }}
					/>
				{/if}
			{:else}
				{#if panel.titleArt}
					<Sprite key={panel.titleArt} anchor={{ x: 0.5, y: 1 }} y={-W * 0.0} width={W} height={W * 0.375} />
				{:else}
				<Text
					anchor={{ x: 0.5, y: 1 }}
					y={-W * 0.02}
					text={panel.title}
					style={{
						fill: 0xf5e3a3,
						fontSize: W * 0.09,
						fontWeight: '900',
						fontFamily: TEXT_FONT,
						align: 'center',
						wordWrap: true,
						wordWrapWidth: W,
					}}
				/>
				{/if}
				<Text
					anchor={0.5}
					y={W * 0.04}
					text={panel.line}
					style={{
						fill: 0xffffff,
						fontSize: W * 0.06,
						fontWeight: '800',
						fontFamily: TEXT_FONT,
						align: 'center',
						wordWrap: true,
						wordWrapWidth: W,
					}}
				/>
				{#if panel.note}
					<Text
						anchor={0.5}
						y={W * 0.13}
						text={panel.note}
						style={{ fill: 0x9fe0ff, fontSize: W * 0.04, fontWeight: '700', fontFamily: TEXT_FONT }}
					/>
				{/if}
				{#if panel.souls}
					{#each panel.souls as orb, i (i)}
						{@const col = i % 2}
						{@const row = Math.floor(i / 2)}
						<Container x={col ? W * 0.03 : -W * 0.47} y={W * 0.24 + row * W * 0.12} scale={W / 430}>
							<SoulOrb x={0} y={0} soul={{ orb, ...SAMPLE[orb] }} pulse={0} flat />
							<Text
								anchor={{ x: 0, y: 0.5 }}
								x={30}
								text={`${orb === 'PURPLE' ? 'HOURGLASS' : orb}\n${SOUL_LINES[orb]}`}
								style={{
									fill: 0xf5e3a3,
									fontSize: 15,
									fontWeight: '700',
									fontFamily: TEXT_FONT,
									lineHeight: 18,
								}}
							/>
						</Container>
					{/each}
				{/if}
			{/if}
		</Container>
	</MainContainer>
	<OnHotkey
		hotkey="Space"
		onpress={() => {
			requestSkip();
			skip?.();
		}}
	/>
	<!-- two quick taps, like the game's own tap to finish (game/skip.ts isDoubleTap); Space stays one press -->
	<OnPressFullScreen
		onpress={(e?: Parameters<typeof isDoubleTap>[0]) => {
			if (!isDoubleTap(e)) return;
			requestSkip();
			skip?.();
		}}
	/>
{/if}
