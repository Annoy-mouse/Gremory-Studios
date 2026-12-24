<script lang="ts">
	// Gremory Studios slot HUD. Reusable across titles: give it an adapter (engine or demo), a theme and the title's
	// game info. It is an HTML overlay that sits above the game canvas; only its controls take pointer events.
	import { onMount, untrack } from 'svelte';

	import type { HudAdapter, HudGameInfo, HudTheme, HudResume, HudReplay, HudMessage } from './types';
	import { resolveTheme, themeStyle, type HudThemeName } from './themes';
	import { gsap, dur, pressPop, countTo, prefersReducedMotion, fitText } from './motion';
	import PanelMenu from './PanelMenu.svelte';
	import PanelAutoplay from './PanelAutoplay.svelte';
	import { socialize } from './social';
	import PanelBet from './PanelBet.svelte';
	import PanelBonus from './PanelBonus.svelte';
	import PanelInfo from './PanelInfo.svelte';
	import PanelResume from './PanelResume.svelte';
	import PanelMessage from './PanelMessage.svelte';
	import PanelReplay from './PanelReplay.svelte';
	// the BONUS button's picture: the studio's crowned, horned G and its two wings (separate, so they can beat)
	import markArt from './assets/bonus-mark.webp';
	import wingL from './assets/bonus-wing-l.webp';
	import wingR from './assets/bonus-wing-r.webp';

	type Panel = 'menu' | 'autoplay' | 'bet' | 'bonus' | 'info' | 'history' | null;
	type Props = {
		adapter: HudAdapter;
		info?: HudGameInfo;
		theme?: HudThemeName | HudTheme;
		/** Space / Enter spins when no control has focus. Turn off if the game already binds the spacebar. */
		keyboardSpin?: boolean;
		/** open a panel on mount (Storybook / tests) */
		initialPanel?: Panel;
		/** a round left open when the game reloaded: shows the Resume / Skip prompt until the player chooses */
		resume?: HudResume | null;
		/** a replay on screen (Stake replay link / History): the HUD switches to replay mode */
		replay?: HudReplay | null;
		/** a server message the player must see (shown over everything until its button is pressed) */
		message?: HudMessage | null;
	};
	const { adapter, info, theme = 'gremory', keyboardSpin = true, initialPanel = null, resume = null, replay = null, message = null }: Props = $props();

	// ---- replay mode: the replay card opens at each phase change; closing it shows the board and the dock ----
	let replayPanel = $state(false);
	let lastPhase = '';
	$effect(() => {
		const phase = replay?.phase ?? '';
		if (phase !== lastPhase) {
			lastPhase = phase;
			replayPanel = phase === 'ready' || phase === 'done' || phase === 'error';
		}
	});

	// ---- the HUD's size: it grows and shrinks with the screen, smaller on laptops and phones on their side ----
	let vw = $state(1280);
	let vh = $state(720);
	const autoZoom = $derived.by(() => {
		if (vh > vw * 1.05) return vw < 600 ? 1 : Math.min(1, (vw - 24) / 880);
		if (vh < 520) return Math.max(0.6, Math.min(vw / 1150, 0.78));
		return Math.max(0.5, Math.min(2.4, vw / 1500, vh / 1000));
	});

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
	/** a prompt is on screen: the corner pop-ups wait */
	const blocked = $derived(!!message || !!replay || !!resume);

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
	const tagWord = $derived(replay ? 'Replay' : activeBonus ? 'Turn off' : 'Bonus');
	// a feature mode (e.g. Bonus Enhancer) makes each spin cost more: show the total, in yellow
	const costMult = $derived(adapter.spinCostMultiplier());
	const boosted = $derived(costMult > 1);
	const betWord = $derived(adapter.social?.() ? 'Play' : 'Bet');
	const betLabel = $derived(boosted ? `Total ${betWord.toLowerCase()}` : betWord);
	const shownBet = $derived(adapter.bet() * costMult);
	const stepBet = (d: 1 | -1, e: Event) => {
		const next = options[Math.max(0, Math.min(options.length - 1, betIndex + d))];
		if (next === undefined || !canBet) return;
		// never above what the balance covers (at the active mode's cost)
		if (d > 0 && next * costMult > adapter.balance()) return;
		adapter.setBet(next);
		adapter.soundPress?.();
		pressPop(e.currentTarget as Element, 0.86);
		if (betValueEl) gsap.fromTo(betValueEl, { y: d > 0 ? 6 : -6, opacity: 0.4 }, { y: 0, opacity: 1, duration: dur(0.22), ease: 'power2.out' });
	};

	// ---- spin, with duplicate-press protection ----
	let lastPress = 0;
	const spinLabel = $derived(
		replay
			? replay.phase === 'ready'
				? 'Start replay'
				: replay.phase === 'done'
					? 'Replay again'
					: 'Replay playing'
			: spinState === 'stop' || spinState === 'stop_disabled'
			? autoRunning
				? 'Stop autoplay'
				: 'Stop'
			: adapter.insufficientBalance()
				? 'Spin (balance too low)'
				: 'Spin',
	);
	const spinDisabled = $derived(
		replay ? replay.phase !== 'ready' && replay.phase !== 'done' : spinState === 'spin_disabled' || spinState === 'stop_disabled',
	);
	const pressSpin = () => {
		const now = performance.now();
		if (now - lastPress < 300 || spinDisabled) return;
		lastPress = now;
		if (spinBtn) pressPop(spinBtn, 0.9);
		if (replay) {
			replayPanel = false;
			if (replay.phase === 'ready') replay.start();
			else replay.again();
			return;
		}
		if (autoRunning) adapter.stopAutoplay();
		else if (panel === 'autoplay') autoPanel?.start();
		else {
			if (panel === 'bet') close();
			adapter.spin();
		}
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
		winTween = countTo(untrack(() => shownWin), target, (v) => (shownWin = v), Math.min(1.4, 0.4 + target / (untrack(() => adapter.bet()) * 20 || 1)));
		if (winEl) gsap.fromTo(winEl, { scale: 1.12 }, { scale: 1, duration: dur(0.5), ease: 'back.out(2)' });
	});

	// ---- balance: a win feeds into it ----
	// the RGS credits the round's win at the end of the round (spin, feature or bonus). When the balance goes up,
	// gold sparks fly from the Win readout into the Balance and it counts up to the new amount. A bet coming off
	// (the balance going down) shows straight away
	let shownBalance = $state(adapter.balance());
	let balanceTween: gsap.core.Tween | undefined;
	let balanceWait: gsap.core.Tween | undefined;
	let balanceEl = $state<HTMLElement>();
	let feeding = $state(false);
	$effect(() => {
		const target = adapter.balance();
		const from = untrack(() => shownBalance);
		balanceTween?.kill();
		balanceWait?.kill();
		// a bet coming off, the balance arriving with no win showing (first load, a top-up), or nothing to show it
		// with: just set it. (A win on the very last coin feeds in too: the balance was 0, the win is not)
		const paid = target > from && untrack(() => adapter.win()) > 0;
		if (!paid || !balanceEl || !winEl || prefersReducedMotion()) {
			// (reduced motion: the win still moves over to the balance, just without the animation)
			if (paid) {
				winTween?.kill();
				shownWin = 0;
			}
			shownBalance = target;
			feeding = false;
			return;
		}
		// the Win readout finishes counting up first (it lags the round a little on big wins), then a beat, then it feeds in
		const winLeft = winTween?.isActive() ? winTween.duration() - winTween.time() : 0;
		balanceWait = gsap.delayedCall(winLeft + dur(0.2), () => feedBalance(from, target));
	});
	const feedBalance = (from: number, target: number) => {
		feeding = true;
		sparksToBalance();
		// the Win readout drains to 0 as the balance fills
		const len = dur(Math.min(1.1, 0.55 + (target - from) / (adapter.bet() * 40 || 1)));
		winTween?.kill();
		winTween = gsap.to(
			{ v: untrack(() => shownWin) },
			{
				v: 0,
				delay: dur(0.32),
				duration: len,
				ease: 'power2.out',
				onUpdate(this: gsap.core.Tween) {
					shownWin = (this.targets()[0] as { v: number }).v;
				},
				onComplete: () => (shownWin = 0),
			},
		);
		// the count starts as the first sparks land
		balanceTween = gsap.to(
			{ v: from },
			{
				v: target,
				delay: dur(0.32),
				duration: len,
				ease: 'power2.out',
				onUpdate(this: gsap.core.Tween) {
					shownBalance = (this.targets()[0] as { v: number }).v;
				},
				onComplete: () => {
					shownBalance = target;
					feeding = false;
					if (balanceEl) gsap.fromTo(balanceEl, { scale: 1.1 }, { scale: 1, duration: dur(0.45), ease: 'back.out(2.2)' });
				},
			},
		);
	};
	// ---- steady readouts ----
	// the bar is as wide as its contents and centred, so a readout getting wider or narrower moves the whole bar. Each
	// readout keeps the width of the widest amount it has shown (an invisible copy under the number, digits as 8s so
	// every amount of that length fits): counting up, draining or a bet coming off never moves anything
	let balanceSize = $state('');
	let winSize = $state('');
	const widest = (held: string, text: string) => {
		const t = text.replace(/[0-9]/g, '8');
		return t.length > held.length ? t : held;
	};
	$effect(() => {
		const d = adapter.balanceDecimals?.() ?? 2;
		balanceSize = widest(untrack(() => balanceSize), adapter.format(Math.max(shownBalance, adapter.balance()), d));
	});
	$effect(() => {
		winSize = widest(untrack(() => winSize), adapter.format(Math.max(shownWin, adapter.win())));
	});

	/** a short stream of gold sparks from the Win readout to the Balance */
	const sparksToBalance = () => {
		if (!winEl || !balanceEl || !root) return;
		const a = winEl.getBoundingClientRect();
		const b = balanceEl.getBoundingClientRect();
		const box = root.getBoundingClientRect();
		const x0 = a.left + Math.min(a.width, 60) / 2 - box.left;
		const y0 = a.top + a.height / 2 - box.top;
		const x1 = b.left + Math.min(b.width, 80) / 2 - box.left;
		const y1 = b.top + b.height / 2 - box.top;
		for (let i = 0; i < 12; i++) {
			const s = document.createElement('span');
			s.className = 'feed-spark';
			s.setAttribute('aria-hidden', 'true');
			root.appendChild(s);
			const lift = 18 + Math.random() * 22;
			gsap.set(s, { x: x0 + (Math.random() - 0.5) * 30, y: y0 + (Math.random() - 0.5) * 10, scale: 0.6 + Math.random() * 0.6, opacity: 0 });
			gsap
				.timeline({ delay: dur(i * 0.035), onComplete: () => s.remove() })
				.to(s, { opacity: 1, duration: dur(0.08) })
				.to(s, { x: x1 + (Math.random() - 0.5) * 16, duration: dur(0.42), ease: 'power2.in' }, 0)
				.to(s, { y: y0 - lift, duration: dur(0.18), ease: 'power1.out' }, 0)
				.to(s, { y: y1, duration: dur(0.24), ease: 'power2.in' }, dur(0.18))
				.to(s, { opacity: 0, scale: 0.2, duration: dur(0.12) }, dur(0.36));
		}
	};

	// ---- elements + animations ----
	let root: HTMLElement;
	let autoPanel = $state<{ start: () => void }>();
	let spinBtn: HTMLButtonElement;
	let spinIcon: SVGElement | HTMLElement;
	let betValueEl: HTMLElement;
	let winEl: HTMLElement;
	let spinTween: gsap.core.Tween | undefined;
	let spinFace: HTMLElement;
	let idleNudge: gsap.core.Tween | undefined;

	// spin animation: press winds the arrows back, the round whips them round, the landing overshoots into place with a
	// stamp; idle, they give a small nudge every few seconds
	$effect(() => {
		const playing = !idle;
		const turbo = adapter.turbo();
		const counting = autoRunning;
		if (!spinIcon || prefersReducedMotion()) return;
		if (playing && !spinTween) {
			idleNudge?.kill();
			idleNudge = undefined;
			gsap.killTweensOf(spinIcon);
			gsap.to(spinIcon, { rotation: '-=34', duration: 0.13, ease: 'power2.in' });
			spinTween = gsap.to(spinIcon, { rotation: '+=360', duration: turbo ? 0.42 : 0.7, ease: 'none', repeat: -1, paused: true });
			gsap.delayedCall(0.13, () => {
				if (!spinTween) return;
				spinTween.timeScale(0.2).play();
				gsap.to(spinTween, { timeScale: 1, duration: 0.4, ease: 'power2.in' });
			});
		} else if (!playing && spinTween) {
			spinTween.kill();
			spinTween = undefined;
			const at = Number(gsap.getProperty(spinIcon, 'rotation')) || 0;
			// the two arrows look the same every half turn: land on the next one
			gsap.to(spinIcon, { rotation: Math.ceil((at + 60) / 180) * 180, duration: 0.6, ease: 'back.out(1.8)' });
			if (spinFace) gsap.fromTo(spinFace, { scale: 0.94 }, { scale: 1, duration: 0.6, ease: 'elastic.out(1, 0.45)', delay: 0.3 });
		}
		if (!playing && !counting && !idleNudge) {
			idleNudge = gsap.to(spinIcon, {
				keyframes: [
					{ rotation: '+=22', duration: 0.18, ease: 'power2.out' },
					{ rotation: '-=22', duration: 0.5, ease: 'elastic.out(1, 0.35)' },
				],
				repeat: -1,
				repeatDelay: 3.6,
				delay: 2.5,
			});
		}
	});

	// keyboard: Space / Enter spins when nothing interactive has focus and no panel is open
	const onWindowKey = (e: KeyboardEvent) => {
		if (!keyboardSpin || !caps.spacebar || panel || blocked) return;
		if (e.code !== 'Space' && e.code !== 'Enter') return;
		const el = document.activeElement as HTMLElement | null;
		if (el && el !== document.body && el.closest('button, input, select, textarea, a, [role="dialog"]')) return;
		e.preventDefault();
		if (!e.repeat) pressSpin();
	};

	onMount(() => {
		const ctx = gsap.context(() => {
			gsap.from(root.querySelector('.dock'), { y: 40, opacity: 0, duration: dur(0.5), ease: 'power3.out' });
		}, root);
		return () => {
			ctx.revert();
			spinTween?.kill();
			winTween?.kill();
			idleNudge?.kill();
		};
	});
