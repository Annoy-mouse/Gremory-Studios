<script lang="ts">
	// The HUD's slider: a thick track filled in the game's colour with a round white handle (bet, volumes).
	type Props = {
		label: string;
		value: number;
		max: number;
		step?: number;
		valueText?: string;
		disabled?: boolean;
		/** on a white panel */
		light?: boolean;
		oninput: (v: number) => void;
		onchange?: () => void;
	};
	const { label, value, max, step = 1, valueText, disabled = false, light = false, oninput, onchange }: Props = $props();
	const at = $derived(max > 0 ? value / max : 0);
	let el: HTMLInputElement;
	// a move the game refuses (a bet above the balance) puts the handle back where the value really is
	const move = () => {
		oninput(Number(el.value));
		queueMicrotask(() => el && (el.value = String(value)));
	};
</script>

<input
	bind:this={el}
	type="range"
	class:light
	min="0"
	{max}
	{step}
	{value}
	{disabled}
	aria-label={label}
	aria-valuetext={valueText}
	style="--at: calc(14px + (100% - 28px) * {at})"
	oninput={move}
	{onchange}
/>

<style>
	input {
		-webkit-appearance: none;
		appearance: none;
		display: block;
		width: 100%;
		height: 32px;
		margin: 0;
		background: none;
		cursor: pointer;
		touch-action: pan-y;
		--edge: #fff;
		--rest: rgba(255, 255, 255, 0.2);
	}
	input.light {
		--edge: #08070a;
		--rest: #d9d8dc;
	}
	input:focus-visible {
		outline: 3px solid var(--hud-focus, #ffcf4a);
		outline-offset: 1px;
		border-radius: 10px;
	}
	input::-webkit-slider-runnable-track {
		box-sizing: border-box;
		height: 14px;
		border: 3px solid var(--edge);
		border-radius: 8px;
		background: linear-gradient(to right, var(--gh-tile) var(--at), var(--rest) var(--at));
	}
	input::-moz-range-track {
		box-sizing: border-box;
		height: 14px;
		border: 3px solid var(--edge);
		border-radius: 8px;
		background: linear-gradient(to right, var(--gh-tile) var(--at), var(--rest) var(--at));
	}
	input::-webkit-slider-thumb {
		-webkit-appearance: none;
		box-sizing: border-box;
		width: 28px;
		height: 28px;
		margin-top: -10px;
		border: 3px solid #08070a;
		border-radius: 50%;
		background: #fff;
	}
	input::-moz-range-thumb {
		box-sizing: border-box;
		width: 28px;
		height: 28px;
		border: 3px solid #08070a;
		border-radius: 50%;
		background: #fff;
	}
	input:disabled {
		opacity: 0.45;
		cursor: not-allowed;
	}
</style>
