# animations-gsap

Gremory Studios' reusable GSAP animations for PixiJS 8 games: reel symbols, slot features and characters.

- **GSAP 3.15.1** with **PixiPlugin**, which officially supports PixiJS v8. GSAP's standard licence is free, including for commercial games.
- Optional and self-contained. Nothing in a game changes until you import it. It never touches maths, RTP, paylines, Ways logic or the Stake integration.
- Works on any PixiJS `Container`, `Sprite`, `Graphics` or `Text`. That includes the objects `pixi-svelte` components create.

## Try it: the Animation Playground

```bash
pnpm run storybook --filter=pixi-svelte-storybook
```

1. Open <http://localhost:6006>.
2. In the sidebar, open **ANIMATION PLAYGROUND → GSAP**. The first load can take about 30 seconds.
3. Pick an animation, then use **Play/Replay**, **Pause/Resume** and **Reset**.
4. Drag the **Duration** and **Intensity** sliders, change the **Ease**, or untick **Loop**.
5. The line at the bottom of the sidebar shows the exact code for what you're watching. Copy it into the game.
6. **Use your own art:** under **Your symbols**, press **+** (or drag images onto the stage) to add PNGs. Click one to use it for the symbol, Wild, Scatter and character animations; **H1** goes back to the placeholder. Images are kept until you reload.
7. **Save to your device:** **Save video** records one play-through (two cycles for looping animations) and downloads it as an MP4 (WebM in browsers without MP4 recording). **Save settings** downloads a small JSON file with the animation, its options and the code line. Untick **Show reel grid** for a plain background.

The **Self test** story runs every animation on fresh PixiJS objects. It checks that each one moves, pauses, restarts, is fully killed, resets to its start pose, and leaks nothing. It should say `31 / 31 checks passed`.

## Using it in a game

Add the dependency to the game's `package.json` (`"animations-gsap": "workspace:*"`), then run `pnpm install`.

```ts
import { registerGsapPixi, winCelebration, createAnimationScope } from 'animations-gsap';

registerGsapPixi(); // safe to call many times; does nothing during SvelteKit server rendering

const scope = createAnimationScope(); // one per screen/component
scope.add(winCelebration(symbolContainer, { duration: 0.8, intensity: 1.5 }));

// when the component is destroyed:
scope.destroy(); // kills every timeline it holds
```

Every animation returns a GSAP `Timeline`. Use `.pause()`, `.resume()`, `.restart()`, `.kill()`, or `await tl` to wait for it to finish.

### Options (every animation)

| option | meaning | default |
| --- | --- | --- |
| `duration` | seconds for one cycle | per animation |
| `ease` | any GSAP ease, e.g. `'back.out(2)'` | per animation |
| `delay` | seconds before starting | `0` |
| `intensity` | `1` = normal; `2` = twice as big a movement | `1` |
| `repeat` | extra plays; `-1` = forever | per animation |
| `yoyo` | play backwards on every other repeat | `false` |
| `repeatDelay` | pause between repeats | `0` |

### Rest pose (why replays never drift)

The first time an object is animated, its position, scale, rotation, alpha and tint are remembered as its **rest pose**. Every animation moves relative to that pose. `resetTarget(obj)` stops all tweens on the object and its children and snaps them back to it.

If you move or resize an object on purpose (for example after a screen resize), call `setRestPose(obj)` so the new placement becomes the rest pose.

### Characters

Character animations look for child layers by `label`: `body`, `head`, `armLeft` and `armRight`. Any layer can be missing; the animation then moves the whole character instead. For layered artwork, name your parts with those labels:

```ts
head.label = 'head';
```

## The animations

- **Reel symbols:** `idleFloat`, `bounce`, `pulse`, `scaleUp`, `scaleDown`, `rotate`, `landImpact`, `winCelebration`, `shake`, `anticipation`, `fadeReveal`, `fadeOut`
- **Slot features:**
  - `scatterAnticipation(symbols[])`
  - `wildExpand` (option `rows`)
  - `multiplierReveal`
  - `bonusTrigger(symbols[])`
  - `reelHighlight(overlay)`
  - `screenShake(scene)`
  - `bigWinText`
  - `bonusIntro`
  - `bonusOutro`
- **Characters:** `idleBreathing`, `characterEntrance` (option `from`), `characterExit` (option `to`), `headBodyMovement`, `jump`, `celebrate`, `characterScaleRotate`

## Adding a new animation

1. Write a function in `src/symbols.ts`, `src/features.ts` or `src/characters.ts`. Copy an existing one; the pattern is:
   ```ts
   export const wobble = (target: Container, options?: AnimationOptions) => {
   	const o = resolve({ duration: 0.5, ease: 'sine.inOut' }, options); // your defaults
   	const tl = timeline(o);
   	const p = restPose(target);
   	tl.to(target, { pixi: { rotation: deg(p.rotation) + 8 * o.intensity }, duration: o.duration / 2, ease: o.ease, yoyo: true, repeat: 1 });
   	return tl;
   };
   ```
2. Add one entry for it to `ANIMATIONS` in `src/catalog.ts`. It then appears in the playground and is covered by the self test automatically.
3. Run `pnpm --filter animations-gsap check` (the TypeScript check).

## Performance notes

- Animations only touch transform, alpha and tint, so they are cheap: the playground runs at the display's full refresh rate.
- Always kill what you start: use a scope, or call `tl.kill()` in `onDestroy`. Killed timelines are garbage-collected.
- In Svelte 5, keep a timeline in `$state.raw(...)` rather than `$state(...)`, so Svelte doesn't wrap it in a proxy.
