<script lang="ts" module>
	export type EmitterEventCascadePlaque =
		| { type: 'cascadePlaqueReset' }
		| { type: 'cascadePlaqueUpdate'; multiplier: number };
</script>

<script lang="ts">
	// Cascade multiplier plaque, base game (front-end brief): the math's ladder is x1, x2, x3, x5, x8
	// (CASCADE_MULTS in math/soul/run.py), and it caps at x8.
	// Jessica's art (Dec 22 2026, art/fx/build_moment_fx.py): a strip with the five steps painted on it.
	// The step in play is lit and framed and the others are dimmed; the frame slides on as the
	// multiplier climbs, and at x8 the flaming x8 plaque bursts out over the last slot.
	// Placed above the rows in view on screen (stateGameDerived.cascadePlaqueLayout); on the portal
	// board the base game's camera keeps a band free for it.
	import { Container, Rectangle, Sprite } from 'pixi-svelte';
	import { Tween } from 'svelte/motion';
	import { backOut, cubicOut } from 'svelte/easing';

	import { getContext } from '../game/context';
	import { frameClock } from '../game/frameClock.svelte';
	import { CASCADE_H } from '../game/stateGame.svelte';

	const STEPS = [1, 2, 3, 5, 8];
	const MAX = 8;
	const context = getContext();

	// cascade_strip.webp is 1536 x 384 with the strip painted from 8% to 92% of its height; its five
	// slots, as fractions of the picture (measured on the file)
	const SLOT_X = [0.193, 0.344, 0.5, 0.653, 0.802];
	const SLOT_W = 0.132;
	const SLOT_Y = 0.531;
	const SLOT_H = 0.486;
	const H = CASCADE_H / 0.83;
	const W = H * 4;
	const step = (m: number) => STEPS.reduce((at, s, i) => (s <= m ? i : at), 0);
	const slotX = (i: number) => (SLOT_X[i] - 0.5) * W;
	const slotY = (SLOT_Y - 0.5) * H;
	const sw = SLOT_W * W;
	const sh = SLOT_H * H;

	let multiplier = $state(1);
	const pulse = new Tween(1, { duration: 260, easing: cubicOut });
	const frameX = new Tween(slotX(0), { duration: 300, easing: cubicOut });
	const maxIn = new Tween(0, { duration: 460, easing: backOut });

	const show = (m: number, animate: boolean) => {
		multiplier = m;
		frameX.set(slotX(step(m)), { duration: animate ? 300 : 0 });
		maxIn.set(m >= MAX ? 1 : 0, { duration: animate && m >= MAX ? 460 : 0 });
	};

	context.eventEmitter.subscribeOnMount({
		cascadePlaqueReset: () => show(1, false),
		cascadePlaqueUpdate: async (e) => {
			const up = e.multiplier > multiplier;
			show(e.multiplier, up);
			if (up) {
				await pulse.set(1.1, { duration: 120 });
				await pulse.set(1);
			}
		},
	});

	const at = $derived(context.stateGameDerived.cascadePlaqueLayout());
	// bigger on a phone held upright: the room above its board is 2.5 cells tall
	const size = $derived(context.stateLayoutDerived.layoutType() === 'portrait' ? 1.45 : 1);
	const current = $derived(step(multiplier));
	// the lit slot breathes; the x8 plaque's flames flicker a little
	const breath = $derived(0.5 + 0.5 * Math.sin(frameClock.now / 260));
	const flicker = $derived(
		1 + 0.02 * Math.sin(frameClock.now / 90) + 0.012 * Math.sin(frameClock.now / 37),
	);
</script>

{#if !context.stateGame.featureActive}
	<!-- upright on any board: the portal board turns it back -->
	<Container x={at.x} y={at.y} rotation={context.stateGameDerived.uprightTurn()}>
		<Container scale={size * pulse.current}>
			<Sprite key="cascade.strip" anchor={0.5} width={W} height={H} />
			<!-- every step but the one in play is dimmed -->
			{#each SLOT_X.keys() as i (i)}
				{#if i !== current}
					<Rectangle
						anchor={0.5}
						x={slotX(i)}
						y={slotY}
						width={sw}
						height={sh}
						borderRadius={sw * 0.2}
						backgroundColor={0x0b0612}
						backgroundAlpha={0.6}
					/>
				{/if}
			{/each}
			<!-- the step in play: a warm glow and a bright gold frame -->
			<Rectangle
				anchor={0.5}
				x={frameX.current}
				y={slotY}
				width={sw * 1.06}
				height={sh * 1.06}
				borderRadius={sw * 0.2}
				backgroundColor={0xffd36a}
				backgroundAlpha={0.08 + 0.08 * breath}
				borderColor={0xffe9a8}
				borderWidth={2}
				borderAlpha={0.7 + 0.3 * breath}
				alpha={1 - maxIn.current * 0.9}
			/>
			{#if maxIn.current > 0.01}
				<Sprite
					key="cascade.max"
					anchor={0.5}
					x={slotX(STEPS.length - 1)}
					y={slotY - H * 0.06}
					width={H * 1.35 * maxIn.current * flicker}
					height={H * 1.35 * maxIn.current * flicker}
				/>
			{/if}
		</Container>
	</Container>
{/if}
