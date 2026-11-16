<script lang="ts">
	// Runs the animations-gsap self-test in the browser and lists the results.
	import { onMount } from 'svelte';
	import { runSelfTest, type SelfTestResult } from 'animations-gsap';

	let results = $state<SelfTestResult[]>([]);
	let ms = $state(0);
	const run = () => {
		const t0 = performance.now();
		results = runSelfTest();
		ms = Math.round(performance.now() - t0);
	};
	onMount(run);
	const passed = $derived(results.filter((r) => r.ok).length);
</script>

<div class="wrap">
	<h1>GSAP + PixiPlugin self test</h1>
	<p class:ok={passed === results.length} class="summary">
		{passed} / {results.length} checks passed ({ms} ms) <button onclick={run}>Run again</button>
	</p>
	<table>
		<tbody>
			{#each results as r}
				<tr class:fail={!r.ok}><td>{r.ok ? '✅' : '❌'}</td><td>{r.name}</td><td class="detail">{r.detail}</td></tr>
			{/each}
		</tbody>
	</table>
</div>

<style>
	.wrap { padding: 16px; font-family: system-ui, Arial, sans-serif; background: #0b1620; color: #fff; min-height: 100vh; box-sizing: border-box; }
	h1 { color: #ffd23f; font-size: 20px; margin: 0 0 8px; }
	.summary { font-weight: 700; color: #ff8a65; }
	.summary.ok { color: #7ee081; }
	button { margin-left: 12px; padding: 4px 10px; border-radius: 6px; border: 1px solid #d9a53b; background: #13263a; color: #fff; cursor: pointer; }
	table { border-collapse: collapse; font-size: 13px; }
	td { padding: 3px 10px; border-bottom: 1px solid rgba(255, 255, 255, 0.1); }
	tr.fail td { color: #ff8a65; }
	.detail { color: rgba(255, 255, 255, 0.65); }
</style>
