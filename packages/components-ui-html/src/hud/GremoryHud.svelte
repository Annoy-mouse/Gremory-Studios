<script lang="ts">
	// Gremory Studios slot HUD. Reusable across titles: give it an adapter (engine or demo), a theme and the title's
	// game info. It is an HTML overlay that sits above the game canvas; only its controls take pointer events.
	import { onMount } from 'svelte';

	import type { HudAdapter, HudGameInfo, HudTheme, HudResume } from './types';
	import { resolveTheme, themeStyle, type HudThemeName } from './themes';
	import { gsap, dur, pressPop, countTo, prefersReducedMotion, fitText } from './motion';
	import HudIcon from './HudIcon.svelte';
	import PanelMenu from './PanelMenu.svelte';
	import PanelAutoplay from './PanelAutoplay.svelte';
	import PanelBet from './PanelBet.svelte';
	import PanelBonus from './PanelBonus.svelte';
	import PanelInfo from './PanelInfo.svelte';
	import PanelHistory from './PanelHistory.svelte';
	import PanelResume from './PanelResume.svelte';
	import gremoryCrest from './assets/gremory-crest.png';

	type Panel = 'menu' | 'autoplay' | 'bet' | 'bonus' | 'info' | 'history' | null;
	type Props = {
		adapter: HudAdapter;
		info?: HudGameInfo;
		theme?: HudThemeName | HudTheme;
		/** Space / Enter spins when no control has focus. Turn off if the game already binds the spacebar. */
		keyboardSpin?: boolean;
		/** open a panel on mount (Storybook / tests) */
		initialPanel?: Panel;
		/** image used as the spin button (any transparent PNG/SVG; it is tinted with the theme's glyph colour). Defaults to the Gremory crest. */
		crest?: string;
		/** spin button art: 'arrow' (graffiti arrow, matches the BONUS tag) or 'crest' (the crest image) */
		spinGlyph?: 'arrow' | 'crest';
		/** a round left open when the game reloaded: shows the Resume / Skip prompt until the player chooses */
		resume?: HudResume | null;
	};
	const { adapter, info, theme = 'gremory', keyboardSpin = true, initialPanel = null, crest = gremoryCrest, spinGlyph = 'arrow', resume = null }: Props = $props();

	const t = $derived(resolveTheme(theme));
	const caps = $derived(adapter.capabilities());
	const spinState = $derived(adapter.spinState());
	const idle = $derived(adapter.isIdle());
	const autoplay = $derived(adapter.autoplayRemaining());
	const autoRunning = $derived(autoplay !== 0);

	let panel = $state<Panel>(initialPanel);
	let opener = $state<HTMLElement | null>(null);
	const open = (p: Exclude<Panel, null>, e?: Event) => {
		opener = (e?.currentTarget as HTMLElement) ?? (document.activeElement as HTMLElement);
		panel = panel === p ? null : p;
		adapter.soundPress?.();
	};
	const close = () => (panel = null);

	// ---- bet stepping ----
	const options = $derived(adapter.betOptions());
	const betIndex = $derived.by(() => {
		const b = adapter.bet();
		const exact = options.findIndex((v) => Math.abs(v - b) < 1e-9);
		return exact >= 0 ? exact : options.findIndex((v) => v > b) - 1;
	});
	const canBet = $derived(idle && !autoRunning);
	// the active feature mode, if any (activate-type bonus such as Bonus Enhancer)
	const activeBonus = $derived(adapter.bonuses().find((b) => b.active && b.type === 'activate'));
	const tagWord = $derived(activeBonus ? 'OFF' : 'BONUS');
	const tagRotate = $derived(activeBonus ? '-8 6 -6' : '-9 6 -5 8 -6');
	const tagDy = $derived(activeBonus ? '0 -3 4' : '0 -3 4 -4 3');
	// a feature mode (e.g. Bonus Enhancer) makes each spin cost more: show the total, in yellow
	const costMult = $derived(adapter.spinCostMultiplier());
	const boosted = $derived(costMult > 1);
	const betWord = $derived(adapter.social?.() ? 'Play' : 'Bet');
	const betLabel = $derived(boosted ? `Total ${betWord.toLowerCase()}` : betWord);
	const shownBet = $derived(adapter.bet() * costMult);
	const stepBet = (d: 1 | -1, e: Event) => {
		const next = options[Math.max(0, Math.min(options.length - 1, betIndex + d))];
		if (next === undefined || !canBet) return;
		adapter.setBet(next);
		adapter.soundPress?.();
		pressPop(e.currentTarget as Element, 0.86);
		if (betValueEl) gsap.fromTo(betValueEl, { y: d > 0 ? 6 : -6, opacity: 0.4 }, { y: 0, opacity: 1, duration: dur(0.22), ease: 'power2.out' });
	};

	// ---- spin, with duplicate-press protection ----
	let lastPress = 0;
	const spinLabel = $derived(
		spinState === 'stop' || spinState === 'stop_disabled'
			? autoRunning
				? 'Stop autoplay'
				: 'Stop'
			: adapter.insufficientBalance()
				? 'Spin (balance too low)'
				: 'Spin',
	);
	const spinDisabled = $derived(spinState === 'spin_disabled' || spinState === 'stop_disabled');
	const pressSpin = () => {
		const now = performance.now();
		if (now - lastPress < 300 || spinDisabled) return;
		lastPress = now;
		if (spinBtn) pressPop(spinBtn, 0.9);
		if (spinBurst && idle && !prefersReducedMotion())
			gsap.fromTo(spinBurst, { scale: 0.9, opacity: 0.9 }, { scale: 1.65, opacity: 0, duration: 0.6, ease: 'power2.out' });
		if (autoRunning) adapter.stopAutoplay();
		else adapter.spin();
	};

	// ---- live announcements for screen readers ----
	let announce = $state('');
	let lastWin = 0;
	$effect(() => {
		const w = adapter.win();
		if (w > lastWin && w > 0) announce = `You won ${adapter.format(w)}`;
		lastWin = w;
	});
	let wasAuto = false;
	$effect(() => {
		if (wasAuto && !autoRunning) announce = 'Autoplay stopped';
		if (!wasAuto && autoRunning) announce = autoplay === Infinity ? 'Autoplay started' : `Autoplay started, ${autoplay} spins`;
		wasAuto = autoRunning;
	});

	// ---- animated win readout ----
	let shownWin = $state(0);
	let winTween: gsap.core.Tween | undefined;
	$effect(() => {
		const target = adapter.win();
		winTween?.kill();
		if (target <= 0) {
			shownWin = 0;
			return;
		}
		winTween = countTo(shownWin, target, (v) => (shownWin = v), Math.min(1.4, 0.4 + target / (adapter.bet() * 20 || 1)));
		if (winEl) gsap.fromTo(winEl, { scale: 1.12 }, { scale: 1, duration: dur(0.5), ease: 'back.out(2)' });
	});

	// ---- elements + animations ----
	let root: HTMLElement;
	let spinBtn: HTMLButtonElement;
	let spinIcon: SVGElement | HTMLElement;
	let betValueEl: HTMLElement;
	let winEl: HTMLElement;
	let ring: SVGCircleElement;
	let spinTween: gsap.core.Tween | undefined;
	let sheenTween: gsap.core.Tween | undefined;
	let spinBurst: HTMLElement;
	let spinSheen: HTMLElement;
	let spinFace: HTMLElement;
	let ghost1: HTMLElement | undefined;
	let ghost2: HTMLElement | undefined;
	let sprayEl: HTMLElement | undefined;
	let idleNudge: gsap.core.Tween | undefined;

	// spin animation
	//   press:   squash + wind back
	//   spin:    whip round, accelerating; two ghost copies trail behind (motion blur) and the arrowhead sprays paint
	//   landing: overshoot into place, stamp squash, paint-burst ring
	//   idle:    a small nudge every few seconds
	const TIP_ANGLE = 51; // where the arrowhead sits (degrees clockwise from 3 o'clock) when the arrow is upright
	const TIP_RADIUS = 0.26; // as a fraction of the button size
	let sprayTimer: ReturnType<typeof setInterval> | undefined;
	const setGhosts = (rotation: number, speed: number) => {
		const lag = 16 + speed * 18;
		if (ghost1) gsap.set(ghost1, { rotation: rotation - lag, opacity: 0.4 * speed });
		if (ghost2) gsap.set(ghost2, { rotation: rotation - lag * 2, opacity: 0.18 * speed });
	};
	const trackGhosts = () => {
		if (!spinIcon) return;
		setGhosts(Number(gsap.getProperty(spinIcon, 'rotation')) || 0, spinTween ? spinTween.timeScale() : 0);
	};
	const spray = () => {
		if (!sprayEl || !spinIcon || !spinBtn) return;
		// never pile up: skip while the tab is hidden (animations pause) or when enough paint is already in the air
		if (document.hidden || sprayEl.childElementCount > 24) return;
		const size = spinBtn.offsetWidth;
		const a = ((Number(gsap.getProperty(spinIcon, 'rotation')) || 0) + TIP_ANGLE) * (Math.PI / 180);
		const x = Math.cos(a) * size * TIP_RADIUS;
		const y = Math.sin(a) * size * TIP_RADIUS;
		for (let i = 0; i < 2; i++) {
			const dot = document.createElement('i');
			sprayEl.appendChild(dot);
			// fly outwards and slightly behind the direction of travel
			const out = a + (Math.random() - 0.5) * 0.9 - 0.35;
			const dist = size * (0.16 + Math.random() * 0.2);
			const sz = 2 + Math.random() * 3.5;
			gsap.fromTo(
				dot,
				{ x, y, width: sz, height: sz, opacity: 0.95, scale: 1 },
				{
					x: x + Math.cos(out) * dist,
					y: y + Math.sin(out) * dist,
					opacity: 0,
					scale: 0.3,
					duration: 0.45 + Math.random() * 0.25,
					ease: 'power2.out',
					onComplete: () => dot.remove(),
				},
			);
		}
	};

	$effect(() => {
		const playing = !idle;
		const turbo = adapter.turbo();
		if (!spinIcon) return;
		if (prefersReducedMotion()) return;
		const graffiti = spinGlyph !== 'crest';
		if (playing && !spinTween) {
			idleNudge?.kill();
			idleNudge = undefined;
			const period = turbo ? 0.38 : 0.62;
			gsap.killTweensOf(spinIcon);
			// squash + wind back, then spring back to shape while it accelerates
			gsap
				.timeline()
				.to(spinIcon, { rotation: '-=34', scaleX: 1.12, scaleY: 0.86, duration: 0.13, ease: 'power2.in' })
				.to(spinIcon, { scaleX: 1, scaleY: 1, duration: 0.25, ease: 'back.out(3)' }, '>');
			spinTween = gsap.to(spinIcon, { rotation: '+=360', duration: period, ease: 'none', repeat: -1, paused: true });
			gsap.delayedCall(0.13, () => {
				if (!spinTween) return;
				spinTween.timeScale(0.2).play();
				gsap.to(spinTween, { timeScale: 1, duration: 0.4, ease: 'power2.in' });
			});
			if (graffiti) {
				gsap.ticker.add(trackGhosts);
				clearInterval(sprayTimer);
				sprayTimer = setInterval(spray, turbo ? 30 : 45);
			}
			if (spinSheen) {
				gsap.to(spinSheen, { opacity: 1, duration: 0.2 });
				sheenTween = gsap.to(spinSheen, { rotation: '+=360', duration: period * 1.6, ease: 'none', repeat: -1 });
			}
		} else if (!playing && spinTween) {
			const t = spinTween;
			spinTween = undefined;
			t.kill();
			clearInterval(sprayTimer);
			sprayTimer = undefined;
			const r = Number(gsap.getProperty(spinIcon, 'rotation')) || 0;
			// overshoot into place on the next whole turn, then a stamp squash
			gsap
				.timeline({
					onComplete: () => {
						gsap.ticker.remove(trackGhosts);
						setGhosts(Number(gsap.getProperty(spinIcon, 'rotation')) || 0, 0);
					},
				})
				.to(spinIcon, { rotation: Math.ceil((r + 90) / 360) * 360, duration: 0.7, ease: 'back.out(1.8)' })
				.to(spinIcon, { scaleX: 1.14, scaleY: 0.88, duration: 0.08, ease: 'power2.out' }, 0.42)
				.to(spinIcon, { scaleX: 1, scaleY: 1, duration: 0.45, ease: 'elastic.out(1, 0.4)' }, 0.5);
			if (graffiti && spinBurst)
				gsap.fromTo(spinBurst, { scale: 0.85, opacity: 0.9 }, { scale: 1.5, opacity: 0, duration: 0.55, ease: 'power2.out', delay: 0.42 });
			if (spinFace) gsap.fromTo(spinFace, { scale: 0.94 }, { scale: 1, duration: 0.6, ease: 'elastic.out(1, 0.45)', delay: 0.42 });
			sheenTween?.kill();
			sheenTween = undefined;
			if (spinSheen) gsap.to(spinSheen, { opacity: 0, duration: 0.35 });
		}
		// idle nudge (graffiti arrow only): starts after the landing has finished
		if (graffiti && !playing && !idleNudge) {
			idleNudge = gsap.to(spinIcon, {
				keyframes: [
					{ rotation: '+=18', duration: 0.18, ease: 'power2.out' },
					{ rotation: '-=18', duration: 0.5, ease: 'elastic.out(1, 0.35)' },
				],
				repeat: -1,
				repeatDelay: 3.6,
				delay: 2.5,
			});
		}
	});

	// autoplay progress ring
	const RING = 2 * Math.PI * 21;
	$effect(() => {
		if (!ring) return;
		const total = adapter.autoplayTotal();
		const frac = !autoRunning ? 0 : autoplay === Infinity || !total ? 1 : autoplay / total;
		gsap.to(ring, { strokeDashoffset: RING * (1 - frac), duration: dur(0.4), ease: 'power2.out' });
	});

	// keyboard: Space / Enter spins when nothing interactive has focus and no panel is open
	const onWindowKey = (e: KeyboardEvent) => {
		if (!keyboardSpin || !caps.spacebar || panel) return;
		if (e.code !== 'Space' && e.code !== 'Enter') return;
		const el = document.activeElement as HTMLElement | null;
		if (el && el !== document.body && el.closest('button, input, select, textarea, a, [role="dialog"]')) return;
		e.preventDefault();
		if (!e.repeat) pressSpin();
	};

	onMount(() => {
		const ctx = gsap.context(() => {
			// clearProps: GSAP leaves `translate: none` and the end opacity inline, which undid the dock's
			// CSS centring (translate: -50% 0) and froze any opacity a game's theme gives the dock
			gsap.from(root.querySelector('.dock'), {
				y: 40,
				opacity: 0,
				duration: dur(0.5),
				ease: 'power3.out',
				clearProps: 'transform,translate,rotate,scale,opacity',
			});
		}, root);
		return () => {
			ctx.revert();
			spinTween?.kill();
			sheenTween?.kill();
			winTween?.kill();
			idleNudge?.kill();
			clearInterval(sprayTimer);
			gsap.ticker.remove(trackGhosts);
		};
	});
