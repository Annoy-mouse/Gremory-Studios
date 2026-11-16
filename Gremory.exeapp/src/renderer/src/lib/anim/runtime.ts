/**
 * Gremory Studio animation runtime (PixiJS 8 + GSAP 3).
 *
 * Builds a Pixi container and a GSAP timeline from an animation exported by
 * Gremory Studio's Animation Studio. Studio's editor uses this exact file, so
 * what you preview in Studio is what plays in the game.
 *
 *   import { buildAnimation } from './gremoryAnimation';
 *   import doc from './symbol-pop.json';
 *   const anim = buildAnimation(doc, { 'h1.png': texture });
 *   stage.addChild(anim.root);
 *   anim.timeline.play();
 *   // later: anim.destroy();
 */
import { BlurFilter, Container, Graphics, Sprite, Texture } from 'pixi.js';
import { gsap } from 'gsap';

export type GremoryAnimProp = 'x' | 'y' | 'scaleX' | 'scaleY' | 'rotation' | 'alpha' | 'tint' | 'blur';

export interface GremoryKeyframe {
	t: number;
	value: number;
	ease: string;
}

export interface GremoryAnimLayer {
	id: string;
	name: string;
	asset: string | null;
	shape: 'rect' | 'circle' | 'star' | null;
	color: string;
	width: number;
	height: number;
	pivotX: number;
	pivotY: number;
	visible: boolean;
	blend: 'normal' | 'add' | 'screen' | 'multiply';
	base: Record<GremoryAnimProp, number>;
	tracks: Partial<Record<GremoryAnimProp, GremoryKeyframe[]>>;
}

export interface GremoryAnimationDoc {
	id: string;
	name: string;
	width: number;
	height: number;
	duration: number;
	loop: boolean;
	speed: number;
	layers: GremoryAnimLayer[];
}

export interface GremoryAnimation {
	root: Container;
	timeline: gsap.core.Timeline;
	/** Display object per layer id. */
	nodes: Map<string, Container>;
	/** Re-applies the current animated values to the display objects. */
	render(): void;
	destroy(): void;
}

interface LayerState {
	x: number;
	y: number;
	scaleX: number;
	scaleY: number;
	rotation: number;
	alpha: number;
	tintR: number;
	tintG: number;
	tintB: number;
	blur: number;
}

const split = (c: number) => ({ r: (c >> 16) & 255, g: (c >> 8) & 255, b: c & 255 });

function drawShape(layer: GremoryAnimLayer): Graphics {
	const g = new Graphics();
	const w = layer.width;
	const h = layer.height;
	if (layer.shape === 'circle') g.ellipse(w / 2, h / 2, w / 2, h / 2);
	else if (layer.shape === 'star') {
		const pts: number[] = [];
		for (let i = 0; i < 10; i++) {
			const r = i % 2 === 0 ? 0.5 : 0.22;
			const a = -Math.PI / 2 + (i * Math.PI) / 5;
			pts.push(w / 2 + Math.cos(a) * r * w, h / 2 + Math.sin(a) * r * h);
		}
		g.poly(pts);
	} else g.rect(0, 0, w, h);
	// Shapes are drawn white and coloured with tint, so colour keyframes work the same as on images.
	g.fill(0xffffff);
	return g;
}

/** Builds the scene and its timeline. The timeline starts paused at 0. */
export function buildAnimation(doc: GremoryAnimationDoc, textures: Record<string, Texture>): GremoryAnimation {
	const root = new Container();
	root.label = `gremory-animation:${doc.id}`;
	const nodes = new Map<string, Container>();
	const states: { layer: GremoryAnimLayer; node: Container; view: Sprite | Graphics; blur: BlurFilter | null; s: LayerState }[] = [];

	for (const layer of doc.layers) {
		const node = new Container();
		node.label = layer.name;
		let view: Sprite | Graphics;
		if (layer.asset) {
			const tex = textures[layer.asset] ?? Texture.WHITE;
			const sp = new Sprite(tex);
			sp.width = layer.width;
			sp.height = layer.height;
			view = sp;
		} else view = drawShape(layer);
		view.blendMode = layer.blend;
		view.position.set(-layer.pivotX * layer.width, -layer.pivotY * layer.height);
		node.addChild(view);
		node.visible = layer.visible;
		root.addChild(node);
		nodes.set(layer.id, node);
		const tint = split(layer.base.tint);
		const s: LayerState = {
			x: layer.base.x,
			y: layer.base.y,
			scaleX: layer.base.scaleX,
			scaleY: layer.base.scaleY,
			rotation: layer.base.rotation,
			alpha: layer.base.alpha,
			tintR: tint.r,
			tintG: tint.g,
			tintB: tint.b,
			blur: layer.base.blur,
		};
		states.push({ layer, node, view, blur: null, s });
	}

	const apply = () => {
		for (const st of states) {
			const { node, view, s } = st;
			node.position.set(s.x, s.y);
			node.scale.set(s.scaleX, s.scaleY);
			node.rotation = (s.rotation * Math.PI) / 180;
			node.alpha = Math.max(0, Math.min(1, s.alpha));
			view.tint = (Math.round(s.tintR) << 16) | (Math.round(s.tintG) << 8) | Math.round(s.tintB);
			if (s.blur > 0.05) {
				if (!st.blur) {
					st.blur = new BlurFilter({ strength: s.blur, quality: 3 });
					node.filters = [st.blur];
				}
				st.blur.strength = s.blur;
			} else if (st.blur) {
				node.filters = [];
				st.blur.destroy();
				st.blur = null;
			}
		}
	};

	const tl = gsap.timeline({ paused: true, repeat: doc.loop ? -1 : 0, onUpdate: apply });
	tl.timeScale(doc.speed > 0 ? doc.speed : 1);
	for (const { layer, s } of states) {
		for (const [prop, track] of Object.entries(layer.tracks) as [GremoryAnimProp, GremoryKeyframe[]][]) {
			if (!track?.length) continue;
			const keys = [...track].sort((a, b) => a.t - b.t);
			const vars = (v: number): gsap.TweenVars => {
				if (prop === 'tint') {
					const c = split(v);
					return { tintR: c.r, tintG: c.g, tintB: c.b };
				}
				return { [prop]: v };
			};
			// Hold the first keyframe's value from the start.
			tl.set(s, vars(keys[0].value), 0);
			for (let i = 1; i < keys.length; i++) {
				const dur = Math.max(0.0001, keys[i].t - keys[i - 1].t);
				tl.to(s, { ...vars(keys[i].value), duration: dur, ease: keys[i].ease || 'none', immediateRender: false }, keys[i - 1].t);
			}
		}
	}
	// The timeline always lasts the document's full duration, even if the last keyframe is earlier.
	if (tl.duration() < doc.duration) tl.set({}, {}, doc.duration);
	tl.seek(0, false);
	apply();

	return {
		root,
		timeline: tl,
		nodes,
		render: apply,
		destroy() {
			tl.kill();
			for (const st of states) st.blur?.destroy();
			root.destroy({ children: true });
		},
	};
}
