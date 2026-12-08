// Reusable HUD themes. A theme is a handful of colours; `themeStyle()` turns one into CSS variables on the HUD root.
// Pick by name (`theme="ember"`) or pass your own object with the same fields.
import type { HudTheme } from './types';

// Gremory's house theme. Games can still pass their own HudTheme object (same fields) if a title needs one.
export const HUD_THEMES = {
	/** Gremory house style: glowing white on near-black glass; the white spin arrow flashes crimson while pressed or spinning */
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
		spinFace: 'radial-gradient(circle at 50% 30%, #2b2833 0%, #141218 55%, #07060a 100%)',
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
		...(t.spinFace ? [`--hud-spin-face:${t.spinFace}`] : []),
		...(t.bonusArt ? [`--hud-bonus-art-w:${t.bonusArt.width}`, `--hud-bonus-art-h:${t.bonusArt.height}`] : []),
	].join(';');
