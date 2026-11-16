import 'pixi.js/unsafe-eval'; // shaders without eval(), as Studio's Content Security Policy requires
import { Application, Container, Graphics, Rectangle, Texture } from 'pixi.js';
import { gsap } from 'gsap';
import type { AnimationDoc, Ease } from '@shared/animation.ts';
import { buildAnimation, type GremoryAnimation, type GremoryAnimationDoc } from './runtime.ts';

/**
 * The Animation Studio canvas: a PixiJS application showing the document's
 * stage, a grid, the animated layers (built by the same runtime the game
 * uses) and a selection outline. Layers are dragged here; everything else is
 * edited in the panels.
 */

export const easeFn = (name: Ease, p: number): number => {
  try {
    return gsap.parseEase(name)(p);
  } catch {
    return p;
  }
};

export async function loadTexture(dataUrl: string): Promise<Texture> {
  // Load through an <img> (the CSP allows data: images but not fetch of data: URLs).
  const img = new Image();
  img.src = dataUrl;
  await img.decode();
  return Texture.from(img);
}

export interface StageCallbacks {
  onSelect(id: string | null): void;
  onDrag(id: string, x: number, y: number, mode: 'move' | 'scale' | 'rotate', start: { x: number; y: number; scaleX: number; scaleY: number; rotation: number }, dx: number, dy: number): void;
  onDragEnd(): void;
  onTime(t: number, playing: boolean): void;
  onZoom(z: number): void;
}

export class AnimStage {
  app = new Application();
  private world = new Container();
  private bg = new Graphics();
  private grid = new Graphics();
  private sel = new Graphics();
  private anim: GremoryAnimation | null = null;
  private doc: AnimationDoc | null = null;
  textures: Record<string, Texture> = {};
  zoom = 0.5;
  panX = 0;
  panY = 0;
  gridSize = 50;
  showGrid = true;
  selected: string | null = null;
  private ready = false;
  private destroyed = false;

  constructor(private readonly cb: StageCallbacks) {}

  async init(host: HTMLElement): Promise<void> {
    await this.app.init({ resizeTo: host, background: '#0b0c10', antialias: true, autoDensity: true, resolution: Math.min(2, window.devicePixelRatio || 1), preference: 'webgl' });
    if (this.destroyed) {
      this.app.destroy(true);
      return;
    }
    host.appendChild(this.app.canvas);
    this.app.stage.addChild(this.world);
    this.world.addChild(this.bg, this.grid);
    this.app.stage.addChild(this.sel);
    this.app.stage.eventMode = 'static';
    this.app.stage.hitArea = new Rectangle(-1e5, -1e5, 2e5, 2e5);
    this.bindPointer();
    this.app.ticker.add(() => this.tick());
    this.ready = true;
  }

  /** Centre and fit the stage in the view. */
  fit(): void {
    if (!this.doc || !this.ready) return;
    const w = this.app.screen.width;
    const h = this.app.screen.height;
    this.zoom = Math.max(0.05, Math.min(4, Math.min((w - 40) / this.doc.width, (h - 40) / this.doc.height)));
    this.panX = (w - this.doc.width * this.zoom) / 2;
    this.panY = (h - this.doc.height * this.zoom) / 2;
    this.cb.onZoom(this.zoom);
  }

  setZoom(z: number, cx = this.app.screen.width / 2, cy = this.app.screen.height / 2): void {
    const nz = Math.max(0.05, Math.min(8, z));
    this.panX = cx - ((cx - this.panX) * nz) / this.zoom;
    this.panY = cy - ((cy - this.panY) * nz) / this.zoom;
    this.zoom = nz;
    this.cb.onZoom(nz);
  }