</script>

<svelte:window onkeydown={onWindowKey} />

<div class="hud" bind:this={root} style={themeStyle(t)} data-theme={t.name}>
	<div class="frame">
	<div class="sr" aria-live="polite" aria-atomic="true">{announce}</div>

	<div class="dock" role="toolbar" aria-label="Game controls">
		<!-- bonus -->
		{#if caps.buyBonus && adapter.bonuses().length}
			<!-- while a feature mode (e.g. Bonus Enhancer) is on, the tag reads OFF and switches it off -->
			<button
				type="button"
				class="bonus"
				class:off={!!activeBonus}
				aria-label={activeBonus ? `Turn off ${activeBonus.title}` : 'Bonus'}
				aria-haspopup={activeBonus ? undefined : 'dialog'}
				aria-expanded={activeBonus ? undefined : panel === 'bonus'}
				disabled={!idle || autoRunning}
				onclick={(e) => {
					if (activeBonus && adapter.deactivateBonus) {
						adapter.deactivateBonus(activeBonus.id);
						adapter.soundPress?.();
						pressPop(e.currentTarget as Element, 0.88);
					} else open('bonus', e);
				}}
			>
				<!-- graffiti-style tag: tilted, bouncing letters, dark outline, raised shadow, colour fill -->
				<svg class="tag" viewBox="0 0 168 56" aria-hidden="true">
					<defs>
						<linearGradient id="tag-fill-{t.name}" x1="0" y1="0" x2="0" y2="1">
							<stop offset="0" style="stop-color: color-mix(in srgb, var(--tag-color) 55%, #fff)" />
							<stop offset="0.5" style="stop-color: var(--tag-color)" />
							<stop offset="1" style="stop-color: color-mix(in srgb, var(--tag-color) 65%, #000)" />
						</linearGradient>
					</defs>
					{#each ['tag-shadow', 'tag-text', 'tag-shine'] as cls}
						<text
							class={cls}
							x={cls === 'tag-shadow' ? 86 : 84}
							y={cls === 'tag-shadow' ? 42 : 39}
							text-anchor="middle"
							rotate={tagRotate}
							dy={tagDy}
							fill={cls === 'tag-text' ? `url(#tag-fill-${t.name})` : undefined}>{tagWord}</text
						>
					{/each}
				</svg>
			</button>
		{/if}

		<!-- menu -->
		<button
			type="button"
			class="icon-btn menu"
			aria-label="Menu"
			aria-haspopup="dialog"
			aria-expanded={panel === 'menu'}
			onclick={(e) => open('menu', e)}
		>
			<HudIcon name="menu" size={24} />
		</button>

		<div class="info">
		<!-- readouts -->
		<div class="readout balance" class:low={adapter.insufficientBalance()}>
			<span class="r-label" id="hud-balance-label">Balance</span>
			<output class="r-value" aria-labelledby="hud-balance-label" use:fitText>{adapter.format(adapter.balance())}</output>
		</div>
		<div class="readout win" class:has-win={shownWin > 0}>
			<span class="r-label" id="hud-win-label">Win</span>
			<output class="r-value" aria-labelledby="hud-win-label" bind:this={winEl} use:fitText>{adapter.format(shownWin)}</output>
		</div>

		<!-- bet -->
		<div class="bet" class:boosted role="group" aria-label={betWord}>
			<button type="button" class="step" aria-label="Lower {betWord.toLowerCase()}" disabled={!canBet || betIndex <= 0} onclick={(e) => stepBet(-1, e)}>
				<HudIcon name="minus" size={18} />
			</button>
			<button
				type="button"
				class="bet-value"
				aria-label="{betLabel} {adapter.format(shownBet)}{boosted ? ` (${adapter.format(adapter.bet())} × ${costMult})` : ''}, choose {betWord.toLowerCase()}"
				aria-haspopup="dialog"
				aria-expanded={panel === 'bet'}
				disabled={!canBet}
				onclick={(e) => open('bet', e)}
			>
				<span class="r-label">{betLabel}</span>
				<span class="r-value" bind:this={betValueEl} use:fitText>{adapter.format(shownBet)}</span>
			</button>
			<button type="button" class="step" aria-label="Raise {betWord.toLowerCase()}" disabled={!canBet || betIndex >= options.length - 1} onclick={(e) => stepBet(1, e)}>
				<HudIcon name="plus" size={18} />
			</button>
		</div>

		</div>

		<!-- spin -->
		<div class="spin-slot">
			<button
				bind:this={spinBtn}
				type="button"
				class="spin"
				class:stopping={spinState.startsWith('stop')}
				class:low={adapter.insufficientBalance() && idle}
				class:graffiti={spinGlyph !== 'crest'}
				aria-label={spinLabel}
				aria-keyshortcuts={keyboardSpin && caps.spacebar ? 'Space' : undefined}
				disabled={spinDisabled}
				onclick={pressSpin}
			>
				<span class="spin-burst" aria-hidden="true" bind:this={spinBurst}></span>
				<span class="spin-ring" aria-hidden="true"></span>
				<span class="spin-sheen" aria-hidden="true" bind:this={spinSheen}></span>
				<span class="spin-face" aria-hidden="true" bind:this={spinFace}>
					{#if autoRunning}
						<span class="auto-count">{autoplay === Infinity ? '∞' : autoplay}</span>
					{/if}
				</span>
				{#if !autoRunning}
					{#if spinGlyph === 'crest'}
						<span class="spin-icon" aria-hidden="true" bind:this={spinIcon}><span class="crest" style="--crest: url({crest})"></span></span>
					{:else}
						<!-- graffiti arrow (same style as the BONUS tag), drawn once and reused by two motion-trail ghosts -->
						<svg class="g-defs" aria-hidden="true" width="0" height="0">
							<defs>
									<linearGradient id="spin-fill-{t.name}" x1="0" y1="0" x2="0" y2="1">
										<stop offset="0" style="stop-color: color-mix(in srgb, var(--hud-glyph-fill) 55%, #fff)" />
										<stop offset="0.5" style="stop-color: var(--hud-glyph-fill)" />
										<stop offset="1" style="stop-color: color-mix(in srgb, var(--hud-glyph-fill) 62%, #000)" />
									</linearGradient>
								</defs>
							<symbol id="garrow-{t.name}" viewBox="0 0 100 100" overflow="visible">
								<g transform="rotate(-8 50 50)">
									<g class="ga-shadow" transform="translate(2.6 3.4)">
										<path d="M32.4 64.8 A23 23 0 1 1 69.9 61.5" />
										<polygon points="63.4,72.8 81.1,66.2 60.3,54.2" />
									</g>
									<g class="ga-outline">
										<path d="M32.4 64.8 A23 23 0 1 1 69.9 61.5" />
										<polygon points="63.4,72.8 81.1,66.2 60.3,54.2" />
									</g>
									<g class="ga-fill" style="--fill: url(#spin-fill-{t.name})">
										<path d="M32.4 64.8 A23 23 0 1 1 69.9 61.5" />
										<polygon points="63.4,72.8 81.1,66.2 60.3,54.2" />
									</g>
									<path class="ga-shine" d="M33.5 59.5 A19 19 0 1 1 68.4 54.6" />
								</g>
							</symbol>
						</svg>
						<span class="ghost g2" aria-hidden="true" bind:this={ghost2}><svg viewBox="0 0 100 100" class="g-arrow"><use href="#garrow-{t.name}" /></svg></span>
						<span class="ghost g1" aria-hidden="true" bind:this={ghost1}><svg viewBox="0 0 100 100" class="g-arrow"><use href="#garrow-{t.name}" /></svg></span>
						<span class="spin-icon graffiti" aria-hidden="true" bind:this={spinIcon}><svg viewBox="0 0 100 100" class="g-arrow"><use href="#garrow-{t.name}" /></svg></span>
						<span class="spray" aria-hidden="true" bind:this={sprayEl}></span>
					{/if}
				{/if}
			</button>
		</div>

		<!-- autoplay -->
		{#if caps.autoplay}
			<button
				type="button"
				class="icon-btn round autoplay"
				class:running={autoRunning}
				aria-label={autoRunning ? `Autoplay running, ${autoplay === Infinity ? 'until stopped' : `${autoplay} spins left`}. Stop autoplay` : 'Autoplay settings'}
				aria-haspopup={autoRunning ? undefined : 'dialog'}
				aria-expanded={autoRunning ? undefined : panel === 'autoplay'}
				disabled={!autoRunning && !idle}
				onclick={(e) => (autoRunning ? adapter.stopAutoplay() : open('autoplay', e))}
			>
				<svg class="ring" viewBox="0 0 48 48" aria-hidden="true">
					<circle cx="24" cy="24" r="21" class="ring-track" />
					<circle bind:this={ring} cx="24" cy="24" r="21" class="ring-fill" stroke-dasharray={RING} stroke-dashoffset={RING} />
				</svg>
				<HudIcon name={autoRunning ? 'close' : 'autoplay'} size={22} />
			</button>
		{/if}

		<!-- turbo -->
		{#if caps.turbo}
			<button
				type="button"
				class="icon-btn round turbo"
				aria-label="Turbo"
				aria-pressed={adapter.turbo()}
				onclick={(e) => {
					adapter.setTurbo(!adapter.turbo());
					pressPop(e.currentTarget as Element, 0.85);
				}}
			>
				<HudIcon name="turbo" size={22} />
			</button>
		{/if}
	</div>

	{#if resume}
		<PanelResume {adapter} {resume} />
	{:else if panel === 'menu'}
		<PanelMenu {adapter} hasInfo={!!info} onclose={close} returnFocus={opener} onopen={(p) => (panel = p)} />
	{:else if panel === 'autoplay'}
		<PanelAutoplay {adapter} onclose={close} returnFocus={opener} />
	{:else if panel === 'bet'}
		<PanelBet {adapter} onclose={close} returnFocus={opener} />
	{:else if panel === 'bonus'}
		<PanelBonus {adapter} layout={t.bonusLayout ?? 'grid'} cardKind={t.bonusCard ?? 'tile'} onclose={close} returnFocus={opener} />
	{:else if panel === 'info' && info}
		<PanelInfo {adapter} {info} onclose={close} returnFocus={opener} />
	{:else if panel === 'history'}
		<PanelHistory {adapter} onclose={close} returnFocus={opener} />
	{/if}
	</div>
</div>

<style>
	.frame {
		position: absolute;
		inset: 0;
		/* geometry: every size derives from these (set inside the container so container queries can change them) */
		--hud-bar-h: 78px;
		--hud-ctl: 50px;
		--hud-spin: 106px;
		--hud-gap: 12px;
		--hud-dock-w: min(1140px, calc(100% - 24px));
		/* how far the spin button pokes out below the bar */
		--hud-lift: max(0px, calc((var(--hud-spin) - var(--hud-bar-h)) / 2));
		--hud-safe-b: env(safe-area-inset-bottom, 0px);
		--hud-safe-t: env(safe-area-inset-top, 0px);
	}
	.hud {
		position: absolute;
		inset: 0;
		z-index: 40;
		pointer-events: none;
		container: hud / inline-size;
		color: var(--hud-text);
		font-family: var(--hud-font, 'proxima-nova', 'Segoe UI', system-ui, -apple-system, sans-serif);
		-webkit-font-smoothing: antialiased;
		-webkit-tap-highlight-color: transparent;
	}
	.hud :global(button) {
		font-family: inherit;
	}
	.hud :global(:focus-visible) {
		outline: 3px solid var(--hud-accent);
		outline-offset: 3px;
	}

	/* ---------- dock ---------- */
	.dock {
		position: absolute;
		left: 50%;
		bottom: calc(var(--hud-gap) + var(--hud-lift) + var(--hud-safe-b));
		translate: -50% 0;
		width: var(--hud-dock-w);
		height: var(--hud-bar-h);
		box-sizing: border-box;
		display: grid;
		grid-template-columns: auto auto minmax(110px, max-content) minmax(110px, max-content) minmax(0, 1fr) auto var(--hud-spin) auto auto;
		grid-template-areas: 'bonus menu bal win . bet spin autoplay turbo';
		align-items: center;
		column-gap: 12px;
		padding: 0 12px;
		border-radius: 22px;
		background: var(--hud-surface);
		backdrop-filter: blur(16px) saturate(1.3);
		-webkit-backdrop-filter: blur(16px) saturate(1.3);
		border: 1px solid color-mix(in srgb, var(--hud-neon) 45%, transparent);
		box-shadow:
			0 18px 40px rgba(0, 0, 0, 0.5),
			0 0 0 1px color-mix(in srgb, var(--hud-neon) 18%, transparent),
			0 0 28px color-mix(in srgb, var(--hud-neon) 32%, transparent),
			0 0 70px color-mix(in srgb, var(--hud-neon) 16%, transparent),
			inset 0 0 22px color-mix(in srgb, var(--hud-neon) 10%, transparent),
			inset 0 1px 0 rgba(255, 255, 255, 0.07);
		pointer-events: auto;
	}
	/* neon tube along the top edge */
	.dock::after {
		content: '';
		position: absolute;
		left: 22px;
		right: 22px;
		top: -1px;
		height: 2px;
		border-radius: 2px;
		background: linear-gradient(90deg, transparent, var(--hud-neon) 18%, color-mix(in srgb, var(--hud-neon) 60%, #fff) 50%, var(--hud-neon) 82%, transparent);
		box-shadow: 0 0 8px var(--hud-neon), 0 0 18px color-mix(in srgb, var(--hud-neon) 60%, transparent);
		pointer-events: none;
		z-index: 1;
	}

	button {
		-webkit-user-select: none;
		user-select: none;
		touch-action: manipulation;
	}
	button:disabled {
		cursor: not-allowed;
	}

	/* ---------- bonus: just the word, graffiti style ---------- */
	.bonus {
		grid-area: bonus;
		position: relative;
		height: calc(var(--hud-ctl) + 10px);
		width: 142px;
		margin: 0 -4px;
		padding: 0;
		border: 0;
		background: none;
		cursor: pointer;
		filter: drop-shadow(0 0 5px color-mix(in srgb, var(--hud-neon) 75%, transparent))
			drop-shadow(0 0 14px color-mix(in srgb, var(--hud-neon) 35%, transparent));
		transition:
			transform 0.2s cubic-bezier(0.34, 1.56, 0.64, 1),
			filter 0.2s;
	}
	.bonus:hover:not(:disabled) {
		transform: rotate(-3deg) scale(1.06);
		filter: drop-shadow(0 0 8px var(--hud-neon)) drop-shadow(0 0 20px color-mix(in srgb, var(--hud-neon) 55%, transparent));
	}
	.bonus:active:not(:disabled) {
		transform: rotate(2deg) scale(0.94);
	}
	.bonus:disabled {
		filter: grayscale(0.85) brightness(0.55);
	}
	.bonus {
		--tag-color: var(--hud-accent);
	}
	.bonus.off {
		--tag-color: #ffc83d;
		filter: drop-shadow(0 0 6px rgba(255, 200, 61, 0.75)) drop-shadow(0 0 16px rgba(255, 200, 61, 0.35));
	}
	.bonus.off .tag text {
		font-size: 38px;
	}
	.tag {
		display: block;
		width: 100%;
		height: 100%;
		overflow: visible;
	}
	.tag text {
		font-family: 'Arial Black', 'Arial Rounded MT Bold', Impact, 'Segoe UI Black', system-ui, sans-serif;
		font-size: 33px;
		font-weight: 900;
		/* open enough that the thick outlines of neighbouring letters don't run into each other */
		letter-spacing: 2.5px;
		paint-order: stroke fill;
		stroke-linejoin: round;
	}
	.tag-shadow {
		fill: #050407;
		stroke: #050407;
		stroke-width: 6px;
	}
	.tag-text {
		stroke: #0c0a10;
		stroke-width: 5px;
	}
	/* a thin bright edge along the top of each letter */
	.tag-shine {
		fill: none;
		stroke: rgba(255, 255, 255, 0.55);
		stroke-width: 1px;
		transform: translate(-0.6px, -0.8px);
	}

	/* ---------- icon buttons ---------- */
	.icon-btn {
		position: relative;
		display: grid;
		place-items: center;
		width: var(--hud-ctl);
		height: var(--hud-ctl);
		padding: 0;
		border: 1px solid var(--hud-line);
		border-radius: 14px;
		background: rgba(255, 255, 255, 0.06);
		color: var(--hud-text);
		cursor: pointer;
		transition: background 0.15s, color 0.15s, border-color 0.15s;
	}
	.icon-btn:hover:not(:disabled) {
		background: rgba(255, 255, 255, 0.12);
	}
	.icon-btn:disabled {
		opacity: 0.4;
	}
	.icon-btn.round {
		border-radius: 50%;
	}
	.menu {
		grid-area: menu;
	}
	.menu[aria-expanded='true'] {
		background: var(--hud-accent-soft);
		border-color: var(--hud-accent);
	}
	.autoplay {
		grid-area: autoplay;
	}
	.turbo {
		grid-area: turbo;
	}
	.turbo[aria-pressed='true'] {
		background: var(--hud-accent);
		border-color: var(--hud-accent);
		color: var(--hud-accent-ink);
		box-shadow: 0 0 0 1px var(--hud-neon), 0 0 14px var(--hud-neon), 0 0 30px color-mix(in srgb, var(--hud-neon) 50%, transparent);
	}
	.ring {
		position: absolute;
		inset: -3px;
		width: calc(100% + 6px);
		height: calc(100% + 6px);
		rotate: -90deg;
		pointer-events: none;
	}
	.ring-track {
		fill: none;
		stroke: transparent;
		stroke-width: 3;
	}
	.ring-fill {
		fill: none;
		stroke: var(--hud-neon);
		filter: drop-shadow(0 0 4px var(--hud-neon));
		stroke-width: 3;
		stroke-linecap: round;
	}
	.autoplay.running {
		border-color: transparent;
		background: var(--hud-accent-soft);
	}

	/* readouts + bet: part of the dock grid on wide screens, their own row on phones */
	.info {
		display: contents;
	}

	/* ---------- readouts ---------- */
	.readout {
		display: flex;
		flex-direction: column;
		justify-content: center;
		gap: 3px;
		min-width: 0;
		padding: 0 18px 0 16px;
		border-left: 1px solid var(--hud-line);
	}
	.balance {
		grid-area: bal;
	}
	.win {
		grid-area: win;
	}
	.r-label {
		font-size: 12px;
		font-weight: 800;
		letter-spacing: 0.14em;
		line-height: 1;
		text-transform: uppercase;
		color: var(--hud-muted);
	}
	.r-value {
		display: block;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-size: clamp(17px, 1.9cqi, 23px);
		font-weight: 800;
		line-height: 1.1;
		font-variant-numeric: tabular-nums;
		letter-spacing: 0.01em;
		transform-origin: left center;
	}
	.balance.low .r-value {
		color: var(--hud-danger);
	}
	.win.has-win .r-value {
		color: var(--hud-accent);
		text-shadow: 0 0 10px var(--hud-neon), 0 0 22px color-mix(in srgb, var(--hud-neon) 50%, transparent);
	}

	/* ---------- bet ---------- */
	.bet {
		grid-area: bet;
		display: flex;
		align-items: center;
		gap: 4px;
		height: calc(var(--hud-ctl) + 6px);
		padding: 0 4px;
		border-radius: 16px;
		background: rgba(0, 0, 0, 0.35);
		border: 1px solid var(--hud-line);
	}
	/* feature mode active: yellow pod showing the total cost per spin */
	.bet.boosted {
		--boost: #ffc83d;
		border-color: var(--boost);
		background: color-mix(in srgb, var(--boost) 14%, rgba(0, 0, 0, 0.45));
		box-shadow:
			0 0 0 1px color-mix(in srgb, var(--boost) 40%, transparent),
			0 0 18px color-mix(in srgb, var(--boost) 45%, transparent);
	}
	.bet.boosted .r-label,
	.bet.boosted .r-value {
		color: var(--boost);
	}
	.bet.boosted .r-value {
		text-shadow: 0 0 10px color-mix(in srgb, var(--boost) 55%, transparent);
	}
	.bet.boosted .step {
		background: color-mix(in srgb, var(--boost) 22%, transparent);
		color: var(--boost);
	}

	.step {
		display: grid;
		place-items: center;
		width: 40px;
		height: 40px;
		padding: 0;
		border: 0;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.08);
		color: var(--hud-text);
		cursor: pointer;
		flex: none;
	}
	.step:hover:not(:disabled) {
		background: rgba(255, 255, 255, 0.16);
	}
	.step:disabled {
		opacity: 0.3;
	}
	.bet-value {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 3px;
		min-width: 104px;
		height: 100%;
		padding: 0 6px;
		border: 0;
		border-radius: 10px;
		background: none;
		color: var(--hud-text);
		cursor: pointer;
	}
	.bet-value .r-value {
		transform-origin: center;
	}
	.bet-value:disabled {
		cursor: default;
	}
	.bet-value:disabled .r-value {
		opacity: 0.7;
	}

	/* ---------- spin: breaks out of the bar evenly above and below ---------- */
	.spin-slot {
		grid-area: spin;
		position: relative;
		z-index: 2; /* above the dock's neon edge line */
		width: var(--hud-spin);
		height: 100%;
	}
	.spin {
		position: absolute;
		left: 50%;
		top: 50%;
		width: var(--hud-spin);
		height: var(--hud-spin);
		translate: -50% -50%;
		padding: 0;
		border: 0;
		border-radius: 50%;
		background: none;
		color: var(--hud-accent-ink);
		cursor: pointer;
	}
	/* no bezel: the pentagram's own ring is the button's edge */
	.spin-ring {
		display: none;
	}
	.spin-burst {
		position: absolute;
		inset: 0;
		border-radius: 50%;
		border: 3px solid var(--hud-neon);
		box-shadow: 0 0 16px var(--hud-neon), inset 0 0 16px color-mix(in srgb, var(--hud-neon) 60%, transparent);
		opacity: 0;
		pointer-events: none;
	}
	/* a band of light that sweeps round the pentagram's ring while a round plays */
	.spin-sheen {
		position: absolute;
		inset: 0;
		z-index: 1;
		border-radius: 50%;
		background: conic-gradient(from 0deg, transparent 0deg, rgba(255, 255, 255, 0) 250deg, rgba(255, 255, 255, 0.95) 320deg, transparent 360deg);
		-webkit-mask: radial-gradient(circle, transparent calc(50% - 7px), #000 calc(50% - 6px), #000 calc(50% - 2px), transparent calc(50% - 1px));
		mask: radial-gradient(circle, transparent calc(50% - 7px), #000 calc(50% - 6px), #000 calc(50% - 2px), transparent calc(50% - 1px));
		opacity: 0;
		pointer-events: none;
		mix-blend-mode: screen;
	}
	/* the theme colour behind the pentagram: a deep disc with a neon bloom */
	.spin-face {
		position: absolute;
		inset: 5%;
		display: grid;
		place-items: center;
		border-radius: 50%;
		background: radial-gradient(
			circle at 50% 42%,
			color-mix(in srgb, var(--hud-accent) 92%, #000) 0%,
			color-mix(in srgb, var(--hud-accent) 74%, #000) 60%,
			color-mix(in srgb, var(--hud-accent) 52%, #000) 100%
		);
		color: var(--hud-text);
		box-shadow:
			0 0 16px color-mix(in srgb, var(--hud-neon) 55%, transparent),
			0 0 40px color-mix(in srgb, var(--hud-neon) 28%, transparent),
			inset 0 0 18px color-mix(in srgb, var(--hud-accent) 45%, transparent);
	}
	.spin:not(:disabled):not(.stopping) .spin-face {
		animation: spin-breathe 3.2s ease-in-out infinite;
	}
	@keyframes spin-breathe {
		0%,
		100% {
			box-shadow:
				0 0 12px color-mix(in srgb, var(--hud-neon) 45%, transparent),
				0 0 30px color-mix(in srgb, var(--hud-neon) 22%, transparent),
				inset 0 0 16px color-mix(in srgb, var(--hud-accent) 40%, transparent);
		}
		50% {
			box-shadow:
				0 0 22px color-mix(in srgb, var(--hud-neon) 70%, transparent),
				0 0 56px color-mix(in srgb, var(--hud-neon) 38%, transparent),
				inset 0 0 22px color-mix(in srgb, var(--hud-accent) 60%, transparent);
		}
	}
	/* mid-round the colour burns brightest */
	.spin.stopping .spin-face {
		box-shadow:
			0 0 26px var(--hud-neon),
			0 0 64px color-mix(in srgb, var(--hud-neon) 50%, transparent),
			inset 0 0 26px color-mix(in srgb, var(--hud-accent) 70%, transparent);
	}
	/* the pentagram itself, filling the whole button */
	.spin-icon {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		color: var(--hud-glyph);
		filter: drop-shadow(0 0 1.5px rgba(0, 0, 0, 0.95)) drop-shadow(0 0 2px rgba(0, 0, 0, 0.6))
			drop-shadow(0 0 5px color-mix(in srgb, currentColor 55%, transparent));
		transition: color 0.18s ease;
		pointer-events: none;
	}
	/* ---------- graffiti arrow ---------- */
	.spin.graffiti {
		--hud-glyph-fill: var(--hud-glyph);
	}
	.spin.graffiti:active:not(:disabled),
	.spin.graffiti.stopping {
		--hud-glyph-fill: var(--hud-glyph-active);
	}
	/* dark face so the coloured arrow pops, like the tag on the dock */
	.spin.graffiti .spin-face {
		background: radial-gradient(circle at 50% 35%, #26222e 0%, #121016 60%, #060509 100%);
	}
	.spin-icon.graffiti {
		filter: drop-shadow(0 0 6px color-mix(in srgb, var(--hud-neon) 45%, transparent));
	}
	.g-arrow {
		width: 100%;
		height: 100%;
		overflow: visible;
	}
	.g-arrow path,
	.g-arrow polygon {
		fill: none;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.ga-shadow path {
		stroke: #050407;
		stroke-width: 19px;
	}
	.ga-shadow polygon {
		fill: #050407;
		stroke: #050407;
		stroke-width: 8px;
	}
	.ga-outline path {
		stroke: #0c0a10;
		stroke-width: 18px;
	}
	.ga-outline polygon {
		fill: #0c0a10;
		stroke: #0c0a10;
		stroke-width: 7px;
	}
	.ga-fill path {
		stroke: var(--fill);
		stroke-width: 11px;
	}
	.ga-fill polygon {
		fill: var(--fill);
		stroke: var(--fill);
		stroke-width: 1px;
	}
	.ga-shine {
		stroke: rgba(255, 255, 255, 0.6) !important;
		stroke-width: 1.6px !important;
	}

	.g-defs {
		position: absolute;
		width: 0;
		height: 0;
		overflow: hidden;
	}
	/* motion-trail ghosts: hidden at rest, faded copies trailing the arrow while it spins */
	.ghost {
		position: absolute;
		inset: 0;
		opacity: 0;
		pointer-events: none;
		filter: blur(1.2px);
	}
	.ghost.g2 {
		filter: blur(2.2px);
	}
	/* paint spray from the arrowhead */
	.spray {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0;
		height: 0;
		overflow: visible;
		pointer-events: none;
	}
	.spray :global(i) {
		position: absolute;
		left: 0;
		top: 0;
		margin: -2px 0 0 -2px;
		border-radius: 50%;
		background: var(--hud-glyph);
		box-shadow: 0 0 6px var(--hud-glyph);
	}

	/* the crest image, tinted with the glyph colour (the image is used as a mask) */
	.crest {
		display: block;
		width: 100%;
		height: 100%;
		background: currentColor;
		-webkit-mask: var(--crest) center / contain no-repeat;
		mask: var(--crest) center / contain no-repeat;
	}
	/* pressed or mid-round: the crest lights up in its active colour */
	.spin:active:not(:disabled) .spin-icon,
	.spin.stopping .spin-icon {
		color: var(--hud-glyph-active);
	}
	.spin:hover:not(:disabled) .spin-face {
		filter: brightness(1.12);
	}
	/* stopping not allowed right now */
	.spin.stopping:disabled .spin-face,
	.spin.stopping:disabled .spin-icon {
		filter: brightness(0.7);
	}
	.spin:disabled {
		cursor: not-allowed;
	}
	.spin:not(.stopping):disabled .spin-face,
	.spin:not(.stopping):disabled .spin-icon {
		filter: grayscale(0.85) brightness(0.6);
	}
	.spin.low:disabled .spin-face {
		box-shadow: 0 0 0 3px var(--hud-danger);
	}
	.auto-count {
		font-size: 26px;
		font-weight: 900;
		font-variant-numeric: tabular-nums;
		line-height: 1;
	}

	/* ---------- tablet ---------- */
	@container hud (max-width: 899px) {
		.frame {
			--hud-spin: 96px;
		}
		.dock {
			column-gap: 8px;
			padding: 0 10px;
		}
		.bonus {
			width: 124px;
		}
		.readout {
			padding-left: 10px;
		}
		.bet-value {
			min-width: 92px;
		}
	}

	/* ---------- phones (portrait): two rows ---------- */
	@container hud (max-width: 599px) {
		.frame {
			--hud-bar-h: 156px;
			--hud-spin: 88px;
			--hud-ctl: 50px;
			--hud-gap: 8px;
			--hud-dock-w: calc(100% - 16px);
		}
		.dock {
			grid-template-columns: minmax(0, 1fr) auto var(--hud-spin) auto minmax(0, 1fr);
			grid-template-rows: 56px 1fr;
			grid-template-areas:
				'info info info info info'
				'menu autoplay spin turbo bonus';
			column-gap: 8px;
			row-gap: 0;
			padding: 6px 10px 8px;
			border-radius: 20px;
		}
		.readout {
			padding-left: 0;
			border-left: 0;
		}
		.win {
			padding-left: 10px;
			border-left: 1px solid var(--hud-line);
		}
		.r-value {
			font-size: clamp(13px, 4.2cqi, 16px);
		}
		.bet {
			height: 44px;
		}
		.bet {
			gap: 2px;
			padding: 0 3px;
		}
		.bet-value {
			min-width: 0;
			width: 70px;
			padding: 0 2px;
		}
		.step {
			width: 30px;
			height: 30px;
		}
		.win {
			padding-right: 4px;
		}
		.balance {
			padding-right: 4px;
		}
		.menu {
			justify-self: start;
		}
		.info {
			grid-area: info;
			display: grid;
			grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr) auto;
			align-items: center;
			column-gap: 10px;
			min-width: 0;
		}
		.balance,
		.win,
		.bet {
			grid-area: auto;
		}
		/* phones: the tag shrinks to fit its slot */
		.bonus {
			width: 58px;
			height: var(--hud-ctl);
			margin: 0;
		}
		.bonus {
			justify-self: end;
		}
		.autoplay {
			justify-self: end;
			margin-right: 6px;
		}
		.turbo {
			justify-self: start;
			margin-left: 6px;
		}
		.spin-slot {
			align-self: stretch;
		}
		.dock::before {
			content: '';
			position: absolute;
			left: 12px;
			right: 12px;
			top: 62px;
			height: 1px;
			background: var(--hud-line);
		}
	}
	@container hud (max-width: 359px) {
		.step {
			width: 28px;
			height: 28px;
		}
		.bet-value {
			min-width: 64px;
		}
	}

	/* ---------- short landscape screens (phones on their side) ---------- */
	@media (max-height: 500px) and (orientation: landscape) {
		.frame {
			--hud-bar-h: 62px;
			--hud-ctl: 44px;
			--hud-spin: 82px;
			--hud-gap: 8px;
		}
		.r-value {
			font-size: 15px;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.bonus,
		.icon-btn {
			transition: none;
		}

		.spin .spin-face {
			animation: none !important;
		}
	}

	.sr {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip: rect(0 0 0 0);
		white-space: nowrap;
	}
</style>
