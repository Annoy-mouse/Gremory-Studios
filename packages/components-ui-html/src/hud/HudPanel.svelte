<script lang="ts">
	// Shared shell for every HUD panel: dialog semantics, focus trap, Esc or a tap outside to close, focus returns to the opener,
	// GSAP open / close. `variant`: 'sheet' sits just above the bar (menu, autoplay, bet); 'dialog' covers the game
	// (bonus buy, info, history).
	import { onMount, type Snippet } from 'svelte';

	import { panelIn, gsap, dur } from './motion';

	type Props = {
		id: string;
		title: string;
		variant?: 'sheet' | 'dialog';
		align?: 'left' | 'right' | 'center';
		onclose: () => void;
		/** element to give focus back to on close */
		returnFocus?: HTMLElement | null;
		header?: Snippet;
		children: Snippet;
		footer?: Snippet;
		/** no title bar: the close button floats top-right (the bonus menu) */
		bare?: boolean;
		/** a small dialog (prompts: unfinished round, replay) instead of the full-width one */
		compact?: boolean;
		/** a wider dialog, for panels with lots to show side by side (the bonus menu) */
		wide?: boolean;
	};
	const props: Props = $props();
	const variant = $derived(props.variant ?? 'dialog');

	let panel: HTMLElement;
	let scrim: HTMLElement | undefined;
	let closing = false;

	/** animate out with GSAP, then tell the parent to unmount us */
	const requestClose = () => {
		if (closing) return;
		closing = true;
		const d = dur(0.18);
		if (!d) return props.onclose();
		const tl = gsap.timeline({ onComplete: () => props.onclose() });
		tl.to(panel, variant === 'dialog' ? { opacity: 0, scale: 0.96, duration: d, ease: 'power2.in' } : { opacity: 0, y: 16, duration: d, ease: 'power2.in' }, 0);
		if (scrim) tl.to(scrim, { opacity: 0, duration: d }, 0);
		// safety: never leave a stuck panel if the timeline is interrupted
		setTimeout(() => props.onclose(), d * 1000 + 200);
	};

	const focusables = () =>
		[...panel.querySelectorAll<HTMLElement>('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')].filter(
			(el) => !el.hasAttribute('disabled') && el.offsetParent !== null,
		);

	const onkeydown = (e: KeyboardEvent) => {
		if (e.key === 'Escape') {
			e.stopPropagation();
			requestClose();
			return;
		}
		if (e.key !== 'Tab') return;
		const list = focusables();
		if (!list.length) return;
		const first = list[0];
		const last = list[list.length - 1];
		if (e.shiftKey && document.activeElement === first) {
			e.preventDefault();
			last.focus();
		} else if (!e.shiftKey && document.activeElement === last) {
			e.preventDefault();
			first.focus();
		}
	};

	onMount(() => {
		const opener = props.returnFocus ?? (document.activeElement as HTMLElement | null);
		const target = panel.querySelector<HTMLElement>('[data-autofocus]') ?? focusables()[0] ?? panel;
		target.focus({ preventScroll: true });

		// tapping anywhere outside the panel closes it (the game, the HUD bar, the scrim). That tap only closes the
		// panel: its click is swallowed, so it doesn't also press whatever was under it (spin, another HUD button)
		const swallowClick = (e: Event) => {
			e.stopPropagation();
			e.preventDefault();
		};
		const onOutside = (e: PointerEvent) => {
			const t = e.target as Element | null;
			if (!t || closing || panel.contains(t) || t.closest('[role="dialog"]')) return;
			// the game canvas never sees this tap either (no skip, no hover hop)
			e.stopPropagation();
			window.addEventListener('click', swallowClick, { capture: true, once: true });
			setTimeout(() => window.removeEventListener('click', swallowClick, { capture: true }), 500);
			requestClose();
		};
		window.addEventListener('pointerdown', onOutside, { capture: true });

		return () => {
			window.removeEventListener('pointerdown', onOutside, { capture: true });
			opener?.focus?.({ preventScroll: true });
		};
	});
</script>

