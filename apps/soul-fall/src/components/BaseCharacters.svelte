<script lang="ts" module>
	// A spin ended on exactly two Scatters: the near miss (bookEventHandlerMap.ts, finalWin)
	export type EmitterEventBaseCharacters =
		| { type: 'nearMiss' }
		// a cheer from one side or both (x3+ cascade multiplier, a wild's multiplier, a big win)
		| { type: 'characterCheer'; who: 'angel' | 'demon' | 'both'; big?: boolean }
		// the first Scatter of a round has landed: both start up for a moment
		| { type: 'characterAlert' }
		// the second Scatter: one of them takes the anticipation moment (the side holding more Scatters)
		| { type: 'characterAnticipation'; who: 'angel' | 'demon' }
		// a feature was won: the winning side smiles, the other sulks ('both': both smile)
		| { type: 'characterVerdict'; winner: 'angel' | 'demon' | 'both' }
		// River Styx: the Demon cracks her whip (DemonWhip.svelte, not drawn while the characters sit out features)
		| { type: 'demonCrack' };
</script>

<script lang="ts">
	// The Angel and the Demon watch the base game from beside the board, the way the gods watch in
	// Odin-style games: at rest they stand still (a small breath and blinks) and react to the Scatters.
	//   1st Scatter down: both start up for a moment (the 'land' pose), then settle
	//   2 Scatters down (stateGame.anticipation >= 2): both go tense - rise on raised, quivering wings,
	//     a soul / hellfire ready in hand, eyes kindling, leaning in toward the board
	//   the spin ends on two (nearMiss): the Angel's wings drop and he sighs, the Demon laughs
	//   wins and soul landings: the corresponding side reacts; major wins use the big-win pose
	//   one at a time (Jessica, 2026-12-15: "having both move at the same time takes away from the movements"):
	//     a reaction meant for both goes to one side (a big win to the side that won more, otherwise they take
	//     turns), the newest reaction takes the stage, and while one performs the other stands calmly
	//   in a feature they are gone: the board fills the screen and there is no room beside it
	//   (Jessica, 2026-12-10); they come back when the feature ends
	// Drawn after the board (Game.svelte), in front of its fog, which otherwise washes over them. They
	// never cover a symbol: on a wide screen they stand at either side, Heaven's Angel left and Hell's
	// Demon right; on a phone they stand above the board's top corners. Tune LAYOUT if that changes.
	import { MainContainer } from 'components-layout';
	import { Tween } from 'svelte/motion';
	import { cubicOut } from 'svelte/easing';
	import { BaseSprite, Container } from 'pixi-svelte';
	import { softGlow } from '../game/softGlow';

	import { getContext } from '../game/context';
	import { stateXstateDerived } from '../game/stateXstate';
	import AngelRig, { type AngelMode } from './AngelRig.svelte';
	import DemonRig, { type DemonMode } from './DemonRig.svelte';

	const context = getContext();
	const main = $derived(context.stateLayoutDerived.mainLayout());
	const portrait = $derived(context.stateLayoutDerived.layoutType() === 'portrait');
	// not on a phone or a near-square screen: the board takes the room, and the clouds and smoke cover the
	// background instead (ZoneFog.svelte; Jessica, 2026-12-15)
	const noRoom = $derived(['portrait', 'tablet'].includes(context.stateLayoutDerived.layoutType()));
	const hidden = $derived(
		noRoom || context.stateGame.introShowing || context.stateGame.featureActive,
	);

	// x, feet y and height, as shares of the main frame
	const LAYOUT = {
		wide: { angel: { x: 0.1, y: 0.97, h: 0.78 }, demon: { x: 0.9, y: 0.97, h: 0.78 } },
		phone: { angel: { x: 0.18, y: 0.3, h: 0.24 }, demon: { x: 0.82, y: 0.3, h: 0.24 } },
	};
	const place = (who: 'angel' | 'demon') => {
		const p = LAYOUT[portrait ? 'phone' : 'wide'][who];
		return { x: main.width * p.x, y: main.height * p.y, height: main.height * p.h };
	};

	// what they are doing
	let missUntil = $state(0);
	let settled = $state(false); // the round ended on two: stay calm until the next deal
	let now = $state(performance.now());
	$effect(() => {
		let frame = requestAnimationFrame(function tick(t) {
			now = t;
			frame = requestAnimationFrame(tick);
		});
		return () => cancelAnimationFrame(frame);
	});
	const level = $derived(context.stateGame.anticipation);
	$effect(() => {
		if (level < 2) {
			settled = false; // a new deal
			star = null;
		}
	});
	// the anticipation moment (Jessica, 2026-12-14): at the second Scatter one of them takes the stage.
	// The star steps toward the board and grows, a light swells behind them, they shout (the 'land' pose)
	// and then hold the tense pose, waiting for the third; the other fades back. Ends with the round, or
	// on the near miss.
	let star = $state<'angel' | 'demon' | null>(null);
	let starAt = $state(0);
	const starring = (who: 'angel' | 'demon') => star === who && level >= 2 && !settled;
	const focus = { angel: new Tween(0, { duration: 500, easing: cubicOut }), demon: new Tween(0, { duration: 500, easing: cubicOut }) };
	const back = { angel: new Tween(0, { duration: 500 }), demon: new Tween(0, { duration: 500 }) };
	$effect(() => {
		for (const who of ['angel', 'demon'] as const) {
			focus[who].set(starring(who) ? 1 : 0);
			back[who].set(star && star !== who && level >= 2 && !settled ? 1 : 0);
		}
	});
	// the first Scatter down is their first anticipation moment: both start up (the 'land' pose: wings
	// snap up, eyes blaze, a shout from him, a laugh from her), then settle; the second turns them tense
	let alertUntil = $state(0);
	let angelCheer = $state({ until: 0, big: false });
	let demonCheer = $state({ until: 0, big: false });
	let verdict = $state<{ winner: 'angel' | 'demon'; loser: boolean; until: number }>({ winner: 'angel', loser: false, until: 0 });
	const moodOf = (who: 'angel' | 'demon') =>
		now < verdict.until ? (verdict.winner === who ? 'happy' : verdict.loser ? 'sad' : undefined) : undefined;
	// whose turn it is when a moment is for both: they alternate
	let turn = $state<'angel' | 'demon'>('angel');
	const takeTurn = () => {
		const who = turn;
		turn = who === 'angel' ? 'demon' : 'angel';
		return who;
	};
	/** one side for a moment meant for both: the side that won more this round if it is clear, else turns */
	const oneOf = (who: 'angel' | 'demon' | 'both', big = false): 'angel' | 'demon' => {
		if (who !== 'both') return who;
		const { heavenWin, hellWin } = context.stateGame;
		if (big && heavenWin !== hellWin) return heavenWin > hellWin ? 'angel' : 'demon';
		return takeTurn();
	};
	let alertWho = $state<'angel' | 'demon'>('angel');
	context.eventEmitter.subscribeOnMount({
		characterCheer: (e) => {
			const cheer = { until: performance.now() + (e.big ? 4000 : 1100), big: !!e.big };
			const off = { until: 0, big: false };
			// the newest reaction takes the stage: the other side's stops
			const who = e.who === 'both' && now < verdict.until ? verdict.winner : oneOf(e.who, e.big);
			angelCheer = who === 'angel' ? cheer : off;
			demonCheer = who === 'demon' ? cheer : off;
		},
		characterVerdict: (e) => {
			// a feature for both (Soul Collect, Six to Heaven): one smiles, the other keeps a straight face
			verdict = { winner: oneOf(e.winner), loser: e.winner !== 'both', until: performance.now() + 4000 };
		},
		characterAnticipation: (e) => {
			star = e.who;
			starAt = performance.now();
		},
		characterAlert: () => {
			alertWho = takeTurn();
			alertUntil = performance.now() + 1100;
		},
		nearMiss: () => {
			settled = true;
			missUntil = performance.now() + 1500;
		},
	});
	// the shared moments, each played by one side: the near miss is the Demon's laugh; the tense wait is the
	// star's (the other stands back); the first Scatter's start-up goes to whoever's turn it is
	const baseOf = (who: 'angel' | 'demon'): AngelMode & DemonMode =>
		now < missUntil
			? who === 'demon'
				? 'miss'
				: 'idle'
			: level >= 2 && !settled
				? star === null || star === who
					? 'tense'
					: 'idle'
				: now < alertUntil && alertWho === who
					? 'land'
					: 'idle';
	// the star shouts as the moment starts, then holds the tense pose; otherwise a cheer (a win) plays
	// its pose, or the shared base mode
	const modeOf = (who: 'angel' | 'demon', cheer: { until: number; big?: boolean }) =>
		starring(who)
			? now - starAt < 1100
				? 'land'
				: 'tense'
			: now < cheer.until
				? cheer.big
					? 'bigWin'
					: 'land'
				: baseOf(who);
	const angelMode = $derived<AngelMode>(modeOf('angel', angelCheer));
	const demonMode = $derived<DemonMode>(modeOf('demon', demonCheer));

	// on stage: a step toward the board (the Angel stands left, the Demon right), 15% bigger; the other
	// fades back a little
	const STEP = { angel: 1, demon: -1 };
	// Never over the board (Jessica, 2026-12-14): on a wide screen each one fits the room between the
	// screen's edge and the open board (stateGame boardSpan; the camera keeps a lane free for them). Full
	// size while there is room; narrower room, smaller figure. HALF_W: half a figure's width (wing tip
	// to wing tip) as a share of its height. Eased, in step with the camera's glide.
	const HALF_W = 0.3;
	const GAP = 8; // px kept clear between a wing tip and the board
	const roomOf = (who: 'angel' | 'demon') => {
		const span = context.stateGameDerived.boardSpan();
		if (!span || portrait) return undefined;
		return Math.max(0, who === 'angel' ? span.left - GAP : main.width - span.right - GAP);
	};
	const fit = (who: 'angel' | 'demon') => {
		const p = place(who);
		const room = roomOf(who);
		if (room === undefined) return { x: p.x, height: p.height };
		const height = Math.min(p.height, room / (HALF_W * 2));
		const half = height * HALF_W;
		// from its own edge of the screen: as placed, but kept inside the room
		const fromEdge = Math.min(Math.max(who === 'angel' ? p.x : main.width - p.x, half), room - half);
		return { x: who === 'angel' ? fromEdge : main.width - fromEdge, height };
	};
	const fitX = { angel: new Tween(fit('angel').x, { duration: 700, easing: cubicOut }), demon: new Tween(fit('demon').x, { duration: 700, easing: cubicOut }) };
	const fitH = { angel: new Tween(fit('angel').height, { duration: 700, easing: cubicOut }), demon: new Tween(fit('demon').height, { duration: 700, easing: cubicOut }) };
	$effect(() => {
		for (const who of ['angel', 'demon'] as const) {
			const f = fit(who);
			fitX[who].set(f.x);
			fitH[who].set(f.height);
		}
	});
	const staged = (who: 'angel' | 'demon') => {
		const p = place(who);
		const f = focus[who].current;
		const b = back[who].current;
		const grow = 1 + 0.15 * f - 0.05 * b;
		const height = fitH[who].current * grow;
		// the step toward the board, only as far as the room allows
		const room = roomOf(who);
		const fromEdge = who === 'angel' ? fitX[who].current : main.width - fitX[who].current;
		const free = room === undefined ? main.width : Math.max(0, room - fromEdge - height * HALF_W);
		const step = Math.min(main.width * 0.035, free) * f;
		return { x: fitX[who].current + STEP[who] * step, y: p.y, height, f, b };
	};
	// the light behind the star: soft rings, warm gold for Heaven, ember red for Hell, pulsing
	const GLOW = { angel: 0xffe2a0, demon: 0xff4a1a };
	const pulse = $derived(0.85 + 0.15 * Math.sin(now / 160));

	// livelier while a spin plays, easing in and out (AngelRig / DemonRig: energy)
	// while one of them performs, the other stands calmly (no spin-time liveliness)
	const energy = new Tween(0, { duration: 600 });
	$effect(() => {
		energy.set(stateXstateDerived.isPlaying() ? 1 : 0);
	});
	const calm = {
		angel: new Tween(0, { duration: 400 }),
		demon: new Tween(0, { duration: 400 }),
	};
	$effect(() => {
		calm.angel.set(demonMode !== 'idle' && angelMode === 'idle' ? 1 : 0);
		calm.demon.set(angelMode !== 'idle' && demonMode === 'idle' ? 1 : 0);
	});

	const fade = new Tween(1, { duration: 400 });
	$effect(() => {
		fade.set(hidden ? 0 : 1);
	});
</script>

{#if fade.current > 0.01}
	<MainContainer>
		{#each ['angel', 'demon'] as const as who (who)}
			{@const st = staged(who)}
			{#if st.f > 0.01}
				<Container x={st.x} y={st.y - st.height * 0.5} alpha={fade.current * st.f * pulse}>
					<BaseSprite
						texture={softGlow()}
						anchor={0.5}
						width={st.height * 0.84}
						height={st.height * 0.84}
						tint={GLOW[who]}
						alpha={0.42}
						blendMode="add"
					/>
				</Container>
			{/if}
		{/each}
		{@const a = staged('angel')}
		{@const d = staged('demon')}
		<AngelRig
			mode={angelMode}
			mood={moodOf('angel')}
			energy={energy.current * (1 - calm.angel.current)}
			alpha={fade.current * (1 - 0.45 * a.b)}
			x={a.x}
			y={a.y}
			height={a.height}
		/>
		<DemonRig
			mode={demonMode}
			mood={moodOf('demon')}
			energy={energy.current * (1 - calm.demon.current)}
			alpha={fade.current * (1 - 0.45 * d.b)}
			x={d.x}
			y={d.y}
			height={d.height}
		/>
	</MainContainer>
{/if}
