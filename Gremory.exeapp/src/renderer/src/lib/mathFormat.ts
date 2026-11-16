export const pct = (v: number | null | undefined, dp = 2): string => (v === null || v === undefined || !Number.isFinite(v) ? '—' : `${(v * 100).toFixed(dp)}%`);

export const num = (v: number | null | undefined, dp = 2): string =>
  v === null || v === undefined || !Number.isFinite(v) ? '—' : v.toLocaleString('en-GB', { maximumFractionDigits: dp });

export const xMult = (v: number | null | undefined): string => (v === null || v === undefined ? '—' : `${num(v, 2)}×`);

export const oneIn = (p: number | null | undefined): string => (!p || p <= 0 ? '—' : `1 in ${num(1 / p, p > 0.01 ? 2 : 0)}`);

/** Probability that can be tiny: show as 1 in N below 1%. */
export const prob = (p: number | null | undefined): string => (p === null || p === undefined ? '—' : p >= 0.01 ? pct(p, 2) : p === 0 ? '0' : `1 in ${Math.round(1 / p).toLocaleString('en-GB')}`);

export function duration(ms: number | null | undefined): string {
  if (ms === null || ms === undefined) return '—';
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ${s % 60}s`;
  return `${Math.floor(m / 60)}h ${m % 60}m`;
}

export function bytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 ** 2) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1024 ** 3) return `${(n / 1024 ** 2).toFixed(1)} MB`;
  return `${(n / 1024 ** 3).toFixed(2)} GB`;
}

export function sims(n: number): string {
  return n.toLocaleString('en-GB');
}
