<script lang="ts">
	// The engine's notices in the HUD's own style: the error screen (RGS unreachable, session expired, bet refused, ...)
	// and "autoplay stopped" (low balance, loss limit, single-win limit). Engine code still opens them through
	// stateModal ({ name: 'error' } / { name: 'autoSpinMessage' }); render this in place of the engine's <Modals />.
	// Standalone (not inside GremoryHud), so it also shows before the HUD exists, e.g. a failed sign-in on load.
	import { stateBet, stateModal, stateUrlDerived, stateConfig } from 'state-shared';
	import { numberToCurrencyString } from 'utils-shared/amount';

	import HudPanel from './HudPanel.svelte';
	import { socialize } from './social';
	import { resolveTheme, themeStyle, type HudThemeName } from './themes';
	import type { HudTheme } from './types';

	type Props = { theme?: HudThemeName | HudTheme };
	const { theme = 'gremory' }: Props = $props();
	const t = $derived(resolveTheme(theme));

	type Notice = { title: string; lead: string; note?: string; detail?: string; reload?: boolean };

	// Stake RGS error codes, in plain words
	const RGS_ERRORS: Record<string, Notice> = {
		ERR_IS: { title: 'Session expired', lead: 'Your session has ended.', note: 'Reload the game to keep playing.', reload: true },
		ERR_ATE: { title: 'Session expired', lead: 'We couldn’t sign you in.', note: 'Reload the game to try again.', reload: true },
		ERR_IPB: { title: 'Balance too low', lead: 'Your balance is too low for this bet.', note: 'Lower your bet or add funds.' },
		ERR_GLE: { title: 'Limit reached', lead: 'You’ve reached a gambling limit you set.', note: 'You can’t place more bets right now.' },
		ERR_LOC: { title: 'Not available', lead: 'This game isn’t available in your location.' },
		ERR_BE: { title: 'Bet not placed', lead: 'Your bet couldn’t be placed.', note: 'Nothing was taken from your balance. Please try again.' },
		ERR_VAL: { title: 'Bet not placed', lead: 'Your bet couldn’t be placed.', note: 'Please try again.' },
	};

	const text = (v: unknown) => (typeof v === 'string' ? v : v == null ? '' : JSON.stringify(v));

	const notice = $derived.by((): Notice | null => {
		const m = stateModal.modal;
		if (m?.name === 'autoSpinMessage') {
			if (m.message === 'lossLimitReached')
				return {
					title: 'Autoplay stopped',
					lead: 'You reached your loss limit.',
					note: Number.isFinite(stateBet.autoSpinsLossLimitAmount) ? `Limit: ${numberToCurrencyString(stateBet.autoSpinsLossLimitAmount)}` : undefined,
				};
			if (m.message === 'singleWinLimitReached')
				return {
					title: 'Autoplay stopped',
					lead: 'A single win reached your limit.',
					note: Number.isFinite(stateBet.autoSpinsSingleWinLimitAmount) ? `Limit: ${numberToCurrencyString(stateBet.autoSpinsSingleWinLimitAmount)}` : undefined,
				};
			return { title: 'Autoplay stopped', lead: 'Your balance is too low for another spin.' };
		}
		if (m?.name === 'error') {
			const e = (m as { error?: unknown }).error as { error?: unknown; message?: unknown } | string | undefined;
			const code = typeof e === 'object' && e ? text(e.error) : '';
			const raw = typeof e === 'object' && e ? text(e.message ?? e.error ?? e) : text(e);
			const known = RGS_ERRORS[code.toUpperCase()];
			if (known) return { ...known, detail: [code, raw].filter(Boolean).join(' · ') };
			if (/fetch|network|load failed/i.test(raw) || /fetch|network/i.test(text(e)))
				return {
					title: 'Connection problem',
					lead: 'We can’t reach the game server.',
					note: 'Check your connection, then reload the game.',
					detail: raw || text(e),
					reload: true,
				};
			return {
				title: 'Something went wrong',
				lead: 'The game hit a problem.',
				note: 'Reload the game to continue. Any round in progress is kept.',
				detail: [code, raw].filter(Boolean).join(' · ') || undefined,
				reload: true,
			};
		}
		return null;
	});

	const close = () => (stateModal.modal = null);
	$effect(() => {
		if (!notice) return;
		queueMicrotask(() => document.getElementById('hud-notice-go')?.focus());
	});
</script>

{#if notice}
	<div class="hud-notices" style={themeStyle(t)} data-theme={t.name} use:socialize={stateUrlDerived.social() || stateConfig.jurisdiction.socialCasino}>
		<div class="frame">
			<HudPanel id="hud-notice" title={notice.title} variant="dialog" align="center" compact onclose={close}>
				<div class="body" role="alert">
					<p class="lead">{notice.lead}</p>
					{#if notice.note}<p class="note">{notice.note}</p>{/if}
					<div class="actions">
						{#if notice.reload}
							<button id="hud-notice-go" type="button" class="go" onclick={() => location.reload()}>Reload game</button>
							<button type="button" class="go ghost" onclick={close}>Close</button>
						{:else}
							<button id="hud-notice-go" type="button" class="go" onclick={close}>OK</button>
						{/if}
					</div>
					{#if notice.detail}<p class="detail">{notice.detail}</p>{/if}
				</div>
			</HudPanel>
		</div>
	</div>
{/if}

<style>
	/* the same root as GremoryHud, so HudPanel looks exactly like the HUD's own dialogs */
	.hud-notices {
		position: fixed;
		inset: 0;
		z-index: 60;
		text-rendering: geometricPrecision;
		font-variant-numeric: tabular-nums;
		pointer-events: none;
		container: hud / inline-size;
		color: var(--hud-text);
		font-family: var(--hud-font, 'proxima-nova', 'Segoe UI', system-ui, -apple-system, sans-serif);
		-webkit-font-smoothing: antialiased;
		-moz-osx-font-smoothing: grayscale;
		-webkit-tap-highlight-color: transparent;
	}
	.frame {
		position: absolute;
		inset: 0;
		--hud-bar-h: 0px;
		--hud-spin: 0px;
		--hud-lift: 0px;
		--hud-gap: 12px;
		--hud-safe-b: env(safe-area-inset-bottom, 0px);
		--hud-safe-t: env(safe-area-inset-top, 0px);
		zoom: var(--hud-zoom, 1);
	}
	.frame > :global(*) {
		pointer-events: auto;
	}
	.body {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 10px;
		text-align: center;
		max-width: 300px;
		margin: 0 auto;
	}
	.lead {
		margin: 0;
		font-size: 15px;
		font-weight: 900;
	}
	.note {
		margin: 0;
		font-size: 12px;
		color: var(--hud-muted);
		line-height: 1.45;
	}
	.actions {
		display: grid;
		gap: 6px;
		width: 100%;
		margin-top: 2px;
	}
	.go {
		width: 100%;
		min-height: 40px;
		border: 0;
		border-radius: 10px;
		background: var(--hud-accent);
		color: var(--hud-accent-ink);
		font: inherit;
		font-size: 13px;
		font-weight: 900;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		cursor: pointer;
	}
	.go.ghost {
		background: rgba(255, 255, 255, 0.08);
		color: var(--hud-text);
	}
	.detail {
		margin: 2px 0 0;
		max-width: 100%;
		font-size: 10px;
		line-height: 1.4;
		color: var(--hud-muted);
		opacity: 0.7;
		overflow-wrap: anywhere;
	}
</style>