{#if variant === 'dialog'}
	<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
	<div class="scrim" bind:this={scrim} onclick={requestClose}></div>
{/if}

<section
	bind:this={panel}
	class="hud-panel {variant} align-{props.align ?? 'left'}"
	class:bare={props.bare}
	class:compact={props.compact}
	class:wide={props.wide}
	role="dialog"
	aria-modal="true"
	aria-labelledby="{props.id}-title"
	tabindex="-1"
	{onkeydown}
	use:panelIn={variant === 'dialog' ? 'scale' : 'bottom'}
>
	<header class="head">
		<h2 id="{props.id}-title" class="title">{props.title}</h2>
		{#if props.header}{@render props.header()}{/if}
		<button class="close" type="button" aria-label="Close {props.title}" onclick={requestClose}>
			<svg class="x" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
				<path class="bars" d="M6.6 6.6l10.8 10.8M17.4 6.6L6.6 17.4" />
			</svg>
		</button>
	</header>
	<div class="body">
		{@render props.children()}
	</div>
	{#if props.footer}
		<footer class="foot">{@render props.footer()}</footer>
	{/if}
</section>

<style>
	.scrim {
		position: absolute;
		inset: 0;
		background: rgba(4, 3, 8, 0.72);
		pointer-events: auto;
	}

	.hud-panel {
		position: absolute;
		display: flex;
		flex-direction: column;
		--hud-line: rgba(255, 255, 255, 0.14);
		--hud-raised: #17151c;
		box-sizing: border-box;
		color: #fff;
		background: #0b0a0f;
		border: 5px solid #fff;
		border-radius: 24px;
		pointer-events: auto;
		outline: none;
		overflow: hidden;
		/* centred with auto margins, not translate(-50%) (which can land on half a pixel and blur the text); fits its
		   content and scrolls inside when too tall */
		left: 0;
		right: 0;
		margin: auto;
		top: calc(var(--hud-safe-t) + 16px);
		bottom: calc(var(--hud-safe-b) + 16px);
		width: min(1000px, calc(100% - 28px));
		height: fit-content;
		max-height: calc(100% - var(--hud-safe-t) - var(--hud-safe-b) - 32px);
	}
	/* the bonus menu (bare + wide): no box of its own, just the cards over a dimmed game */
	.dialog.wide.bare {
		background: none;
		border: 0;
		border-radius: 0;
		overflow: visible;
	}
	.dialog.compact {
		width: min(340px, calc(100% - var(--hud-gap) * 2));
	}

	.head {
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 14px 16px 6px 22px;
		flex: none;
	}
	.title {
		margin: 0;
		flex: 1;
		font-family: var(--gh-font);
		font-weight: var(--hud-title-weight, 900);
		font-size: calc(27px * var(--gh-font-k, 1));
		line-height: 1;
		letter-spacing: 0.02em;
		text-transform: uppercase;
		color: #fff;
	}
	.title::after {
		content: '';
		display: block;
		width: 48px;
		height: 5px;
		margin-top: 4px;
		background: var(--gh-tile);
	}
	/* a white-edged square with a flat block of the game's colour behind its corner */
	.close {
		display: grid;
		place-items: center;
		width: 40px;
		height: 40px;
		padding: 0;
		border: 4px solid #fff;
		border-radius: 12px;
		background: #0b0a0f;
		box-shadow: 4px 4px 0 var(--gh-tile);
		color: #fff;
		cursor: pointer;
	}
	.close:hover {
		background: #2a2730;
	}
	.close:active {
		translate: 3px 3px;
		box-shadow: 1px 1px 0 var(--gh-tile);
	}
	.bars {
		fill: none;
		stroke: currentColor;
		stroke-width: 3.4;
		stroke-linecap: round;
	}

	/* flex-basis auto, not 0 (`flex: 1`): a dialog is `height: fit-content`, and iPhone Safari sizes that from the
	   body's flex-basis, so a 0 basis shrank Game Info to its title and one line of text (Stake review, 2026-12-01).
	   With auto the panel fits its content and still scrolls inside when it hits max-height */
	.body {
		flex: 1 1 auto;
		min-height: 0;
		overflow: auto;
		padding: 16px 20px 20px;
		overscroll-behavior: contain;
		scrollbar-width: thin;
		scrollbar-color: #fff transparent;
	}
	.foot {
		flex: none;
		padding: 12px 20px 16px;
		border-top: 1px solid var(--hud-line);
	}

	/* bare (the bonus menu): no title bar, the close button floats top-right */
	.bare .head {
		position: absolute;
		top: 0;
		right: 0;
		z-index: 2;
		padding: 14px;
		border-bottom: 0;
	}
	.bare .title {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip: rect(0 0 0 0);
	}
	/* the bonus menu: scrolls up and down on phones, with no visible scrollbar */
	.wide .body {
		overflow-x: hidden;
		overflow-y: auto;
		scrollbar-width: none;
	}
	.wide .body::-webkit-scrollbar {
		display: none;
	}
	.bare .body {
		padding: 18px 20px 20px;
	}

	/* the bonus menu (owner 2026-12-23) takes the whole screen over a dimmed, sharp game (no blur), its
	   name top left with a gold rule under it, the close button top right */
	.scrim:has(+ .dialog.wide.bare) {
		background: rgba(12, 8, 6, 0.86);
		backdrop-filter: none;
		-webkit-backdrop-filter: none;
	}
	.dialog.wide.bare {
		top: calc(var(--hud-safe-t) + 6px);
		bottom: calc(var(--hud-safe-b) + 6px);
		max-height: calc(100% - var(--hud-safe-t) - var(--hud-safe-b) - 12px);
		width: min(1360px, calc(100% - 24px));
	}
	.bare .head {
		left: 0;
		padding: 12px 20px;
	}
	.bare .title {
		position: static;
		width: auto;
		height: auto;
		overflow: visible;
		clip: auto;
		font-family: var(--gh-font);
		font-size: 34px;
		font-weight: 700;
		line-height: 1;
		letter-spacing: 0.04em;
		color: #f7ecd2;
	}
	.bare .title::after {
		content: '';
		display: block;
		width: 64px;
		height: 4px;
		margin-top: 3px;
		background: var(--gh-buy);
	}
	.bare .close {
		width: 44px;
		height: 44px;
		border-radius: 4px;
		border: 3px solid var(--gh-edge);
		background: var(--gh-card);
		box-shadow: none;
	}
	.bare .body {
		padding: 72px 20px 14px;
	}

	@container hud (max-width: 599px) {
		.dialog:not(.bare) {
			border-width: 4px;
			width: calc(100% - 16px);
		}
		.dialog.compact {
			width: min(340px, calc(100% - 24px));
		}
		.body {
			padding: 12px 14px 18px;
		}
	}
	/* phones and narrow windows: the bonus menu uses the whole screen height, down over the (blurred) bar, so the
	   list has every bit of room; it scrolls inside */
	@container hud (max-width: 759px) {
		.dialog.wide {
			top: calc(var(--hud-safe-t) + var(--hud-gap));
			bottom: calc(var(--hud-safe-b) + var(--hud-gap));
			max-height: calc(100% - var(--hud-safe-t) - var(--hud-safe-b) - var(--hud-gap) * 2);
		}
	}
</style>
