import { randomBytes } from 'node:crypto';
import { copyFile, mkdir, readdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import { basename, extname, join } from 'node:path';
import { isSafeId, validateDoc, type AnimAsset, type AnimationDoc, type AnimationSummary, type SpriteSheetBake } from '../../shared/animation.ts';
import { AppFailure } from '../errors.ts';
import { writeJsonAtomic } from '../services/json-store.ts';
import { animationRuntimeSource } from './runtime.ts';
import { imageSize } from './image.ts';

export { imageSize };

/**
 * Animation documents live in the game project (animations/*.anim.json) with
 * their images in animations/assets. "Add to game" copies them into the
 * game's engine app (src/animations/), with a small GSAP + PixiJS runtime.
 */

export interface AnimationDeps {
  projectPath(id: string): Promise<string>;
  frontendDir(id: string): Promise<{ app: string; dir: string } | null>;
  chooseFile(title: string, filters: { name: string; extensions: string[] }[]): Promise<string | null>;
  chooseSaveFile(title: string, defaultPath: string, ext: string): Promise<string | null>;
  onAdded(projectId: string, animationId: string): Promise<void>;
}

const fail = (m: string) => new AppFailure('INVALID_INPUT', m);
const exists = (p: string) => stat(p).then(() => true, () => false);
const IMAGE_EXT = new Set(['.png', '.jpg', '.jpeg', '.webp']);
const MAX_IMAGE = 25 * 1024 * 1024;

export class AnimationService {
  constructor(private readonly d: AnimationDeps) {}

  private async dir(projectId: string): Promise<string> {
    const d = join(await this.d.projectPath(projectId), 'animations');
    await mkdir(join(d, 'assets'), { recursive: true });
    return d;
  }

  async list(projectId: string): Promise<AnimationSummary[]> {
    const d = await this.dir(projectId);
    const out: AnimationSummary[] = [];
    for (const f of await readdir(d)) {
      if (!f.endsWith('.anim.json')) continue;
      try {
        const doc = JSON.parse(await readFile(join(d, f), 'utf8')) as AnimationDoc;
        if (validateDoc(doc).length === 0) out.push({ id: doc.id, name: doc.name, duration: doc.duration, layers: doc.layers.length, updatedAt: doc.updatedAt });
      } catch {
        /* skip unreadable files */
      }
    }
    return out.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  async load(projectId: string, id: unknown): Promise<AnimationDoc> {
    if (!isSafeId(id)) throw fail('Invalid animation.');
    const p = join(await this.dir(projectId), `${id}.anim.json`);
    const doc = JSON.parse(await readFile(p, 'utf8').catch(() => { throw new AppFailure('NOT_FOUND', 'That animation no longer exists.'); })) as AnimationDoc;
    const problems = validateDoc(doc);
    if (problems.length) throw new AppFailure('INVALID_PROJECT', `The animation file is invalid: ${problems.join(' ')}`);
    return doc;
  }

  async save(projectId: string, doc: unknown): Promise<AnimationSummary> {
    const problems = validateDoc(doc);
    if (problems.length) throw fail(problems.join(' '));
    const d = doc as AnimationDoc;
    const dir = await this.dir(projectId);
    for (const l of d.layers) if (l.asset && !(await exists(join(dir, 'assets', l.asset)))) throw fail(`Image “${l.asset}” is missing from the project.`);
    const saved: AnimationDoc = { ...d, updatedAt: new Date().toISOString() };
    await writeJsonAtomic(join(dir, `${d.id}.anim.json`), saved);
    return { id: saved.id, name: saved.name, duration: saved.duration, layers: saved.layers.length, updatedAt: saved.updatedAt };
  }

  async duplicate(projectId: string, id: unknown): Promise<AnimationSummary> {
    const doc = await this.load(projectId, id);
    const copy: AnimationDoc = { ...doc, id: `${doc.id.slice(0, 50)}-${randomBytes(3).toString('hex')}`, name: `${doc.name} copy`.slice(0, 80), createdAt: new Date().toISOString() };
    return this.save(projectId, copy);
  }

  async remove(projectId: string, id: unknown): Promise<boolean> {
    if (!isSafeId(id)) throw fail('Invalid animation.');
    const p = join(await this.dir(projectId), `${id}.anim.json`);
    if (!(await exists(p))) return false;
    await rm(p);
    return true;
  }

  private async storeImage(projectId: string, name: string, buf: Buffer): Promise<AnimAsset> {
    if (buf.length > MAX_IMAGE) throw fail('Images must be under 25 MB.');
    const ext = extname(name).toLowerCase();
    if (!IMAGE_EXT.has(ext)) throw fail('Use PNG, JPEG or WebP images.');
    const size = imageSize(buf);
    if (!size || size.width < 1 || size.height < 1 || size.width > 8192 || size.height > 8192) throw fail('That file isn’t a readable image (max 8192×8192).');
    const stem = basename(name, extname(name)).toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'image';
    const dir = join(await this.dir(projectId), 'assets');
    let file = `${stem}${ext === '.jpeg' ? '.jpg' : ext}`;
    for (let i = 2; await exists(join(dir, file)); i++) file = `${stem}-${i}${ext === '.jpeg' ? '.jpg' : ext}`;
    await writeFile(join(dir, file), buf);
    return { file, width: size.width, height: size.height, bytes: buf.length };
  }

  async importAsset(projectId: string, path?: unknown): Promise<AnimAsset | null> {
    const p = typeof path === 'string' && path ? path : await this.d.chooseFile('Import an image', [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'webp'] }]);
    if (!p) return null;
    const st = await stat(p).catch(() => null);
    if (!st?.isFile()) throw fail('That file doesn’t exist.');
    if (st.size > MAX_IMAGE) throw fail('Images must be under 25 MB.');
    return this.storeImage(projectId, basename(p), await readFile(p));
  }

  async importAssetBytes(projectId: string, name: unknown, base64: unknown): Promise<AnimAsset> {
    if (typeof name !== 'string' || typeof base64 !== 'string' || base64.length > MAX_IMAGE * 1.4) throw fail('Invalid image.');
    return this.storeImage(projectId, name, Buffer.from(base64, 'base64'));
  }

  async assets(projectId: string): Promise<AnimAsset[]> {
    const dir = join(await this.dir(projectId), 'assets');
    const out: AnimAsset[] = [];
    for (const f of await readdir(dir)) {
      if (!IMAGE_EXT.has(extname(f).toLowerCase())) continue;
      const buf = await readFile(join(dir, f));
      const s = imageSize(buf);
      if (s) out.push({ file: f, ...s, bytes: buf.length });
    }
    return out;
  }

  /** Images reach the renderer as data URLs (its CSP allows data: images only). */
  async readAsset(projectId: string, file: unknown): Promise<string> {
    if (typeof file !== 'string' || !/^[A-Za-z0-9._-]+$/.test(file)) throw fail('Invalid image name.');
    const p = join(await this.dir(projectId), 'assets', file);
    const buf = await readFile(p).catch(() => { throw new AppFailure('NOT_FOUND', `Image ${file} is missing.`); });
    const ext = extname(file).toLowerCase();
    const mime = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
    return `data:${mime};base64,${buf.toString('base64')}`;
  }

  async exportConfig(projectId: string, id: unknown): Promise<string | null> {
    const doc = await this.load(projectId, id);
    const p = await this.d.chooseSaveFile('Export animation config', `${doc.id}.anim.json`, 'json');
    if (!p) return null;
    await writeFile(p, `${JSON.stringify(doc, null, 2)}\n`, 'utf8');
    return p;
  }

  /**
   * Saves a sprite sheet that the renderer produced by rendering each frame of
   * the timeline and packing them into one image. Studio checks the PNG and
   * frame list before writing; it never claims frames it didn't receive.
   */
  async bakeSpriteSheet(projectId: string, id: unknown, bake: unknown): Promise<{ png: string; json: string } | null> {
    const doc = await this.load(projectId, id);
    const b = bake as SpriteSheetBake;
    if (!b || typeof b.pngBase64 !== 'string' || !Array.isArray(b.frames) || b.frames.length < 1 || b.frames.length > 600) throw fail('No frames were rendered.');
    const png = Buffer.from(b.pngBase64, 'base64');
    const size = imageSize(png);
    if (!size || png.readUInt32BE(0) !== 0x89504e47) throw fail('The sprite sheet isn’t a valid PNG.');
    for (const f of b.frames) if (f.x < 0 || f.y < 0 || f.x + f.w > size.width || f.y + f.h > size.height) throw fail('A frame lies outside the sprite sheet.');
    const target = await this.d.chooseSaveFile('Save sprite sheet', `${doc.id}-sheet.png`, 'png');
    if (!target) return null;
    const jsonPath = target.replace(/\.png$/i, '') + '.json';
    const atlas = {
      frames: Object.fromEntries(b.frames.map((f, i) => [`${doc.id}_${String(i).padStart(4, '0')}`, { frame: f, rotated: false, trimmed: false, spriteSourceSize: { x: 0, y: 0, w: f.w, h: f.h }, sourceSize: { w: f.w, h: f.h } }])),
      animations: { [doc.id]: b.frames.map((_, i) => `${doc.id}_${String(i).padStart(4, '0')}`) },
      meta: { app: 'Gremory Studio', image: basename(target), format: 'RGBA8888', size: { w: size.width, h: size.height }, scale: '1', fps: b.fps, frameCount: b.frames.length },
    };
    await writeFile(target, png);
    await writeFile(jsonPath, `${JSON.stringify(atlas, null, 2)}\n`, 'utf8');
    return { png: target, json: jsonPath };
  }

  /** Copies the animation and its images into the game's engine app with a small runtime. */
  async addToGame(projectId: string, id: unknown): Promise<{ app: string; files: string[]; needsInstall: boolean }> {
    const doc = await this.load(projectId, id);
    const fe = await this.d.frontendDir(projectId);
    if (!fe) throw fail('Create the game’s frontend first (Frontend tab).');
    const dest = join(fe.dir, 'src', 'animations');
    const assetsDest = join(dest, 'assets');
    await mkdir(assetsDest, { recursive: true });
    const files: string[] = [];
    const src = join(await this.dir(projectId), 'assets');
    for (const a of new Set(doc.layers.map((l) => l.asset).filter((x): x is string => !!x))) {
      await copyFile(join(src, a), join(assetsDest, a));
      files.push(`src/animations/assets/${a}`);
    }
    const tmp = join(dest, `${doc.id}.json.tmp`);
    await writeFile(tmp, `${JSON.stringify(doc, null, '\t')}\n`, 'utf8');
    await rename(tmp, join(dest, `${doc.id}.json`));
    files.push(`src/animations/${doc.id}.json`);
    // The runtime is regenerated each time so every game gets the current version.
    await writeFile(join(dest, 'gremoryAnimation.ts'), animationRuntimeSource(), 'utf8');
    files.push('src/animations/gremoryAnimation.ts');
    // The runtime imports gsap and pixi.js. Add them to the app at the versions the engine already uses.
    const needsInstall = await this.ensureRuntimeDeps(fe.dir);
    if (needsInstall) files.push('package.json');
    await this.d.onAdded(projectId, doc.id);
    return { app: fe.app, files, needsInstall };
  }

  private async ensureRuntimeDeps(appDir: string): Promise<boolean> {
    const pkgPath = join(appDir, 'package.json');
    const pkg = JSON.parse(await readFile(pkgPath, 'utf8')) as { dependencies?: Record<string, string>; devDependencies?: Record<string, string> };
    const has = (n: string) => !!(pkg.dependencies?.[n] ?? pkg.devDependencies?.[n]);
    if (has('gsap') && has('pixi.js')) return false;
    const engine = join(appDir, '..', '..');
    const versions: Record<string, string> = {};
    for (const src of [join(engine, 'packages', 'animations-gsap', 'package.json'), join(engine, 'packages', 'pixi-svelte', 'package.json')]) {
      const p = JSON.parse(await readFile(src, 'utf8').catch(() => '{}')) as { dependencies?: Record<string, string>; peerDependencies?: Record<string, string>; devDependencies?: Record<string, string> };
      for (const n of ['gsap', 'pixi.js']) versions[n] ??= p.dependencies?.[n] ?? p.peerDependencies?.[n] ?? p.devDependencies?.[n] ?? '';
    }
    for (const n of ['gsap', 'pixi.js']) if (!versions[n] || /workspace|\*/.test(versions[n])) throw fail(`Couldn’t find the engine’s ${n} version to match.`);
    pkg.dependencies = { ...(pkg.dependencies ?? {}) };
    if (!has('gsap')) pkg.dependencies.gsap = versions.gsap;
    if (!has('pixi.js')) pkg.dependencies['pixi.js'] = versions['pixi.js'];
    await writeFile(pkgPath, `${JSON.stringify(pkg, null, '\t')}\n`, 'utf8');
    return true;
  }
}
