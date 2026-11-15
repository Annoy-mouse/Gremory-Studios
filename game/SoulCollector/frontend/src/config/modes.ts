export type ModeId =
  | 'base'
  | 'soul_collect_3'
  | 'soul_collect_4'
  | 'souls_choice'
  | 'eternal_soul_collect';

export interface ModeConfig {
  id: ModeId;
  label: string;
  cost: number; // bet multiplier
  maxWin: number; // x bet, from final rev 4 books
  isBuy: boolean;
}

export const MODES: Record<ModeId, ModeConfig> = {
  base: { id: 'base', label: 'Base Game', cost: 1, maxWin: 250_000, isBuy: false },
  soul_collect_3: { id: 'soul_collect_3', label: 'Soul Collect 3', cost: 30, maxWin: 189_273.6, isBuy: true },
  soul_collect_4: { id: 'soul_collect_4', label: 'Soul Collect 4', cost: 100, maxWin: 250_000, isBuy: true },
  souls_choice: { id: 'souls_choice', label: "Soul's Choice", cost: 200, maxWin: 250_000, isBuy: true },
  eternal_soul_collect: { id: 'eternal_soul_collect', label: 'Eternal Soul Collect', cost: 500, maxWin: 250_000, isBuy: true },
};

export const MIN_CLUSTER = 6;
export const MAX_SCATTERS = 6;
export const SIX_TO_HEAVEN_CELLS = 98;
/** Book amounts are integers x100. */
export const AMOUNT_SCALE = 100;
