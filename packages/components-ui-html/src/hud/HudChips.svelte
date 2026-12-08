<script lang="ts" generics="T">
	// A row of choice chips with radio-group semantics: one selected, arrow keys move, roving tabindex.
	import { gsap, dur } from './motion';

	type Option = { value: T; label: string; ariaLabel?: string; disabled?: boolean };
	type Props = { label: string; options: Option[]; value: T; onchange: (v: T) => void; columns?: number };
	const props: Props = $props();

	let group: HTMLElement;
	const selectedIndex = $derived(props.options.findIndex((o) => o.value === props.value));

	const choose = (i: number, focus = false) => {
		const o = props.options[i];
		if (!o || o.disabled) return;
		props.onchange(o.value);
		const btn = group.querySelectorAll<HTMLButtonElement>('button')[i];
		if (focus) btn?.focus();
		if (btn) gsap.fromTo(btn, { scale: 0.9 }, { scale: 1, duration: dur(0.3), ease: 'back.out(3)', overwrite: true });
	};

	const onkeydown = (e: KeyboardEvent, i: number) => {
		const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
		if (!step) return;
		e.preventDefault();
		let j = i;
		for (let k = 0; k < props.options.length; k++) {
			j = (j + step + props.options.length) % props.options.length;
			if (!props.options[j].disabled) break;
		}
		choose(j, true);
	};
</script>

<div
	bind:this={group}
	class="chips"
	role="radiogroup"
	aria-label={props.label}
	style="--cols:{props.columns ?? 4}"
>
	{#each props.options as o, i}
		<button
			type="button"
			role="radio"
			class="chip"
			aria-checked={i === selectedIndex}
			aria-label={o.ariaLabel}
			tabindex={i === (selectedIndex < 0 ? 0 : selectedIndex) ? 0 : -1}
			disabled={o.disabled}
			onclick={() => choose(i)}
			onkeydown={(e) => onkeydown(e, i)}
		>
			{o.label}
		</button>
	{/each}
</div>

<style>
	.chips {
		display: grid;
		grid-template-columns: repeat(var(--cols), minmax(0, 1fr));
		gap: 8px;
	}
	.chip {
		min-height: 40px;
		padding: 0 8px;
		border-radius: 12px;
		border: 1px solid var(--hud-line);
		background: rgba(255, 255, 255, 0.05);
		color: var(--hud-text);
		font: inherit;
		font-size: 14px;
		font-weight: 700;
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
		cursor: pointer;
		transition:
			background 0.15s,
			border-color 0.15s,
			color 0.15s;
	}
	.chip:hover:not(:disabled) {
		background: rgba(255, 255, 255, 0.1);
	}
	.chip[aria-checked='true'] {
		background: var(--hud-accent);
		border-color: var(--hud-accent);
		color: var(--hud-accent-ink);
		box-shadow: 0 0 0 4px var(--hud-accent-soft);
	}
	.chip:disabled {
		opacity: 0.35;
		cursor: not-allowed;
	}
</style>
