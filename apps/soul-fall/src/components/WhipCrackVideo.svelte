<script lang="ts" module>
	import * as PIXI from 'pixi.js';

	// The whip crack video is stacked: her colour (already multiplied by her mask) in the top half of each
	// frame, her see-through mask as grey in the bottom half (art/characters/build_whip_crack.py). This
	// quad shows the top half and takes its see-through-ness from the bottom half, on the graphics card.
	const vertex = `
		in vec2 aPosition;
		in vec2 aUV;
		out vec2 vUV;
		out float vAlpha;
		uniform mat3 uProjectionMatrix;
		uniform mat3 uWorldTransformMatrix;
		uniform mat3 uTransformMatrix;
		uniform vec4 uColor;
		void main() {
			mat3 mvp = uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix;
			gl_Position = vec4((mvp * vec3(aPosition, 1.0)).xy, 0.0, 1.0);
			vUV = aUV;
			vAlpha = uColor.a;
		}
	`;
	const fragment = `
		in vec2 vUV;
		in float vAlpha;
		out vec4 finalColor;
		uniform sampler2D uTexture;
		void main() {
			vec3 colour = texture(uTexture, vUV).rgb;
			// the video's compression leaves a faint haze in clear areas: snap those to clear
			float mask = clamp((texture(uTexture, vUV + vec2(0.0, 0.5)).r - 0.03) / 0.95, 0.0, 1.0);
			finalColor = vec4(min(colour, vec3(mask)), mask) * vAlpha;
		}
	`;
</script>

<script lang="ts">
	import { getContextParent } from 'pixi-svelte';

	// the video's texture lives as long as the game (StyxCrack owns it): this only draws it
	type Props = { source: PIXI.VideoSource; width: number; height: number; x: number; y: number };
	const props: Props = $props();

	const parentContext = getContextParent();
	const mesh = new PIXI.Mesh({
		geometry: new PIXI.MeshGeometry({
			positions: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]),
			uvs: new Float32Array([0, 0, 1, 0, 1, 0.5, 0, 0.5]),
			indices: new Uint32Array([0, 1, 2, 0, 2, 3]),
		}),
		shader: PIXI.Shader.from({ gl: { vertex, fragment }, resources: { uTexture: props.source } }),
	});

	$effect(() => {
		mesh.position.set(props.x, props.y);
		mesh.scale.set(props.width, props.height);
	});

	parentContext.addToParent(mesh);
</script>
