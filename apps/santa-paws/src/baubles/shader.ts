// The bauble body shader: draws the lit sphere and turns its surface like a globe.
//
// The paint and gold textures are static renders with fixed lighting. For each pixel the shader works out where
// that point lies on the sphere (longitude / latitude), adds the spin angle, and looks up the gold pattern and the
// lettering there. So decoration and number travel around the ball while highlights and shading stay put, which
// is what a real ornament does when it turns on its string. The number is hidden on the back while spinning and
// rotates into view as the spin slows. WebGL (PixiJS 8 GlProgram).
import { GlProgram, Shader, type Texture } from 'pixi.js';

const vertex = /* glsl */ `
in vec2 aPosition;
in vec2 aUV;
out vec2 vUV;
uniform mat3 uProjectionMatrix;
uniform mat3 uWorldTransformMatrix;
uniform mat3 uTransformMatrix;
void main() {
	mat3 mvp = uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix;
	gl_Position = vec4((mvp * vec3(aPosition, 1.0)).xy, 0.0, 1.0);
	vUV = aUV;
}`;

const fragment = /* glsl */ `
in vec2 vUV;
uniform sampler2D uBody;
uniform sampler2D uPattern;
uniform sampler2D uText;
uniform vec4 uPaintRect;   // atlas rects (uv): x, y, w, h
uniform vec4 uGoldRect;
uniform vec4 uPatRect;
uniform vec4 uTextRect;
uniform vec3 uSphere;      // sphere centre (x, y) and radius in frame uv
uniform vec2 uTextSpan;    // lettering half-extent on the sphere: longitude, latitude (radians)
uniform float uRot;        // spin angle (radians); 0 = lettering faces the player
uniform float uTextScale;  // heartbeat
uniform float uShine;      // light sweep across the lettering (-0.5 .. 1.5)
uniform float uGlow;       // brief brightening of the lettering
uniform float uAlpha;

const float PI = 3.14159265;

void main() {
	vec4 col = texture2D(uBody, uPaintRect.xy + vUV * uPaintRect.zw);
	vec2 q = (vUV - uSphere.xy) / uSphere.z;
	float d2 = dot(q, q);
	if (d2 < 1.0 && col.a > 0.0) {
		float z = sqrt(1.0 - d2);
		float lon = atan(q.x, z) + uRot;
		float lat = asin(clamp(-q.y, -1.0, 1.0));
		// gold decoration
		float u = fract(lon / (2.0 * PI) + 0.5);
		float v = 0.5 - lat / PI;
		float pa = texture2D(uPattern, uPatRect.xy + vec2(u, v) * uPatRect.zw).a;
		vec4 gold = texture2D(uBody, uGoldRect.xy + vUV * uGoldRect.zw);
		col = mix(col, gold, pa * col.a);
		// lettering, wrapped onto the front of the sphere
		float lw = mod(lon + PI, 2.0 * PI) - PI;
		vec2 t = vec2(lw / (2.0 * uTextSpan.x), -lat / (2.0 * uTextSpan.y)) / uTextScale + 0.5;
		if (t.x > 0.0 && t.x < 1.0 && t.y > 0.0 && t.y < 1.0) {
			vec4 tx = texture2D(uText, uTextRect.xy + t * uTextRect.zw);
			float light = mix(0.5, 1.0, smoothstep(0.0, 0.8, z));
			float band = smoothstep(0.1, 0.0, abs(t.x - uShine + (t.y - 0.5) * 0.45));
			tx.rgb = tx.rgb * light + (band * 0.55 + uGlow) * tx.a;
			col = tx + col * (1.0 - tx.a);
		}
	}
	gl_FragColor = col * uAlpha;
}`;

let program: GlProgram | undefined;

export type BaubleShaderTextures = { body: Texture; pattern: Texture; text: Texture };

export const createBaubleShader = (tex: BaubleShaderTextures) => {
	program ??= GlProgram.from({ vertex, fragment, name: 'gremory-bauble' });
	return new Shader({
		glProgram: program,
		resources: {
			uBody: tex.body.source,
			uPattern: tex.pattern.source,
			uText: tex.text.source,
			baubleUniforms: {
				uPaintRect: { value: new Float32Array(4), type: 'vec4<f32>' },
				uGoldRect: { value: new Float32Array(4), type: 'vec4<f32>' },
				uPatRect: { value: new Float32Array(4), type: 'vec4<f32>' },
				uTextRect: { value: new Float32Array(4), type: 'vec4<f32>' },
				uSphere: { value: new Float32Array(3), type: 'vec3<f32>' },
				uTextSpan: { value: new Float32Array(2), type: 'vec2<f32>' },
				uRot: { value: 0, type: 'f32' },
				uTextScale: { value: 1, type: 'f32' },
				uShine: { value: -1, type: 'f32' },
				uGlow: { value: 0, type: 'f32' },
				uAlpha: { value: 1, type: 'f32' },
			},
		},
	});
};

/** the uniform values of one bauble's shader (GSAP animates these directly) */
export type BaubleUniforms = {
	uPaintRect: Float32Array;
	uGoldRect: Float32Array;
	uPatRect: Float32Array;
	uTextRect: Float32Array;
	uSphere: Float32Array;
	uTextSpan: Float32Array;
	uRot: number;
	uTextScale: number;
	uShine: number;
	uGlow: number;
	uAlpha: number;
};

export const uniformsOf = (shader: Shader) => (shader.resources.baubleUniforms as { uniforms: BaubleUniforms }).uniforms;
