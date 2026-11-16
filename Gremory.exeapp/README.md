# Gremory Studio

The desktop app for building slot games at Gremory Studios. **Phase 1** is the foundation: the app shell, navigation and real local project management.

## Launching

**Installed app (recommended for the team)**

1. Run `release\Gremory-Studio-Setup-0.1.0.exe`.
2. Pick an install folder (the default is a per-user install, so no admin rights are needed).
3. Start **Gremory Studio** from the Start menu or the desktop shortcut.

**No-install option:** unzip `release\Gremory-Studio-0.1.0-x64.zip` anywhere and run `Gremory Studio.exe`.

The builds are not code-signed yet, so Windows SmartScreen may show *“Windows protected your PC”*. Click **More info → Run anyway**.

**From source (developers)**

```powershell
cd C:\Users\User\gremory-engine\Gremory.exeapp
pnpm install
pnpm dev          # hot-reloading development build
pnpm start        # run the production build
```

Requires Node.js 22.12+ and pnpm 10.

## Where files are stored

| What | Where |
| --- | --- |
| Each game | Its own folder, wherever you chose in the wizard. Default: `Documents\Gremory Studio Projects\<game-name>` |
| Game configuration | `<game folder>\gremory.project.json` (validated, versioned schema) |
| List of known games | `%APPDATA%\Gremory Studio\projects.json` |
| Settings | `%APPDATA%\Gremory Studio\settings.json` |

A game folder looks like this:

```
santa-paws/
  gremory.project.json   ← source of truth
  README.md
  assets/symbols  assets/backgrounds  assets/audio  assets/animations
  exports/
```

Game folders are portable. Commit them to Git or copy them to a teammate, who can then add them with **Open existing**.
Removing a game either forgets it (files kept) or moves its folder to the **Recycle Bin**. Studio never permanently deletes anything.
Uninstalling the app does not remove games or app data.

## What works in Phase 1

- Dark, collapsible-sidebar interface: Dashboard, My Games, Asset Library, Animation Studio, Sound Studio, Theme Library, Testing, Settings and Help.
- **Create Game wizard** with six steps: name → type (Ways / Lines / Cluster / Scatter) → reels → theme → location → review. You can go back and edit any step, and every step is validated.
- Projects persist across restarts and can be opened, renamed, revealed in Explorer, imported and removed.
- Theme Library has 7 built-in presets (palette and placeholder symbol names, no artwork).
- Settings: default project location, reduce motion, compact sidebar, and **read-only** Gremory Engine detection (package manager, templates, Svelte/Pixi/GSAP versions).
- Asset Library, Animation Studio, Sound Studio and Testing show an honest *Coming soon* screen.

Games created now are **draft configurations, not playable games**.

## Architecture

```
src/
  shared/      Pure TypeScript used by both processes
    game-config.ts   schema, limits, presets, validation
    themes.ts        theme presets
    ipc.ts           the complete renderer↔main API contract (CHANNELS + GremoryApi)
    integrations.ts  extension points for future integrations
  main/        Electron main process (Node)
    index.ts         lifecycle, window, security hardening
    ipc/handlers.ts  one handler per channel: sender check + Result wrapping
    services/        projects (registry + files), settings, engine inspection, atomic JSON store
  preload/     Exposes window.gremory (frozen, typed). No Node in the renderer.
  renderer/    Svelte 5 UI
    lib/modules.ts   navigation registry: add a module here to add a page
    pages/           one component per page
    components/      reusable UI (Modal, Sidebar, ProjectCard, GridPreview…)
```

**Security:** `contextIsolation`, `sandbox`, `nodeIntegration: false`, strict Content Security Policy in production, all permission requests denied, navigation and new windows blocked, external links limited to an allowlist, and every IPC call checked to come from the app's own page. The main process validates every argument. The renderer is never trusted.

**Errors:** every IPC call returns `{ ok, data } | { ok: false, error }`. Expected failures carry plain-English messages and field-level hints for the wizard. Unexpected ones are logged and shown as a toast. File writes are atomic (temp file + rename), and a corrupt project list is backed up rather than overwritten.

### Adding a new editor later

1. Add an entry to `src/renderer/src/lib/modules.ts`.
2. Create `src/renderer/src/pages/YourEditor.svelte` and map it in `App.svelte`.
3. If it needs the main process, add channels in `src/shared/ipc.ts`, then a handler in `src/main/ipc/handlers.ts` and a line in `src/preload/index.ts`. TypeScript fails the build if one of these is missing.

### Integration extension points

`src/shared/integrations.ts` declares Gremory Engine (detect-only today), Stake Web SDK, GitHub, PixiJS & GSAP, Storybook, Stake Math SDK & RGS, Claude Code, asset management and the build/export pipeline, each with a target phase. Credentials (GitHub, RGS) are to be stored in the OS credential vault, never in project files or source.

## Testing

```bash
pnpm typecheck     # tsc (main/preload/shared) + svelte-check (renderer), warnings fail
pnpm test:unit     # schema + project service (create/rename/remove/import/persistence/concurrency)
pnpm test:e2e      # builds, then drives the real app with Playwright across 3 launches
pnpm package:win   # NSIS installer + zip in release/
```

The E2E run covers renderer isolation, the link allowlist, navigation to every module, sidebar persistence, wizard validation and back-navigation, project creation on disk, duplicate-folder protection, the unsaved-changes guard, rename, filtering, persistence after restart, remove-from-list (files kept) and delete-to-trash.
