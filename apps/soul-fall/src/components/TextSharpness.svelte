<script lang="ts" module>
	import { BitmapFontManager } from 'pixi.js';
	// Bitmap text (win amounts, counters) is drawn from glyphs Pixi paints once at 100 px. At 3.2x camera
	// zoom on a 2x screen a 23 px number is about 150 px tall, so the glyphs were stretched; painting them
	// at 200 px keeps them sharp. Set before any bitmap font is made.
	BitmapFontManager.defaultOptions.resolution = 2;
</script>

<script lang="ts">
	// Crisp text at any zoom. Pixi draws a Text into a picture at the screen's pixel density, but the
	// camera (up to 3.2x) and the layout then scale that picture up, so win amounts, the Scatter's "S"
	// and the soul values came out soft (animation audit, Dec 16 2026). A few times a second this sets
	// each Text's resolution from its real on-screen scale, in half steps so the camera's glides don't
	// redraw text every frame. Soul Fall only; renders nothing.
	import { onMount } from 'svelte';
	import { Text, type Container } from 'pixi.js';
	import { getContextApp } from 'pixi-svelte';

	const app = getContextApp();
	const MAX = 6; // a 2.5x screen at 2.4x zoom; more costs memory and shows no difference

	const sharpen = (node: Container, density: number) => {
		if (node instanceof Text && node.visible) {
			const m = node.worldTransform;
			const scale = Math.hypot(m.a, m.b);
			const want = Math.min(MAX, Math.max(1, Math.ceil(density * scale * 2) / 2));
			if (node.resolution !== want) node.resolution = want;
		}
		for (const child of node.children) sharpen(child as Container, density);
	};

	onMount(() => {
		const timer = setInterval(() => {
			const pixi = app.stateApp.pixiApplication;
			if (pixi?.stage) sharpen(pixi.stage, pixi.renderer.resolution);
		}, 300);
		return () => clearInterval(timer);
	});
</script>
