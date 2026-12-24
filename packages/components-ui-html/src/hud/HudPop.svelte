<script lang="ts">
	// A pop-up standing on one of the HUD's corners (autoplay, bet, menu), its point aimed at the button it belongs to.
	// Esc, the same button again, or a tap anywhere else closes it. Controls marked [data-hud-keep] stay usable while it
	// is open (the spin tile starts autoplay, the bet arrows step the bet).
	import { onMount, type Snippet } from 'svelte';

	import { gsap, dur } from './motion';

	type Props = {
		label: string;
		/** what it stands over: 'spin' (autoplay), 'bet' or 'menu' */
		at: 'spin' | 'bet' | 'menu';
		/** the menu is light, the others dark */
		light?: boolean;
		onclose: () => void;
		returnFocus?: HTMLElement | null;
		children: Snippet;
	};
	const { label, at, light = false, onclose, returnFocus, children }: Props = $props();
	let pop: HTMLElement;

	const onkeydown = (e: KeyboardEvent) => {
		if (e.key !== 'Escape') return;
		e.stopPropagation();
		onclose();
		returnFocus?.focus?.({ preventScroll: true });
	};

	onMount(() => {
		const tween = gsap.fromTo(pop, { y: 14, scale: 0.92, opacity: 0 }, { y: 0, scale: 1, opacity: 1, duration: dur(0.22), ease: 'back.out(1.7)', clearProps: 'transform' });
		(pop.querySelector<HTMLElement>('[data-autofocus]') ?? pop).focus({ preventScroll: true });
		// a tap outside only closes: its click is swallowed, so it doesn't also press what was under it
		const swallow = (e: Event) => {
			e.stopPropagation();
			e.preventDefault();
		};
		const onOutside = (e: PointerEvent) => {
			const t = e.target as Element | null;
			if (!t || pop.contains(t) || t.closest('[data-hud-keep]')) return;
			e.stopPropagation();
			window.addEventListener('click', swallow, { capture: true, once: true });
			setTimeout(() => window.removeEventListener('click', swallow, { capture: true }), 500);
			onclose();
		};
		window.addEventListener('pointerdown', onOutside, { capture: true });
		return () => {
			tween.kill();
			window.removeEventListener('pointerdown', onOutside, { capture: true });
		};
	});
</script>

<div class="pop at-{at}" class:light role="dialog" aria-label={label} tabindex="-1" bind:this={pop} {onkeydown}>
	<div class="in">{@render children()}</div>
</div>

<style>
	.pop {
		position: absolute;
		z-index: 20;
		box-sizing: border-box;
		border: 6px solid #fff;
		border-radius: 24px;
		background: rgba(8, 7, 10, 0.86);
		color: #fff;
		pointer-events: auto;
		outline: none;
		transform-origin: 40% 100%;
	}
	/* the point: a small triangle under the box */
	.pop::after {
		content: '';
		position: absolute;
		left: var(--point, 50%);
		top: calc(100% + 5px);
		width: 28px;
		height: 14px;
		margin-left: -14px;
		background: #fff;
		clip-path: polygon(0 0, 100% 0, 50% 100%);
	}
	.pop.light {
		border-color: #08070a;
		background: #fff;
		color: #08070a;
	}
	.pop.light::after {
		display: none;
	}
	.in {
		max-height: calc((100vh / var(--hud-zoom, var(--hud-auto-zoom, 1))) - 330px);
		overflow: auto;
		padding: 14px 16px 16px;
		scrollbar-width: none;
	}
	.in::-webkit-scrollbar {
		display: none;
	}
	@media (orientation: landscape) {
		.pop {
			bottom: calc(100% + 24px);
		}
		.at-spin,
		.at-bet {
			/* kept in from the edge: the corner leans, so its top reaches further out than its foot */
			right: 26px;
			width: 262px;
			--point: calc(100% + 26px - var(--mw) - 14px - var(--tile) / 2);
		}
		.at-menu {
			left: 0;
			width: 262px;
			bottom: calc(100% + 18px);
		}
	}
	/* phones on their side: little height */
	@media (max-height: 520px) and (orientation: landscape) {
		.in {
			max-height: calc((100vh / var(--hud-zoom, var(--hud-auto-zoom, 1))) - 285px);
			padding: 9px 12px 10px;
		}
	}
	@media (orientation: portrait) {
		.pop {
			border-width: 5px;
			border-radius: 20px;
		}
		.at-spin {
			left: 0;
			right: 0;
			margin-inline: auto;
			width: 264px;
			bottom: calc(var(--tile) + 30px);
		}
		.at-bet {
			right: 0;
			width: 264px;
			bottom: calc(100% + 16px);
			--point: calc(100% - 60px);
		}
		.at-menu {
			right: 0;
			width: 250px;
			bottom: calc(var(--tile) + 8px);
		}
	}
</style>
