import type { Component } from 'svelte';
import {
  AudioLines,
  BookOpen,
  Sigma,
  Clapperboard,
  FlaskConical,
  Gamepad2,
  Images,
  LayoutDashboard,
  Palette,
  Settings,
} from '@lucide/svelte';
import type { IntegrationId } from '@shared/integrations.ts';

export type ModuleId =
  | 'dashboard'
  | 'games'
  | 'create'
  | 'project'
  | 'math'
  | 'assets'
  | 'animation'
  | 'sound'
  | 'themes'
  | 'testing'
  | 'settings'
  | 'help';

export type ModuleStatus = 'ready' | 'partial' | 'coming-soon';

export interface StudioModule {
  id: ModuleId;
  label: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  icon: Component<any>;
  group: 'main' | 'studios' | 'footer';
  status: ModuleStatus;
  description: string;
  /** Shown on the coming-soon screen so users know what to expect. */
  planned?: string[];
  integrations?: IntegrationId[];
}

/**
 * The navigation registry. To add a new editor later: add an entry here,
 * create its page component and map it in `pages.ts`. Nothing else changes.
 */
export const MODULES: StudioModule[] = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    icon: LayoutDashboard,
    group: 'main',
    status: 'ready',
    description: 'Your recent games and quick actions.',
  },
  {
    id: 'games',
    label: 'My Games',
    icon: Gamepad2,
    group: 'main',
    status: 'ready',
    description: 'Every game project on this computer.',
  },
  {
    id: 'math',
    label: 'Math Studio',
    icon: Sigma,
    group: 'studios',
    status: 'ready',
    description: 'Simulate, analyse, validate and export game maths with the Stake Engine Math SDK.',
    integrations: ['stake-math-rgs'],
  },
  {
    id: 'assets',
    label: 'Asset Library',
    icon: Images,
    group: 'studios',
    status: 'coming-soon',
    description: 'Import, organise and reuse symbols, backgrounds and UI art across your games.',
    planned: [
      'Drag-and-drop import of PNG, WebP, Spine and sprite sheets',
      'Per-project and shared studio libraries',
      'Tags, search and version history',
      'Automatic texture packing for the engine',
    ],
    integrations: ['asset-management'],
  },
  {
    id: 'animation',
    label: 'Animation Studio',
    icon: Clapperboard,
    group: 'studios',
    status: 'coming-soon',
    description: 'Design reel spins, symbol wins and big-win sequences on a visual timeline.',
    planned: [
      'Live PixiJS canvas preview',
      'GSAP-powered timeline with easing presets',
      'Symbol states: idle, land, win, explode',
      'Export straight to the Gremory Engine',
    ],
    integrations: ['pixi-gsap', 'storybook'],
  },
  {
    id: 'sound',
    label: 'Sound Studio',
    icon: AudioLines,
    group: 'studios',
    status: 'coming-soon',
    description: 'Assign music and effects to game events and preview them in context.',
    planned: [
      'Event-to-sound mapping (spin, stop, win tiers, bonus)',
      'Volume, looping and ducking rules',
      'Audio sprite generation for fast loading',
    ],
  },
  {
    id: 'themes',
    label: 'Theme Library',
    icon: Palette,
    group: 'studios',
    status: 'partial',
    description: 'Starting palettes and symbol sets for new games.',
  },
  {
    id: 'testing',
    label: 'Testing',
    icon: FlaskConical,
    group: 'studios',
    status: 'coming-soon',
    description: 'Play and verify your games before release.',
    planned: [
      'Run a game in a Studio preview window',
      'Replay recorded books and edge-case outcomes',
      'Stake Math SDK simulations and RTP reports',
      'RGS connection checks',
    ],
    integrations: ['stake-web-sdk', 'stake-math-rgs'],
  },
  {
    id: 'settings',
    label: 'Settings',
    icon: Settings,
    group: 'footer',
    status: 'ready',
    description: 'Preferences, storage locations and integrations.',
  },
  {
    id: 'help',
    label: 'Help & Docs',
    icon: BookOpen,
    group: 'footer',
    status: 'ready',
    description: 'Guides, shortcuts and where your files live.',
  },
];

export function moduleById(id: ModuleId): StudioModule | undefined {
  return MODULES.find((m) => m.id === id);
}
