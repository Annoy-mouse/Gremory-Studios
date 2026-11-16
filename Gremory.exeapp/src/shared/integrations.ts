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
      'Your local engine monorepo (pnpm + Turborepo, Svelte 5, PixiJS 8). Studio reads it to detect game templates and package versions. It is never modified.',
    status: 'detect-only',
    phase: 1,
    requires: ['Local path to the engine repository'],
  },
  {
    id: 'stake-web-sdk',
    name: 'Stake Web SDK',
    description: 'Generate playable game front-ends from a Studio project using the engine’s Web SDK apps (ways, lines, cluster, scatter).',
    status: 'planned',
    phase: 2,
    requires: ['Gremory Engine path', 'pnpm'],
  },
  {
    id: 'github',
    name: 'GitHub',
    description: 'Link projects to repositories, create branches and push work for the team.',
    status: 'planned',
    phase: 3,
    requires: ['GitHub sign-in (stored in the OS credential vault, never in project files)'],
  },
  {
    id: 'pixi-gsap',
    name: 'PixiJS & GSAP',
    description: 'Live canvas preview and timeline animation for the Animation Studio.',
    status: 'planned',
    phase: 2,
    requires: [],
  },
  {
    id: 'storybook',
    name: 'Storybook previews',
    description: 'Preview engine components and symbol states inside Studio.',
    status: 'planned',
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
    description: 'Build game front-ends and package them for Stake upload.',
    status: 'planned',
    phase: 3,
    requires: ['Gremory Engine path', 'pnpm'],
  },
];
