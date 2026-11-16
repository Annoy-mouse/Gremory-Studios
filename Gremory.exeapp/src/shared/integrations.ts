/**
 * Integration extension points.
 *
 * Each future integration is declared here with a stable id, so settings,
 * navigation and the main-process registry can refer to it before it exists.
 * Phase 1 only implements `gremory-engine` detection (read-only); everything
 * else is declared as `planned` and shows a clear "not yet available" state.
 */

export type IntegrationId =
  | 'gremory-engine'
  | 'stake-web-sdk'
  | 'github'
  | 'pixi-gsap'
  | 'storybook'
  | 'stake-math-rgs'
  | 'claude-code'
  | 'asset-management'
  | 'build-export';

export type IntegrationStatus = 'available' | 'detect-only' | 'planned';

export interface IntegrationDescriptor {
  id: IntegrationId;
  name: string;
  description: string;
  status: IntegrationStatus;
  /** Phase in which the integration is expected to land. */
  phase: number;
  /** What the integration will need from the user (paths, accounts...). */
  requires: string[];
}

export const INTEGRATIONS: IntegrationDescriptor[] = [
  {
    id: 'gremory-engine',
    name: 'Gremory Engine',
    description:
      'Your local engine monorepo (pnpm + Turborepo, Svelte 5, PixiJS 8). Studio checks it, installs its dependencies on request and adds new game apps under apps/. Templates and packages are never changed.',
    status: 'available',
    phase: 1,
    requires: ['Local path to the engine repository'],
  },
  {
    id: 'stake-web-sdk',
    name: 'Stake Web SDK',
    description: 'Generate game frontends from the engine’s Ways, Lines, Cluster and Scatter templates, preview them with recorded Math SDK outcomes, build and export them.',
    status: 'available',
    phase: 2,
    requires: ['Gremory Engine path', 'pnpm'],
  },
  {
    id: 'github',
    name: 'GitHub',
    description: 'Sign in with the GitHub CLI, create or link private repositories, commit, push and pull per game, with secret and large-file checks.',
    status: 'available',
    phase: 3,
    requires: ['GitHub sign-in (stored in the OS credential vault, never in project files)'],
  },
  {
    id: 'pixi-gsap',
    name: 'PixiJS & GSAP',
    description: 'Animation Studio: PixiJS canvas, GSAP timeline, presets, sprite-sheet baking and Add to game.',
    status: 'available',
    phase: 2,
    requires: [],
  },
  {
    id: 'storybook',
    name: 'Storybook previews',
    description: 'Start each game’s Storybook on a free port and view its stories (including recorded-book replays) inside Studio.',
    status: 'available',
    phase: 3,
    requires: ['Gremory Engine path'],
  },
  {
    id: 'stake-math-rgs',
    name: 'Stake Math SDK & RGS',
    description:
      'Math Studio runs the local Math SDK: simulations, optimisation, analytics, validation and publish files. Testing against the remote game server (RGS) is not connected yet.',
    status: 'available',
    phase: 2,
    requires: ['Math SDK checkout', 'Python 3.12+', 'Rust/Cargo for optimisation', 'RGS credentials (later, OS credential vault)'],
  },
  {
    id: 'claude-code',
    name: 'Claude Code',
    description: 'Hand tasks on a project to Claude Code from inside Studio.',
    status: 'planned',
    phase: 4,
    requires: ['Claude Code installed and signed in'],
  },
  {
    id: 'asset-management',
    name: 'Asset management',
    description: 'Import, tag and version symbols, backgrounds, spine files and audio per project.',
    status: 'planned',
    phase: 2,
    requires: [],
  },
  {
    id: 'build-export',
    name: 'Build & export pipeline',
    description: 'Build game frontends with Turborepo and save the static build to a folder you choose. Uploading to Stake stays manual.',
    status: 'available',
    phase: 3,
    requires: ['Gremory Engine path', 'pnpm'],
  },
];