</script>

<svelte:window onkeydown={onWindowKey} bind:innerWidth={vw} bind:innerHeight={vh} />

{#snippet bonusArt()}
	<span class="art" aria-hidden="true">
		<img class="wing l" src={wingL} alt="" draggable="false" />
		<img class="wing r" src={wingR} alt="" draggable="false" />
		<img src={markArt} alt="" draggable="false" />
	</span>
	<span class="tab" aria-hidden="true">{tagWord}</span>
{/snippet}

<!-- social casino (stake.us): every word in the HUD, and the rules and cards a game hands it, in social wording -->
<div class="hud" bind:this={root} style={themeStyle(t)} data-theme={t.name} use:socialize={!!adapter.social?.()}>
	<div class="frame" style:--hud-auto-zoom={autoZoom}>
	<div class="sr" aria-live="polite" aria-atomic="true">{announce}</div>

	<!-- no bar: the controls stand free over the scene. Left: menu, BONUS, balance. Right: SPIN, autoplay, turbo, bet. The
	     win sits between them, under the reels -->
	<div class="dock" role="toolbar" aria-label="Game controls">
		<div class="side left">
			{#if replay}
				{#if replay.exit}
					<button type="button" class="menu" aria-label="Back to game" disabled={replay.phase === 'playing'} onclick={() => replay.exit?.()}>
						<svg viewBox="0 0 100 100" aria-hidden="true"><path class="ln" d="M22 22 L78 78 M78 22 L22 78" /></svg>
					</button>
				{/if}
				<span class="tile bonus" role="img" aria-label="Replay of a finished round">{@render bonusArt()}</span>
			{:else}
				<button type="button" class="menu" data-hud-keep={panel === 'menu' ? '' : undefined} aria-label="Menu" aria-haspopup="dialog" aria-expanded={panel === 'menu'} onclick={(e) => open('menu', e)}>
					<svg viewBox="0 0 100 100" aria-hidden="true"><path class="ln" d={panel === 'menu' ? 'M22 22 L78 78 M78 22 L22 78' : 'M14 24 H86 M14 50 H86 M14 76 H86'} /></svg>
				</button>
				{#if caps.buyBonus && adapter.bonuses().length}
					<!-- while a feature mode (e.g. Bonus Enhancer) is on, the button switches it off -->
					<button
						type="button"
						class="tile bonus"
						class:on={!!activeBonus}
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
						{@render bonusArt()}
					</button>
				{/if}
			{/if}
			{#if replay}
				<div class="readout balance">
					<span class="r-label" id="hud-balance-label">Replay</span>
					<output class="r-value" aria-labelledby="hud-balance-label" use:fitText>{replay.title}</output>
				</div>
			{:else}
				<div class="readout balance" class:low={adapter.insufficientBalance()} class:feeding>
					<span class="r-label" id="hud-balance-label">Balance</span>
					<output class="r-value" aria-labelledby="hud-balance-label" bind:this={balanceEl} use:fitText
						><span class="rv"
							><span class="rv-size" aria-hidden="true">{balanceSize}</span
							><span>{adapter.format(shownBalance, adapter.balanceDecimals?.() ?? 2)}</span></span
						></output>
				</div>
			{/if}
			{#if panel === 'menu' && !blocked}
				<PanelMenu {adapter} hasInfo={!!info} onclose={close} returnFocus={opener} onopen={(p) => (panel = p)} />
			{/if}
		</div>

		<div class="readout win" class:has-win={shownWin > 0}>
			<span class="r-label" id="hud-win-label">Win</span>
			<!-- data-hud-win: games fly their win amounts into this readout -->
			<output class="r-value" aria-labelledby="hud-win-label" data-hud-win bind:this={winEl} use:fitText
				><span class="rv"
					><span class="rv-size" aria-hidden="true">{winSize}</span
					><span>{adapter.format(shownWin)}</span></span
				></output>
		</div>

		<div class="side right">
			<button
				bind:this={spinBtn}
				type="button"
				class="tile spin"
				data-hud-keep={panel === 'autoplay' || panel === 'bet' ? '' : undefined}
				aria-label={panel === 'autoplay' ? 'Start autoplay' : spinLabel}
				aria-keyshortcuts={keyboardSpin && caps.spacebar ? 'Space' : undefined}
				disabled={spinDisabled}
				onclick={pressSpin}
			>
				<span class="face" aria-hidden="true" bind:this={spinFace}>
					<svg class="arrows" class:faint={autoRunning} viewBox="0 0 100 100" bind:this={spinIcon}>
						{#each [0, 180] as turn}
							<g transform="rotate({turn} 50 50)">
								<path class="arc" d="M20.5 43 A30 30 0 0 1 74 32" />
								<path class="tip" d="M85 19 V47.5 H56.5 Z" />
							</g>
						{/each}
					</svg>
					{#if autoRunning}<span class="count">{autoplay === Infinity ? '∞' : autoplay}</span>{/if}
				</span>
				<span class="tab" aria-hidden="true">{replay ? 'Replay' : spinState.startsWith('stop') ? 'Stop' : panel === 'autoplay' ? 'Start' : 'Spin'}</span>
				{#if !replay && idle && !panel && adapter.insufficientBalance()}<span class="warn" aria-hidden="true">Balance too low</span>{/if}
			</button>

			{#if caps.autoplay && !replay}
				<button
					type="button"
					class="small autoplay"
					class:running={autoRunning}
					data-hud-keep={panel === 'autoplay' ? '' : undefined}
					aria-label={autoRunning ? `Autoplay running, ${autoplay === Infinity ? 'until stopped' : `${autoplay} spins left`}. Stop autoplay` : 'Autoplay settings'}
					aria-haspopup={autoRunning ? undefined : 'dialog'}
					aria-expanded={autoRunning ? undefined : panel === 'autoplay'}
					disabled={!autoRunning && !idle}
					onclick={(e) => (autoRunning ? adapter.stopAutoplay() : open('autoplay', e))}
				>
					<svg viewBox="0 0 100 100" aria-hidden="true">
						{#if autoRunning || panel === 'autoplay'}<path class="ln" d="M24 24 L76 76 M76 24 L24 76" />
						{:else}<path class="arc" d="M74 38 A29 29 0 1 0 79 54" /><path class="tip" d="M84 16 V45 H55 Z" />{/if}
					</svg>
				</button>
			{/if}

			<!-- turbo: off -> turbo (white) -> super turbo (yellow) -> off -->
			{#if caps.turbo}
				{@const level = adapter.turboLevel?.() ?? (adapter.turbo() ? 1 : 0)}
				<button
					type="button"
					class="small turbo"
					data-level={level}
					aria-label={level === 2 ? 'Super turbo (on)' : level === 1 ? 'Turbo (on)' : 'Turbo (off)'}
					aria-pressed={level > 0}
					onclick={(e) => {
						if (adapter.setTurboLevel) adapter.setTurboLevel(((level + 1) % 3) as 0 | 1 | 2);
						else adapter.setTurbo(!adapter.turbo());
						pressPop(e.currentTarget as Element, 0.85);
					}}
				>
					<svg viewBox="0 0 100 100" aria-hidden="true"><path class="tip" d="M34 12 H72 L63 38 H78 L38 90 L46 57 H26 Z" /></svg>
				</button>
			{/if}

			{#if replay}
				<div class="bet" class:boosted={replay.spent > replay.bet + 1e-9} role="group" aria-label={betWord}>
					<div class="bet-value">
						<span class="r-label">{replay.spent > replay.bet + 1e-9 ? `Total ${betWord.toLowerCase()}` : betWord}</span>
						<span class="r-value" use:fitText>{adapter.format(replay.spent)}</span>
					</div>
				</div>
			{:else}
				<div class="bet" class:boosted data-hud-keep={panel === 'bet' ? '' : undefined} role="group" aria-label={betWord}>
					<button type="button" class="step" aria-label="Lower {betWord.toLowerCase()}" disabled={!canBet || betIndex <= 0} onclick={(e) => stepBet(-1, e)}>
						<svg viewBox="0 0 100 100" aria-hidden="true"><path class="ch" d="M66 14 L30 50 L66 86" /></svg>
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
						<span class="r-label" class:long={boosted}>{betLabel}</span>
						<span class="r-value" bind:this={betValueEl} use:fitText>{adapter.format(shownBet, 2)}</span>
					</button>
					<button type="button" class="step" aria-label="Raise {betWord.toLowerCase()}" disabled={!canBet || betIndex >= options.length - 1 || (options[betIndex + 1] ?? Infinity) * costMult > adapter.balance()} onclick={(e) => stepBet(1, e)}>
						<svg viewBox="0 0 100 100" aria-hidden="true"><path class="ch" d="M34 14 L70 50 L34 86" /></svg>
					</button>
				</div>
			{/if}
			{#if !blocked}
				{#if panel === 'autoplay'}
					<PanelAutoplay bind:this={autoPanel} {adapter} onclose={close} returnFocus={opener} />
				{:else if panel === 'bet'}
					<PanelBet {adapter} onclose={close} returnFocus={opener} />
				{/if}
			{/if}
		</div>
	</div>

	{#if message}
		<PanelMessage {adapter} {message} />
	{:else if replay}
		{#if replayPanel}
			<PanelReplay {adapter} {replay} onclose={() => (replayPanel = false)} />
		{/if}
	{:else if resume}
		<PanelResume {adapter} {resume} />
	{:else if panel === 'bonus'}
		<PanelBonus {adapter} digits={t.digits} onclose={close} returnFocus={opener} />
	{:else if (panel === 'info' && info) || panel === 'history'}
		<PanelInfo {adapter} info={info} at={panel} onclose={close} returnFocus={opener} />
	{/if}
	</div>
</div>

<style>
	.frame {
		position: absolute;
		inset: 0;
		/* room the panels keep clear at the bottom (they open above the controls) */
		--hud-bar-h: 60px;
		--hud-gap: 12px;
		--hud-lift: 0px;
		--hud-dock-w: calc(100% - 36px);
		--hud-safe-b: env(safe-area-inset-bottom, 0px);
		--hud-safe-t: env(safe-area-inset-top, 0px);
		/* sized to the screen by itself; a game that needs its own size sets --hud-zoom on the page */
		zoom: var(--hud-zoom, var(--hud-auto-zoom, 1));
	}
	.hud {
		--ink: #08070a;
		--white: #ffffff;
		--gold: #ffcf4a;
		--glass: rgba(8, 7, 10, 0.72);
		position: absolute;
		inset: 0;
		z-index: 40;
		/* nothing in the HUD may reach past the screen's edges, or phones let the whole page slide sideways */
		overflow: hidden;
		overflow: clip;
		text-rendering: geometricPrecision;
		-webkit-font-smoothing: antialiased;
		-moz-osx-font-smoothing: grayscale;
		font-variant-numeric: tabular-nums;
		pointer-events: none;
		container: hud / inline-size;
		color: var(--hud-text);
		font-family: var(--hud-font, 'proxima-nova', 'Segoe UI', system-ui, -apple-system, sans-serif);
		-webkit-tap-highlight-color: transparent;
	}
	.hud :global(button) {
		font-family: inherit;
	}
	.hud :global(svg) {
		shape-rendering: geometricPrecision;
	}
	.hud :global(:focus-visible) {
		outline: 3px solid var(--gold);
		outline-offset: 3px;
	}
	button {
		padding: 0;
		border: 0;
		background: none;
		color: var(--white);
		cursor: pointer;
		-webkit-user-select: none;
		user-select: none;
		touch-action: manipulation;
		pointer-events: auto;
	}
	button:disabled {
		cursor: not-allowed;
	}
	svg {
		display: block;
		overflow: visible;
	}
	.arc,
	.ln,
	.ch {
		fill: none;
		stroke: currentColor;
		stroke-width: 13.5;
	}
	.ln,
	.ch {
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.ch {
		stroke-width: 17;
	}
	.tip {
		fill: currentColor;
		stroke: currentColor;
		stroke-width: 4;
		stroke-linejoin: round;
	}

	/* ---------- the two big tiles ---------- */
	.tile {
		position: relative;
		display: grid;
		place-items: center;
		width: var(--tile);
		height: var(--tile);
		border: calc(var(--tile) * 0.04) solid var(--ink);
		border-radius: calc(var(--tile) * 0.17);
		transition:
			translate 0.14s ease-out,
			filter 0.14s;
	}
	button.tile:hover:not(:disabled) {
		translate: 0 -3px;
	}
	button.tile:active:not(:disabled) {
		translate: 0 3px;
	}
	.tab {
		position: absolute;
		left: 50%;
		top: calc(var(--tile) * -0.04);
		z-index: 3;
		transform: translate(-50%, -52%);
		padding: 0.12em 0.6em;
		border-radius: calc(var(--tile) * 0.04);
		font-family: var(--gh-font);
		font-weight: var(--hud-title-weight, 900);
		font-size: calc(var(--tile) * 0.128 * var(--gh-font-k, 1));
		line-height: 1.12;
		letter-spacing: 0.02em;
		text-transform: uppercase;
		white-space: nowrap;
	}
	.spin {
		border-color: var(--white);
		background: var(--glass);
	}
	.spin .tab {
		background: var(--white);
		color: var(--ink);
	}
	.spin:hover:not(:disabled) {
		background: rgba(8, 7, 10, 0.86);
	}
	.spin:disabled .face,
	.spin:disabled .tab {
		opacity: 0.55;
	}
	.face {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
	}
	.arrows {
		grid-area: 1 / 1;
		width: 54%;
		height: 54%;
		transform-origin: 50% 50%;
	}
	/* autoplay: the spins left stand in the middle, the arrows wide and faint round them */
	.arrows.faint {
		width: 82%;
		height: 82%;
		opacity: 0.32;
	}
	.count {
		grid-area: 1 / 1;
		font-family: var(--gh-font);
		font-weight: var(--hud-title-weight, 900);
		font-size: calc(var(--tile) * 0.27 * var(--gh-font-k, 1));
		line-height: 1;
	}
	.warn {
		position: absolute;
		right: -4px;
		bottom: calc(100% + var(--tile) * 0.14);
		padding: 0.4em 0.8em 0.35em;
		border: 3px solid var(--white);
		border-radius: 9px;
		background: #d8352f;
		color: var(--white);
		font-family: var(--gh-font);
		font-weight: var(--hud-title-weight, 900);
		font-size: calc(var(--tile) * 0.105 * var(--gh-font-k, 1));
		line-height: 1.1;
		text-transform: uppercase;
		white-space: nowrap;
	}
	/* BONUS: a flat two-tone tile in the game's colour, the studio's G standing out over its edge */
	.bonus {
		background:
			linear-gradient(-16deg, rgba(0, 0, 0, 0.2) 48%, transparent 48.4%) border-box,
			var(--gh-tile);
	}
	.bonus .tab {
		background: var(--ink);
		color: var(--white);
	}
	.art {
		position: absolute;
		left: 50%;
		top: 54%;
		width: 122%;
		aspect-ratio: 666 / 516;
		transform: translate(-50%, -50%);
		pointer-events: none;
	}
	.art img {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		transition: rotate 0.2s cubic-bezier(0.3, 1.6, 0.5, 1);
	}
	.wing.l {
		transform-origin: 30% 50%;
		animation: wing-l 3.2s ease-in-out infinite alternate;
	}
	.wing.r {
		transform-origin: 70% 50%;
		animation: wing-r 3.2s ease-in-out infinite alternate;
	}
	@keyframes wing-l {
		to {
			transform: rotate(5deg);
		}
	}
	@keyframes wing-r {
		to {
			transform: rotate(-5deg);
		}
	}
	.bonus:hover:not(:disabled) .wing.l {
		rotate: 13deg;
	}
	.bonus:hover:not(:disabled) .wing.r {
		rotate: -13deg;
	}
	button.bonus:disabled {
		filter: grayscale(0.6) brightness(0.6);
	}
	button.bonus:disabled .wing {
		animation-play-state: paused;
	}
	/* a feature mode is on: the tile's edge and tab turn gold and it says what a press does */
	.bonus.on {
		border-color: var(--gold);
	}
	.bonus.on .tab {
		background: var(--gold);
		color: var(--ink);
	}

	/* ---------- small buttons ---------- */
	.menu {
		display: grid;
		place-items: center;
		border-radius: 13px;
		background: var(--ink);
	}
	.menu svg {
		width: 30px;
		height: 30px;
	}
	.menu .ln {
		stroke-width: 14;
	}
	.menu:hover:not(:disabled) {
		background: #2a2730;
	}
	.small {
		display: grid;
		place-items: center;
		width: 54px;
		height: 54px;
		border: 4px solid var(--white);
		border-radius: 14px;
		background: var(--glass);
	}
	.small svg {
		width: 62%;
		height: 62%;
	}
	.small:hover:not(:disabled) {
		background: rgba(8, 7, 10, 0.9);
	}
	.small:disabled,
	.menu:disabled {
		opacity: 0.45;
	}
	.menu:active:not(:disabled),
	.small:active:not(:disabled) {
		scale: 0.93;
	}
	.turbo[data-level='1'],
	.turbo[data-level='1']:hover:not(:disabled) {
		background: var(--white);
		color: var(--ink);
	}
	.turbo[data-level='2'],
	.turbo[data-level='2']:hover:not(:disabled),
	.autoplay.running,
	.autoplay.running:hover:not(:disabled) {
		border-color: var(--gold);
		background: var(--gold);
		color: var(--ink);
	}

	/* ---------- numbers: white, inked round so they read on any scene ---------- */
	.readout,
	.bet-value {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 1px;
		min-width: 0;
	}
	.r-label {
		padding: 0.14em 0.55em 0.08em;
		border-radius: 6px;
		background: rgba(8, 7, 10, 0.62);
		color: var(--white);
		font-family: var(--gh-font);
		font-weight: var(--hud-title-weight, 900);
		font-size: calc(19px * var(--gh-font-k, 1));
		line-height: 1.12;
		letter-spacing: 0.02em;
		text-transform: uppercase;
		white-space: nowrap;
	}
	.r-value {
		display: block;
		max-width: 100%;
		overflow: hidden;
		/* room under the line for commas and descenders, given back so the layout does not grow */
		padding: 2px 5px 0.3em;
		margin-bottom: -0.2em;
		color: var(--white);
		font-family: var(--gh-font);
		font-weight: var(--hud-title-weight, 900);
		font-size: calc(30px * var(--gh-font-k, 1));
		line-height: 1.08;
		text-align: center;
		white-space: nowrap;
		-webkit-text-stroke: 6px var(--ink);
		paint-order: stroke fill;
	}
	/* a counting readout keeps the width of the amount it is counting to, so nothing moves while it counts */
	.rv {
		display: inline-grid;
		justify-items: center;
	}
	.rv > span {
		grid-area: 1 / 1;
	}
	.rv-size {
		visibility: hidden;
	}
	.balance.feeding .r-value,
	.win.has-win .r-value,
	.bet.boosted .r-value {
		color: var(--gold);
	}
	.balance.low .r-value {
		color: #ff8a7a;
	}
	:global(.feed-spark) {
		position: absolute;
		left: 0;
		top: 0;
		width: 11px;
		height: 11px;
		margin: -6px 0 0 -6px;
		border-radius: 50%;
		pointer-events: none;
		z-index: 30;
		background: #ffcf4a;
		border: 2px solid #08070a;
	}
	.bet {
		display: flex;
		align-items: center;
		justify-content: space-between;
	}
	.bet-value {
		flex: 1;
	}
	.bet-value:disabled .r-value {
		opacity: 0.75;
	}
	.step {
		flex: none;
		display: grid;
		place-items: center;
		width: 44px;
		height: 48px;
	}
	.step svg {
		width: 30px;
		height: 30px;
		filter: drop-shadow(0 0 1.5px var(--ink)) drop-shadow(0 0 1.5px var(--ink));
	}
	.step:hover:not(:disabled) svg {
		scale: 1.15;
	}
	.step:active:not(:disabled) svg {
		scale: 0.88;
	}
	.step:disabled {
		opacity: 0.35;
	}

	.dock {
		position: absolute;
		left: 0;
		right: 0;
		pointer-events: none;
	}

	/* ---------- landscape: the two bottom corners, each leaning in a touch ---------- */
	@media (orientation: landscape) {
		.hud {
			--tile: 172px;
			--foot: 74px;
			--mw: 54px;
			--edgeL: max(16px, env(safe-area-inset-left, 0px));
			--edgeR: max(16px, env(safe-area-inset-right, 0px));
			/* how far in from each side of the screen the corners stand: against the reels' border when the game says
			   where it is (--hud-reels-l / --hud-reels-r, the border's distance from the screen's sides), never off
			   the screen. Without them, on the screen's edges */
			--group: calc(var(--mw) + 14px + var(--tile));
			--z: var(--hud-zoom, var(--hud-auto-zoom, 1));
		}
		/* the dock itself is only the strip under the reels: games stand their reels on its top edge */
		.dock {
			bottom: calc(6px + var(--hud-safe-b));
			height: 46px;
		}
		.side {
			position: absolute;
			bottom: 0;
			width: var(--group);
			height: calc(var(--foot) + var(--tile));
		}
		.side > :global(*) {
			position: absolute;
		}
		.left {
			left: max(var(--edgeL), calc(var(--hud-reels-l, 0px) / var(--z) - var(--group) - 16px));
			transform: rotate(-4deg) skewX(-1deg);
		}
		.right {
			right: max(var(--edgeR), calc(var(--hud-reels-r, 0px) / var(--z) - var(--group) - 16px));
			transform: rotate(4deg) skewX(-1deg);
		}
		.menu {
			left: 0;
			top: calc(var(--tile) * 0.13);
			width: var(--mw);
			height: calc(var(--tile) * 0.72);
		}
		.left .tile,
		.left .balance {
			right: 0;
		}
		.right .tile,
		.right .bet {
			left: 0;
		}
		.tile {
			top: 0;
		}
		.small {
			right: 0;
		}
		.autoplay {
			top: calc(var(--tile) * 0.5 - 60px);
		}
		.turbo {
			top: calc(var(--tile) * 0.5 + 6px);
		}
		.balance,
		.bet {
			bottom: 2px;
			width: var(--tile);
			height: 62px;
		}
		/* the arrows stand just outside the tile's width, so the amount gets all of it */
		.right .bet {
			left: -26px;
			width: calc(var(--tile) + 52px);
		}
		.win {
			position: absolute;
			left: 50%;
			bottom: 0;
			transform: translateX(-50%);
			flex-direction: row;
			gap: 8px;
			max-width: 46%;
			height: 100%;
		}
	}
	/* phones on their side */
	@media (max-height: 520px) and (orientation: landscape) {
		.hud {
			--tile: 132px;
			--mw: 48px;
		}
		.small {
			width: 48px;
			height: 48px;
		}
		.autoplay {
			top: calc(var(--tile) * 0.5 - 54px);
		}
	}

	/* ---------- upright phones and tablets: two rows under the reels, SPIN in the middle ---------- */
	@media (orientation: portrait) {
		.hud {
			--tile: 96px;
		}
		.frame {
			--hud-bar-h: 172px;
			--hud-gap: 8px;
			--hud-dock-w: min(600px, calc(100% - 16px));
		}
		.dock {
			bottom: calc(10px + var(--hud-safe-b));
			width: var(--hud-dock-w);
			height: 172px;
			margin-inline: auto;
			display: grid;
			grid-template-columns: minmax(0, 1fr) var(--tile) minmax(0, 1fr);
			grid-template-rows: 60px minmax(0, 1fr);
			grid-template-areas:
				'balance win bet'
				'bonus spin right';
			column-gap: 8px;
			align-items: center;
		}
		.side {
			display: contents;
		}
		.balance {
			grid-area: balance;
		}
		.win {
			grid-area: win;
		}
		.bet {
			grid-area: bet;
		}
		.spin {
			grid-area: spin;
			align-self: end;
		}
		.bonus {
			--tile: 86px;
			grid-area: bonus;
			align-self: end;
			justify-self: center;
			margin-bottom: 4px;
		}
		.menu,
		.small {
			grid-area: right;
			/* three to the right of SPIN, never touching, down to the narrowest phones */
			width: min(42px, calc((50cqi - 64px) / 3 - 3px));
			height: 46px;
			border-radius: 11px;
			border-width: 3px;
			align-self: end;
			margin-bottom: 24px;
		}
		.menu {
			justify-self: start;
		}
		.menu svg {
			width: 24px;
			height: 24px;
		}
		.autoplay {
			justify-self: center;
		}
		.turbo {
			justify-self: end;
		}
		.r-label {
			font-size: calc(15px * var(--gh-font-k, 1));
		}
		.r-value {
			font-size: calc(23px * var(--gh-font-k, 1));
			-webkit-text-stroke-width: 5px;
		}
		.win {
			min-width: 0;
		}
		.r-label.long {
			font-size: calc(11.5px * var(--gh-font-k, 1));
		}
		.step {
			width: 28px;
			height: 46px;
		}
		.step svg {
			width: 24px;
			height: 24px;
		}
		.warn {
			right: 50%;
			translate: 50% 0;
		}
	}
	/* upright tablets: the same two rows, larger */
	@media (orientation: portrait) and (min-width: 600px) {
		.hud {
			--tile: 138px;
		}
		.frame {
			--hud-bar-h: 226px;
			--hud-dock-w: min(860px, calc(100% - 32px));
		}
		.dock {
			height: 226px;
			grid-template-rows: 72px minmax(0, 1fr);
		}
		.bonus {
			--tile: 126px;
		}
		.menu,
		.small {
			width: 68px;
			height: 68px;
			border-radius: 16px;
			border-width: 4px;
			margin-bottom: 34px;
		}
		.menu svg {
			width: 36px;
			height: 36px;
		}
		.r-label {
			font-size: calc(20px * var(--gh-font-k, 1));
		}
		.r-label.long {
			font-size: calc(18px * var(--gh-font-k, 1));
		}
		.r-value {
			font-size: calc(32px * var(--gh-font-k, 1));
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.wing {
			animation: none;
		}
	}
	.sr {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip: rect(0 0 0 0);
	}
</style>
