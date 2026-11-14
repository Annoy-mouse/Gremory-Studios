// The Santa Akita's rig: his painting drawn as a dense mesh whose vertices are bent every frame, so parts of one
// picture move on their own with no seams - head (with his hat) tilts and nods from the neck, ears twitch and
// flatten, eyes blink (the eye area squashes shut), the mouth pants, the chest breathes and the tail wags.
// All motion comes from the numbers in `p`, which GSAP animates (FrostSymbol: idle, landing, win).
// Feature points come from art/frost/source/AKITA/layout.json ('rig'), converted to tile fractions by build_atlas.py.
import { MeshPlane, Rectangle, Texture } from 'pixi.js';

export type AkitaRigMeta = {
	/** the dog's area in the core tile: x, y, w, h (tile fractions) */
	crop: [number, number, number, number];
	points: Record<string, [number, number]>;
	radii: Record<string, number>;
};

export type AkitaPose = { tilt: number; nod: number; breathe: number; blink: number; earL: number; earR: number; tail: number; wag: number; pant: number; pawL: number; pawR: number; hip: number };
export const restPose = (): AkitaPose => ({ tilt: 0, nod: 0, breathe: 0, blink: 0, earL: 0, earR: 0, tail: 0, wag: 0, pant: 0, pawL: 0, pawR: 0, hip: 0 });

type Pt = { x: number; y: number };
const smooth = (e0: number, e1: number, x: number) => {
	const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
	return t * t * (3 - 2 * t);
};

export class AkitaRig {
	readonly mesh: MeshPlane;
	/** the pose: GSAP animates these */
	readonly p: AkitaPose = restPose();
	/** pixels of the whole tile (the mesh covers only the dog's crop of it) */
	readonly tilePx: number;
	readonly crop: AkitaRigMeta['crop'];
	private orig: Float32Array;
	private pts: Record<string, Pt>;
	private r: Record<string, number>;
	private last = '';

	constructor(tile: Texture, meta: AkitaRigMeta, quality: 'hd' | 'sd') {
		const f = tile.frame;
		const T = f.width;
		this.tilePx = T;
		this.crop = meta.crop;
		const [cx, cy, cw, ch] = meta.crop;
		const tex = new Texture({ source: tile.source, frame: new Rectangle(f.x + cx * T, f.y + cy * T, cw * T, ch * T) });
		const n = quality === 'hd' ? 56 : 36;
		this.mesh = new MeshPlane({ texture: tex, verticesX: n, verticesY: n });
		this.orig = new Float32Array(this.mesh.geometry.positions);
		this.pts = Object.fromEntries(Object.entries(meta.points).map(([k, [x, y]]) => [k, { x: (x - cx) * T, y: (y - cy) * T }]));
		this.r = Object.fromEntries(Object.entries(meta.radii).map(([k, v]) => [k, v * T]));
	}

	reset() {
		Object.assign(this.p, restPose());
	}

	/** bend the mesh to the current pose (skipped when nothing changed) */
	update() {
		const P = this.p;
		const key = `${P.tilt.toFixed(4)}|${P.nod.toFixed(4)}|${P.breathe.toFixed(3)}|${P.blink.toFixed(3)}|${P.earL.toFixed(3)}|${P.earR.toFixed(3)}|${(P.tail + P.wag).toFixed(4)}|${P.pant.toFixed(3)}|${P.pawL.toFixed(3)}|${P.pawR.toFixed(3)}|${P.hip.toFixed(3)}`;
		if (key === this.last) return;
		this.last = key;
		const pos = this.mesh.geometry.positions;
		const o = this.orig;
		const { neck, head, eyeL, eyeR, earL, earLBase, earR, earRBase, tailBase, tail, chest, mouth, pawL, pawR, hip } = this.pts;
		const r = this.r;
		const tailA = P.tail + P.wag;
		const rot = (x: number, y: number, c: Pt, a: number): [number, number] => {
			const s = Math.sin(a);
			const k = Math.cos(a);
			const dx = x - c.x;
			const dy = y - c.y;
			return [c.x + dx * k - dy * s, c.y + dx * s + dy * k];
		};
		for (let i = 0; i < o.length; i += 2) {
			let x = o[i];
			let y = o[i + 1];
			// eyes: squash shut towards the eye's centre line
			if (P.blink) {
				for (const e of [eyeL, eyeR]) {
					const w = smooth(r.eye, r.eye * 0.35, Math.hypot(x - e.x, y - e.y)) * P.blink;
					if (w > 0) y = e.y + (y - e.y) * (1 - 0.9 * w);
				}
			}
			// ears: rotate about their base (positive = flatten outwards, negative = perk up)
			if (P.earL) {
				const w = smooth(r.ear, r.ear * 0.3, Math.hypot(x - earL.x, y - earL.y));
				if (w > 0) [x, y] = rot(x, y, earLBase, -P.earL * w);
			}
			if (P.earR) {
				const w = smooth(r.ear, r.ear * 0.3, Math.hypot(x - earR.x, y - earR.y));
				if (w > 0) [x, y] = rot(x, y, earRBase, P.earR * w);
			}
			// mouth: a gentle pant
			if (P.pant) {
				const w = smooth(r.mouth, r.mouth * 0.3, Math.hypot(x - mouth.x, y - mouth.y));
				y += P.pant * w * r.mouth * 0.14;
			}
			// tail: swing about its base
			if (tailA) {
				// only the tail moves: the weight fades to nothing before his head and body (right of the tail's base)
				const w = smooth(r.tail, r.tail * 0.4, Math.hypot(o[i] - tail.x, o[i + 1] - tail.y)) * smooth(tailBase.x, tailBase.x - r.tail * 0.3, o[i]);
				if (w > 0) [x, y] = rot(x, y, tailBase, tailA * w);
			}
			// paws: lift and reach forward (stepping); the hind leg: the haunch lifts with each stride
			for (const [pw, v] of [[pawL, P.pawL], [pawR, P.pawR]] as const) {
				if (!v) continue;
				const w = smooth(r.paw, r.paw * 0.35, Math.hypot(x - pw.x, y - pw.y));
				if (w > 0) {
					y -= v * w * r.paw * 0.45;
					x += v * w * r.paw * 0.12;
				}
			}
			if (P.hip) {
				const w = smooth(r.hip, r.hip * 0.3, Math.hypot(x - hip.x, y - hip.y));
				y -= P.hip * w * r.hip * 0.18;
			}
			// chest: breathing
			if (P.breathe) {
				const w = smooth(r.chest, r.chest * 0.25, Math.hypot(x - chest.x, y - chest.y));
				x += (x - chest.x) * 0.03 * P.breathe * w;
				y -= r.chest * 0.025 * P.breathe * w;
			}
			// head (and hat): tilt about the neck, nod down / up
			if (P.tilt || P.nod) {
				const w = smooth(neck.y + r.head * 0.06, neck.y - r.head * 0.3, o[i + 1]) * smooth(r.head, r.head * 0.72, Math.abs(o[i] - head.x));
				if (w > 0) {
					[x, y] = rot(x, y, neck, P.tilt * w);
					y += P.nod * w * r.head;
				}
			}
			pos[i] = x;
			pos[i + 1] = y;
		}
		this.mesh.geometry.getBuffer('aPosition').update();
	}

	destroy() {
		this.mesh.destroy();
	}
}
