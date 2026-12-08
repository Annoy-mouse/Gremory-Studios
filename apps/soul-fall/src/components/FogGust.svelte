<script lang="ts">
	// The fog blown off opening cells (game/fogGust.svelte.ts): soft puffs of cloud or smoke that drift
	// outward over the board, above the symbols, and thin out. Lives in a board container, so it lines up
	// with BoardZones' cells. A tap to finish clears them at once.
	import * as PIXI from 'pixi.js';
	import { Graphics, getContextApp } from 'pixi-svelte';

	import { fogGust, stepPuffs, clearPuffs, PUFF_COLOR } from '../game/fogGust.svelte';
	import { isSkipping } from '../game/skip';

	// a soft, slightly lumpy blot (three overlapping round gradients), tinted per zone
	const puff = (() => {
		const c = document.createElement('canvas');
		c.width = c.height = 128;
		const g = c.getContext('2d')!;
		for (const [x, y, r] of [
			[64, 64, 52],
			[48, 56, 34],
			[80, 72, 36],
		]) {
			const grad = g.createRadialGradient(x, y, 0, x, y, r);
			grad.addColorStop(0, 'rgba(255,255,255,0.75)');
			grad.addColorStop(0.6, 'rgba(255,255,255,0.3)');
			grad.addColorStop(1, 'rgba(255,255,255,0)');
			g.fillStyle = grad;
			g.fillRect(0, 0, 128, 128);
		}
		return PIXI.Texture.from(c);
	})();

	// Jessica's puffs: golden cloud puffs off Heaven's cells, her smoke tiles off Hell's (the code-drawn
	// blot stays as the fallback, tinted, for the Earth row)
	const app = getContextApp();
	const tex = (key: string) => app.stateApp.loadedAssets?.[key] as PIXI.Texture | undefined;
	const art = (color: number, i: number) =>
		color === PUFF_COLOR.heaven
			? tex(`fogtile.puff.${i % 5}`)
			: color === PUFF_COLOR.hell
				? tex(`fogtile.hell.${i % 5}`)
				: undefined;

	let now = $state(performance.now());
	$effect(() => {
		let last = performance.now();
		let frame = requestAnimationFrame(function tick(t) {
			const dt = Math.min(100, t - last);
			last = t;
			now = t;
			if (isSkipping()) clearPuffs();
			else stepPuffs(t, dt);
			frame = requestAnimationFrame(tick);
		});
		return () => cancelAnimationFrame(frame);
	});
</script>

{#if fogGust.puffs.length}
	<Graphics
		draw={(g: any) => {
			for (const [i, p] of fogGust.puffs.entries()) {
				const k = (now - p.start) / p.life;
				if (k < 0 || k >= 1) continue;
				const d = p.size * (1 + 0.9 * k);
				g.save();
				g.translateTransform(p.x, p.y);
				g.rotateTransform(p.spin * k);
				g.setFillStyle({ alpha: 0.7 * (1 - k) ** 1.5 });
				const own = art(p.color, i);
				g.texture(own ?? puff, own ? 0xffffff : p.color, -d / 2, -d / 2, d, d);
				g.restore();
			}
		}}
	/>
{/if}
