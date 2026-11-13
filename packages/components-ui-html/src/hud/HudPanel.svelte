<script lang="ts">
	// Shared shell for every HUD panel: dialog semantics, focus trap, Esc to close, focus returns to the opener,
	// GSAP open / close. `variant`: 'sheet' sits just above the bar (menu, autoplay, bet); 'dialog' covers the game
	// (bonus buy, info, history).
	import { onMount, type Snippet } from 'svelte';

	import HudIcon from './HudIcon.svelte';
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
	};
	const props: Props = $props();
	const variant = $derived(props.variant ?? 'sheet');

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
		return () => opener?.focus?.({ preventScroll: true });
	});
</script>

{#if variant === 'dialog'}
	<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
	<div class="scrim" bind:this={scrim} onclick={requestClose}></div>
{/if}

<section
	bind:this={panel}
	class="hud-panel {variant} align-{props.align ?? 'left'}"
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
			<HudIcon name="close" size={20} />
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
		background: rgba(4, 3, 8, 0.66);
		backdrop-filter: blur(3px);
		pointer-events: auto;
	}

	.hud-panel {
		position: absolute;
		display: flex;
		flex-direction: column;
		color: var(--hud-text);
		background: linear-gradient(180deg, var(--hud-raised), rgba(10, 8, 14, 0.96));
		border: 1px solid var(--hud-line);
		box-shadow:
			0 24px 60px rgba(0, 0, 0, 0.55),
			inset 0 1px 0 rgba(255, 255, 255, 0.06);
		pointer-events: auto;
		outline: none;
		overflow: hidden;
	}

	/* sheets rise from just above the bar */
	.sheet {
		bottom: calc(var(--hud-bar-h) + var(--hud-lift) * 2 + var(--hud-gap) * 2 + var(--hud-safe-b));
		width: min(380px, calc(100% - var(--hud-gap) * 2));
		max-height: calc(100% - var(--hud-bar-h) - var(--hud-lift) * 2 - var(--hud-gap) * 4 - var(--hud-safe-b) - var(--hud-safe-t));
		border-radius: 18px;
	}
	.sheet.align-left {
		left: max(var(--hud-gap), calc(50% - var(--hud-dock-w) / 2));
	}
	.sheet.align-right {
		right: max(var(--hud-gap), calc(50% - var(--hud-dock-w) / 2));
	}
	.sheet.align-center {
		left: 50%;
		translate: -50% 0;
	}

	/* dialogs cover the game */
	/* dialogs fit their content (no dead space), centred in the space above the dock, scrolling when too tall */
	.dialog {
		left: 50%;
		top: calc(var(--hud-safe-t) + var(--hud-gap) * 2);
		bottom: calc(var(--hud-bar-h) + var(--hud-lift) * 2 + var(--hud-gap) * 2 + var(--hud-safe-b));
		translate: -50% 0;
		width: min(980px, calc(100% - var(--hud-gap) * 2));
		height: fit-content;
		max-height: calc(100% - var(--hud-safe-t) - var(--hud-gap) * 4 - var(--hud-bar-h) - var(--hud-lift) * 2 - var(--hud-safe-b));
		margin-block: auto;
		border-radius: 22px;
	}

	.head {
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 14px 14px 12px 20px;
		border-bottom: 1px solid var(--hud-line);
		flex: none;
	}
	.title {
		margin: 0;
		flex: 1;
		font-size: 15px;
		font-weight: 800;
		letter-spacing: 0.08em;
		text-transform: uppercase;
	}
	.close {
		display: grid;
		place-items: center;
		width: 36px;
		height: 36px;
		border-radius: 50%;
		border: 1px solid var(--hud-line);
		background: rgba(255, 255, 255, 0.04);
		color: var(--hud-text);
		cursor: pointer;
	}
	.close:hover {
		background: rgba(255, 255, 255, 0.1);
	}

	.body {
		flex: 1;
		min-height: 0;
		overflow: auto;
		padding: 16px 20px 20px;
		overscroll-behavior: contain;
		scrollbar-width: thin;
		scrollbar-color: var(--hud-accent) transparent;
	}
	.foot {
		flex: none;
		padding: 12px 20px 16px;
		border-top: 1px solid var(--hud-line);
	}

	/* phones: sheets become full-width bottom sheets */
	@container hud (max-width: 599px) {
		.sheet {
			left: var(--hud-gap) !important;
			right: var(--hud-gap) !important;
			translate: none;
			width: auto;
		}
		.dialog {
			top: calc(var(--hud-safe-t) + var(--hud-gap));
			width: calc(100% - var(--hud-gap) * 2);
			border-radius: 18px;
		}
	}
</style>
