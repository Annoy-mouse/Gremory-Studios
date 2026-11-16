import type { GameType } from '@shared/game-config.ts';

const rtf = new Intl.RelativeTimeFormat('en-GB', { numeric: 'auto' });

export function relativeTime(iso: string | null | undefined): string {
  if (!iso) return 'never';
  const diff = (Date.parse(iso) - Date.now()) / 1000;
  const abs = Math.abs(diff);
  if (abs < 45) return 'just now';
  if (abs < 3600) return rtf.format(Math.round(diff / 60), 'minute');
  if (abs < 86400) return rtf.format(Math.round(diff / 3600), 'hour');
  if (abs < 86400 * 30) return rtf.format(Math.round(diff / 86400), 'day');
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function fullDate(iso: string): string {
  return new Date(iso).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' });
}

export const GAME_TYPE_LABEL: Record<GameType, string> = {
  ways: 'Ways',
  lines: 'Lines',
  cluster: 'Cluster',
  scatter: 'Scatter',
};
