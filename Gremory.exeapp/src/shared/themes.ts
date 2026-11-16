import type { ThemeSelection } from './game-config.ts';

export interface ThemePreset extends ThemeSelection {
  description: string;
}

/**
 * Starting presets for the Create Game wizard. A preset sets a colour palette
 * and placeholder symbol names. It does not include artwork.
 */
export const THEME_PRESETS: ThemePreset[] = [
  {
    presetId: 'blank',
    name: 'Blank template',
    description: 'Neutral palette and generic symbol slots. Start from nothing.',
    palette: { primary: '#8b8fa3', secondary: '#4a4e5e', accent: '#c9cbd6', background: '#1b1d24' },
    symbols: ['H1', 'H2', 'H3', 'H4', 'L1', 'L2', 'L3', 'L4', 'Wild', 'Scatter'],
  },
  {
    presetId: 'festive',
    name: 'Festive Winter',
    description: 'Snowy holiday warmth: reds, golds and evergreen.',
    palette: { primary: '#d23c3c', secondary: '#1f6b4a', accent: '#f2c14e', background: '#0f1a2b' },
    symbols: ['Present', 'Stocking', 'Bell', 'Candy Cane', 'A', 'K', 'Q', 'J', 'Wild', 'Scatter'],
  },
  {
    presetId: 'ancient-egypt',
    name: 'Ancient Egypt',
    description: 'Desert gold, lapis blue and temple stone.',
    palette: { primary: '#d4a12a', secondary: '#1e4f8a', accent: '#40c0b0', background: '#21180f' },
    symbols: ['Pharaoh', 'Scarab', 'Ankh', 'Eye', 'A', 'K', 'Q', 'J', 'Wild', 'Scatter'],
  },
  {
    presetId: 'classic-fruit',
    name: 'Classic Fruit',
    description: 'Bright retro fruit-machine colours.',
    palette: { primary: '#e8413b', secondary: '#f7b32b', accent: '#6cc24a', background: '#1a0f24' },
    symbols: ['Seven', 'Bar', 'Bell', 'Cherry', 'Lemon', 'Orange', 'Plum', 'Grape', 'Wild', 'Scatter'],
  },
  {
    presetId: 'neon-cyber',
    name: 'Neon Cyber',
    description: 'Electric pinks and cyans on a midnight city.',
    palette: { primary: '#ff2e88', secondary: '#7a3cff', accent: '#20e3ff', background: '#0a0b1a' },
    symbols: ['Android', 'Chip', 'Drone', 'Visor', 'A', 'K', 'Q', 'J', 'Wild', 'Scatter'],
  },
  {
    presetId: 'enchanted-forest',
    name: 'Enchanted Forest',
    description: 'Moss greens, fairy light and amethyst.',
    palette: { primary: '#5fae5a', secondary: '#7d4fb0', accent: '#f0d977', background: '#0e1a14' },
    symbols: ['Fairy', 'Owl', 'Mushroom', 'Crystal', 'A', 'K', 'Q', 'J', 'Wild', 'Scatter'],
  },
  {
    presetId: 'deep-sea',
    name: 'Deep Sea',
    description: 'Bioluminescent blues and coral.',
    palette: { primary: '#1fa3c9', secondary: '#0d4f7a', accent: '#ff7a59', background: '#06121f' },
    symbols: ['Kraken', 'Treasure', 'Pearl', 'Seahorse', 'A', 'K', 'Q', 'J', 'Wild', 'Scatter'],
  },
];

export function findThemePreset(id: string): ThemePreset | undefined {
  return THEME_PRESETS.find((t) => t.presetId === id);
}
