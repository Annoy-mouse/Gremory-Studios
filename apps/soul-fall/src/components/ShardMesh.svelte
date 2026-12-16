<script lang="ts" module>
	// One shard of a shattering symbol: a triangle cut from the symbol's own picture (a mesh, so the
	// cut can be any shape, unlike a rectangular sub-texture). `points` are the triangle's corners in
	// the picture's 0..1 space; `size` is the picture's drawn width and height.
	import * as PIXI from 'pixi.js';
	export type Props = {
		texture: PIXI.Texture;
		points: [number, number][];
		size: [number, number];
		x?: number;
		y?: number;
		rotation?: number;
		scale?: number;
		alpha?: number;
	};
</script>

<script lang="ts">
	import { getContextParent } from 'pixi-svelte';

	const props: Props = $props();
	const parent = getContextParent();

	// the triangle around its own centre, so it spins about itself
	const [w, h] = props.size;
	const cx = props.points.reduce((a, p) => a + p[0], 0) / props.points.length;
	const cy = props.points.reduce((a, p) => a + p[1], 0) / props.points.length;
	const vertices = new Float32Array(props.points.flatMap(([u, v]) => [(u - cx) * w, (v - cy) * h]));
	const uvs = new Float32Array(props.points.flat());
	const indices = new Uint32Array(props.points.length === 3 ? [0, 1, 2] : [0, 1, 2, 0, 2, 3]);
	const mesh = new PIXI.MeshSimple({ texture: props.texture, vertices, uvs, indices });

	$effect(() => {
		mesh.x = props.x ?? 0;
		mesh.y = props.y ?? 0;
		mesh.rotation = props.rotation ?? 0;
		mesh.scale.set(props.scale ?? 1);
		mesh.alpha = props.alpha ?? 1;
	});

	parent.addToParent(mesh);
</script>
