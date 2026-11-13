<script lang="ts" module>
	// Gremory HUD icon set. One 24×24 grid, 2px round strokes, optically centred on (12, 12).
	export type HudIconName =
		| 'spin'
		| 'stop'
		| 'autoplay'
		| 'turbo'
		| 'menu'
		| 'close'
		| 'plus'
		| 'minus'
		| 'sound'
		| 'soundOff'
		| 'music'
		| 'musicOff'
		| 'info'
		| 'history'
		| 'rules'
		| 'bonus'
		| 'check'
		| 'chevron';

	// one blade of the spin pinwheel: an arc from 12 o'clock sweeping clockwise 74°, with an arrow head (gap between blades)
	const r = 7.2;
	const a0 = (-90 * Math.PI) / 180;
	const a1 = (-16 * Math.PI) / 180;
	const p = (a: number) => `${(12 + r * Math.cos(a)).toFixed(2)} ${(12 + r * Math.sin(a)).toFixed(2)}`;
	const tip = { x: 12 + r * Math.cos(a1), y: 12 + r * Math.sin(a1) };
	// arrow head pointing along the tangent (clockwise) at the arc's end
	const t = { x: -Math.sin(a1), y: Math.cos(a1) };
	const n = { x: Math.cos(a1), y: Math.sin(a1) };
	const head = [
		[tip.x + t.x * 4.4, tip.y + t.y * 4.4],
		[tip.x - n.x * 3.2, tip.y - n.y * 3.2],
		[tip.x + n.x * 3.2, tip.y + n.y * 3.2],
	]
		.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`)
		.join(' ');
	export const SPIN_BLADE = { arc: `M ${p(a0)} A ${r} ${r} 0 0 1 ${p(a1)}`, head };

	// spin glyph: a point-up pentagram inside a ring, drawn as one continuous line (order 0-2-4-1-3)
	const pr = 8.6;
	const pts = [0, 1, 2, 3, 4].map((k) => {
		const a = ((-90 + k * 72) * Math.PI) / 180;
		return `${(12 + pr * Math.cos(a)).toFixed(2)} ${(12 + pr * Math.sin(a)).toFixed(2)}`;
	});
	export const PENTAGRAM = `M ${pts[0]} L ${pts[2]} L ${pts[4]} L ${pts[1]} L ${pts[3]} Z`;
</script>

<script lang="ts">
	type Props = { name: HudIconName; size?: number | string; class?: string };
	const { name, size = 24, class: cls = '' }: Props = $props();
</script>

<svg
	class="hud-icon {cls}"
	width={size}
	height={size}
	viewBox="0 0 24 24"
	fill="none"
	stroke="currentColor"
	stroke-width="2"
	stroke-linecap="round"
	stroke-linejoin="round"
	aria-hidden="true"
	focusable="false"
>
	{#if name === 'spin'}
		<circle cx="12" cy="12" r="10.4" stroke-width="1.7" />
		<path d={PENTAGRAM} stroke-width="1.7" stroke-linejoin="miter" stroke-miterlimit="10" />
		<circle cx="12" cy="12" r="1.3" fill="currentColor" stroke="none" />
	{:else if name === 'stop'}
		<rect x="6.5" y="6.5" width="11" height="11" rx="2.5" fill="currentColor" stroke="none" />
	{:else if name === 'autoplay'}
		<path d="M4.5 12a7.5 7.5 0 0 1 12.8-5.3" />
		<path d="M17.6 3.6v3.4h-3.4" />
		<path d="M19.5 12a7.5 7.5 0 0 1-12.8 5.3" />
		<path d="M6.4 20.4V17h3.4" />
		<path d="M10.3 9.3v5.4l4.4-2.7z" fill="currentColor" stroke-width="1.4" />
	{:else if name === 'turbo'}
		<path d="M13.2 2.8 5.6 13.4h5.6l-1 7.8 7.6-10.6h-5.6z" fill="currentColor" stroke-width="1.4" />
	{:else if name === 'menu'}
		<path d="M4 6.5h16" />
		<path d="M4 12h11" />
		<path d="M4 17.5h7" />
	{:else if name === 'close'}
		<path d="M6.5 6.5l11 11M17.5 6.5l-11 11" />
	{:else if name === 'plus'}
		<path d="M12 5.5v13M5.5 12h13" />
	{:else if name === 'minus'}
		<path d="M5.5 12h13" />
	{:else if name === 'sound' || name === 'soundOff'}
		<path d="M4 9.5h3.2L12 5.5v13l-4.8-4H4z" fill="currentColor" stroke-width="1.6" />
		{#if name === 'sound'}
			<path d="M15.5 9a4.2 4.2 0 0 1 0 6" />
			<path d="M18.2 6.5a8 8 0 0 1 0 11" />
		{:else}
			<path d="M15.5 9.5l5 5M20.5 9.5l-5 5" />
		{/if}
	{:else if name === 'music' || name === 'musicOff'}
		<path d="M9 17.5V6.2l10-2v11" />
		<circle cx="6.8" cy="17.6" r="2.3" fill="currentColor" />
		<circle cx="16.8" cy="15.4" r="2.3" fill="currentColor" />
		{#if name === 'musicOff'}<path d="M3.5 3.5l17 17" />{/if}
	{:else if name === 'info'}
		<circle cx="12" cy="12" r="8.5" />
		<path d="M12 11v5.5" />
		<circle cx="12" cy="7.8" r="0.6" fill="currentColor" />
	{:else if name === 'history'}
		<path d="M4.2 12a7.8 7.8 0 1 0 2.3-5.5" />
		<path d="M4 4.5V8h3.5" />
		<path d="M12 8v4.3l2.8 1.8" />
	{:else if name === 'rules'}
		<path d="M5 5.5c2.3-1 4.7-1 7 .4 2.3-1.4 4.7-1.4 7-.4v13c-2.3-1-4.7-1-7 .4-2.3-1.4-4.7-1.4-7-.4z" />
		<path d="M12 5.9v13" />
	{:else if name === 'bonus'}
		<path d="M12 3.5l2.4 5.1 5.6.7-4.1 3.9 1 5.5L12 16l-4.9 2.7 1-5.5L4 9.3l5.6-.7z" fill="currentColor" stroke-width="1.4" />
	{:else if name === 'check'}
		<path d="M5.5 12.5l4.2 4.2 8.8-9.4" />
	{:else if name === 'chevron'}
		<path d="M7 9.5l5 5 5-5" />
	{/if}
</svg>

<style>
	.hud-icon {
		display: block;
		flex: none;
		overflow: visible;
	}
</style>
