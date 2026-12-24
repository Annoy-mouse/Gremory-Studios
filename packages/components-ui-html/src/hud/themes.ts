// Reusable HUD themes. A theme is a handful of colours; `themeStyle()` turns one into CSS variables on the HUD root.
// Pick by name (`theme="gremory"`) or pass your own object with the same fields.
import type { HudTheme } from './types';

// Gremory's house theme. Games can still pass their own HudTheme object (same fields) if a title needs one.
export const HUD_THEMES = {
	/** Gremory house style: white on near-black, with a crimson BONUS button */
	gremory: {
		name: 'gremory',
		accent: '#f4f1f7',
		accentInk: '#0d0b12',
		accentSoft: 'rgba(255, 255, 255, 0.14)',
		surface: 'rgba(10, 9, 14, 0.8)',
		surfaceRaised: 'rgba(30, 28, 38, 0.94)',
		line: 'rgba(255, 255, 255, 0.12)',
		text: '#ffffff',
		muted: 'rgba(255, 255, 255, 0.62)',
		danger: '#ffc65c',
		success: '#7ee0a8',
		glow: 'rgba(255, 255, 255, 0.45)',
		neon: '#ffffff',
		glyph: '#ffffff',
		glyphActive: '#e0163f',
		tile: '#e0263f',
		tileInk: '#ffffff',
		on: '#b81d33',
	},
} satisfies Record<string, HudTheme>;

export type HudThemeName = keyof typeof HUD_THEMES;

export const resolveTheme = (theme: HudThemeName | HudTheme | undefined): HudTheme =>
	typeof theme === 'string' ? HUD_THEMES[theme] : (theme ?? HUD_THEMES.gremory);

export const themeStyle = (t: HudTheme) =>
	[
		`--hud-accent:${t.accent}`,
		`--hud-accent-ink:${t.accentInk}`,
		`--hud-accent-soft:${t.accentSoft}`,
		`--hud-surface:${t.surface}`,
		`--hud-raised:${t.surfaceRaised}`,
		`--hud-line:${t.line}`,
		`--hud-text:${t.text}`,
		`--hud-muted:${t.muted}`,
		`--hud-danger:${t.danger}`,
		`--hud-success:${t.success}`,
		`--hud-glow:${t.glow}`,
		`--hud-neon:${t.neon ?? t.accent}`,
		`--hud-glyph:${t.glyph ?? t.accentInk}`,
		`--hud-glyph-active:${t.glyphActive ?? t.glyph ?? t.accentInk}`,
		...(t.titleFont ? [`--hud-title-font:'${t.titleFont}'`, `--hud-title-weight:${t.titleWeight ?? 400}`] : []),
		`--gh-font:${t.titleFont ? `'${t.titleFont}',` : ''}'Arial Black','Segoe UI Black',Impact,sans-serif`,
		`--gh-font-k:${t.titleScale ?? 1}`,
		`--gh-font-w:${t.titleWidth ?? 0.82}`,
		`--gh-tile:${t.tile ?? t.accent}`,
		`--gh-tile-ink:${t.tileInk ?? '#08070a'}`,
		`--gh-card:${t.card ?? '#0f0d13'}`,
		`--gh-edge:${t.edge ?? '#ffffff'}`,
		`--gh-on:${t.on ?? '#35617f'}`,
		`--gh-buy:${t.buy ?? '#ffcf4a'}`,
	].join(';');