  /** Rebuilds the scene from the document, keeping the playhead. */
  setDoc(doc: AnimationDoc, time: number): void {
    if (!this.ready) return;
    const first = !this.doc;
    const playing = this.anim ? !this.anim.timeline.paused() : false;
    this.doc = doc;
    this.anim?.destroy();
    this.anim = buildAnimation(doc as unknown as GremoryAnimationDoc, this.textures);
    this.world.addChild(this.anim.root);
    this.anim.root.mask = null;
    this.bg.clear().rect(0, 0, doc.width, doc.height).fill(doc.background);
    this.drawGrid();
    for (const l of doc.layers) {
      const n = this.anim.nodes.get(l.id);
      if (n && !l.locked) {
        n.eventMode = 'static';
        n.cursor = 'move';
        for (const c of n.children) c.eventMode = 'static';
        n.on('pointerdown', (e) => this.startDrag(l.id, e.global.x, e.global.y, e.shiftKey ? 'scale' : e.altKey ? 'rotate' : 'move', e));
      }
    }
    this.anim.timeline.seek(Math.min(time, doc.duration), false);
    this.anim.render();
    if (playing) this.anim.timeline.play();
    if (first) this.fit();
  }

  drawGrid(): void {
    this.grid.clear();
    if (!this.doc || !this.showGrid) return;
    const { width: w, height: h } = this.doc;
    for (let x = 0; x <= w; x += this.gridSize) this.grid.moveTo(x, 0).lineTo(x, h);
    for (let y = 0; y <= h; y += this.gridSize) this.grid.moveTo(0, y).lineTo(w, y);
    this.grid.stroke({ width: 1 / Math.max(this.zoom, 0.2), color: 0xffffff, alpha: 0.07 });
    this.grid.moveTo(w / 2, 0).lineTo(w / 2, h).moveTo(0, h / 2).lineTo(w, h / 2).stroke({ width: 1 / Math.max(this.zoom, 0.2), color: 0xe0405a, alpha: 0.35 });
  }

  play(): void {
    if (!this.anim || !this.doc) return;
    if (this.anim.timeline.time() >= this.doc.duration - 1e-3 && !this.doc.loop) this.anim.timeline.seek(0, false);
    this.anim.timeline.play();
  }
  pause(): void {
    this.anim?.timeline.pause();
  }
  seek(t: number): void {
    if (!this.anim) return;
    this.anim.timeline.pause();
    this.anim.timeline.seek(t, false);
    this.anim.render();
  }
  get playing(): boolean {
    return !!this.anim && !this.anim.timeline.paused();
  }
  get time(): number {
    return this.anim ? this.anim.timeline.time() : 0;
  }

  private tick(): void {
    this.world.position.set(this.panX, this.panY);
    this.world.scale.set(this.zoom);
    this.sel.clear();
    if (this.anim && this.selected) {
      const n = this.anim.nodes.get(this.selected);
      if (n && n.visible) {
        const b = n.getBounds();
        this.sel.rect(b.x - 2, b.y - 2, b.width + 4, b.height + 4).stroke({ width: 1.5, color: 0xe0405a });
        const p = n.getGlobalPosition();
        this.sel.circle(p.x, p.y, 4).fill(0xe0405a);
      }
    }
    if (this.anim && !this.anim.timeline.paused()) {
      const tl = this.anim.timeline;
      this.cb.onTime(tl.time(), true);
      if (!this.doc?.loop && tl.progress() >= 1) {
        tl.pause();
        this.cb.onTime(tl.time(), false);
      }
    }
  }

  private dragging: { id: string | null; mode: 'move' | 'scale' | 'rotate' | 'pan'; sx: number; sy: number; start: { x: number; y: number; scaleX: number; scaleY: number; rotation: number } } | null = null;

  private startDrag(id: string, gx: number, gy: number, mode: 'move' | 'scale' | 'rotate', e: { stopPropagation(): void }): void {
    e.stopPropagation();
    this.cb.onSelect(id);
    const n = this.anim?.nodes.get(id);
    if (!n) return;
    this.dragging = { id, mode, sx: gx, sy: gy, start: { x: n.x, y: n.y, scaleX: n.scale.x, scaleY: n.scale.y, rotation: (n.rotation * 180) / Math.PI } };
  }

