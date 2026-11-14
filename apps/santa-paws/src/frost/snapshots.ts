// Shatter snapshots are pooled render textures, never destroyed.
//
// Why: PixiJS 8.8 caches the bind groups it uses to batch textures. Destroying a texture that was drawn in a batch
// leaves a null hole in a cached group; the next time another texture in that group changes, PixiJS reads the hole
// and throws inside the render loop (TypeError ... '_resourceId'), which stops the game. A shatter makes two snapshot
// textures per symbol, so destroying them after every win made that crash likely. Reusing them avoids it entirely
// (and saves allocating GPU memory on every win).
import { Matrix, RenderTexture, type Container, type Rectangle, type Renderer } from 'pixi.js';

const pool = new Map<string, RenderTexture[]>();
const keyOf = (w: number, h: number, res: number) => `${Math.round(w)}x${Math.round(h)}@${res.toFixed(3)}`;
const matrix = new Matrix();

/** render `target` (the area `frame`, in its local space) into a pooled texture */
export const takeSnapshot = (renderer: Renderer, target: Container, frame: Rectangle, resolution: number): RenderTexture => {
	const key = keyOf(frame.width, frame.height, resolution);
	const rt =
		pool.get(key)?.pop() ??
		RenderTexture.create({ width: Math.round(frame.width), height: Math.round(frame.height), resolution, antialias: false });
	(rt as RenderTexture & { __snapKey?: string }).__snapKey = key;
	matrix.identity().translate(-frame.x, -frame.y);
	renderer.render({ container: target, transform: matrix, target: rt, clearColor: [0, 0, 0, 0] });
	return rt;
};

/** give a snapshot back for reuse (never destroyed, see above) */
export const releaseSnapshot = (rt: RenderTexture) => {
	const key = (rt as RenderTexture & { __snapKey?: string }).__snapKey;
	if (!key) return;
	let list = pool.get(key);
	if (!list) pool.set(key, (list = []));
	if (!list.includes(rt)) list.push(rt);
};