  private bindPointer(): void {
    const stage = this.app.stage;
    stage.on('pointerdown', (e) => {
      // Empty space: deselect and pan.
      this.cb.onSelect(null);
      this.dragging = { id: null, mode: 'pan', sx: e.global.x, sy: e.global.y, start: { x: this.panX, y: this.panY, scaleX: 1, scaleY: 1, rotation: 0 } };
    });
    stage.on('globalpointermove', (e) => {
      const d = this.dragging;
      if (!d) return;
      const dx = e.global.x - d.sx;
      const dy = e.global.y - d.sy;
      if (d.mode === 'pan') {
        this.panX = d.start.x + dx;
        this.panY = d.start.y + dy;
        return;
      }
      if (d.id) this.cb.onDrag(d.id, d.start.x + dx / this.zoom, d.start.y + dy / this.zoom, d.mode, d.start, dx, dy);
    });
    const end = () => {
      if (this.dragging?.id) this.cb.onDragEnd();
      this.dragging = null;
    };
    stage.on('pointerup', end);
    stage.on('pointerupoutside', end);
    this.app.canvas.addEventListener(
      'wheel',
      (ev) => {
        ev.preventDefault();
        const r = this.app.canvas.getBoundingClientRect();
        this.setZoom(this.zoom * (ev.deltaY < 0 ? 1.1 : 1 / 1.1), ev.clientX - r.left, ev.clientY - r.top);
        this.drawGrid();
      },
      { passive: false },
    );
  }

  /** Stage coordinates of a point in the canvas (for drops). */
  toStage(clientX: number, clientY: number): { x: number; y: number } {
    const r = this.app.canvas.getBoundingClientRect();
    return { x: (clientX - r.left - this.panX) / this.zoom, y: (clientY - r.top - this.panY) / this.zoom };
  }

  destroy(): void {
    this.destroyed = true;
    if (!this.ready) return;
    this.anim?.destroy();
    for (const t of Object.values(this.textures)) t.destroy(true);
    this.textures = {};
    this.app.destroy(true, { children: true });
  }
}

/**
 * Renders real frames of the timeline offscreen and packs them into one
 * sprite sheet. Returns the PNG (base64) and each frame's rectangle.
 */
export async function bakeFrames(doc: AnimationDoc, textures: Record<string, Texture>, fps: number, scale: number, onProgress: (done: number, total: number) => void): Promise<{ pngBase64: string; frames: { x: number; y: number; w: number; h: number }[]; frameWidth: number; frameHeight: number }> {
  const fw = Math.max(1, Math.round(doc.width * scale));
  const fh = Math.max(1, Math.round(doc.height * scale));
  const total = Math.max(1, Math.round(doc.duration * fps));
  const cols = Math.max(1, Math.min(total, Math.floor(8192 / fw)));
  const rows = Math.ceil(total / cols);
  if (rows * fh > 8192) throw new Error(`Too many frames for one sheet (${total} at ${fw}×${fh}). Lower the frame rate or the scale.`);
  const app = new Application();
  await app.init({ width: fw, height: fh, backgroundAlpha: 0, antialias: true, preference: 'webgl', autoStart: false, preserveDrawingBuffer: true });
  const anim = buildAnimation(doc as unknown as GremoryAnimationDoc, textures);
  const holder = new Container();
  holder.scale.set(scale);
  holder.addChild(anim.root);
  const sheet = document.createElement('canvas');
  sheet.width = cols * fw;
  sheet.height = rows * fh;
  const ctx = sheet.getContext('2d')!;
  const frames: { x: number; y: number; w: number; h: number }[] = [];
  try {
    for (let i = 0; i < total; i++) {
      anim.timeline.seek(i / fps, false);
      anim.render();
      app.renderer.render(holder);
      const x = (i % cols) * fw;
      const y = Math.floor(i / cols) * fh;
      ctx.drawImage(app.canvas as HTMLCanvasElement, x, y);
      frames.push({ x, y, w: fw, h: fh });
      if (i % 5 === 0) {
        onProgress(i + 1, total);
        await new Promise((r) => setTimeout(r, 0));
      }
    }
    onProgress(total, total);
  } finally {
    anim.destroy();
    app.destroy(true);
  }
  const url = sheet.toDataURL('image/png');
  return { pngBase64: url.slice(url.indexOf(',') + 1), frames, frameWidth: fw, frameHeight: fh };
}
