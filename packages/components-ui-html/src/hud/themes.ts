// Reusable HUD themes. A theme is a handful of colours; `themeStyle()` turns one into CSS variables on the HUD root.
// Pick by name (`theme="ember"`) or pass your own object with the same fields.
import type { HudTheme } from './types';

export const HUD_THEMES = {
	/** Gremory house style: deep crimson on near-black glass */
	gremory: {
		name: 'gremory',
		accent: '#c0143c',
		accentInk: '#ffffff',
		accentSoft: 'rgba(192, 20, 60, 0.22)',
		surface: 'rgba(12, 10, 16, 0.78)',
		surfaceRaised: 'rgba(36, 30, 44, 0.92)',
		line: 'rgba(255, 255, 255, 0.10)',
		text: '#ffffff',
		muted: 'rgba(255, 255, 255, 0.62)',
		danger: '#ff6b6b',
		success: '#4fd18b',
		glow: 'rgba(192, 20, 60, 0.6)',
		neon: '#ff2350',
	},
	/** warm gold on charcoal */
	ember: {
		name: 'ember',
		accent: '#ffc23d',
		accentInk: '#1a1206',
		accentSoft: 'rgba(255, 194, 61, 0.16)',
		surface: 'rgba(14, 12, 10, 0.78)',
		surfaceRaised: 'rgba(40, 34, 26, 0.92)',
		line: 'rgba(255, 255, 255, 0.10)',
		text: '#ffffff',
		muted: 'rgba(255, 255, 255, 0.62)',
		danger: '#ff6b6b',
		success: '#4fd18b',
		glow: 'rgba(255, 194, 61, 0.5)',
		neon: '#ffd36a',
	},
	/** icy blue for winter titles */
	frost: {
		name: 'frost',
		accent: '#5fd4ff',
		accentInk: '#04202b',
		accentSoft: 'rgba(95, 212, 255, 0.16)',
		surface: 'rgba(8, 16, 30, 0.78)',
		surfaceRaised: 'rgba(22, 38, 62, 0.92)',
		line: 'rgba(255, 255, 255, 0.12)',
		text: '#ffffff',
		muted: 'rgba(225, 240, 255, 0.66)',
		danger: '#ff7a7a',
		success: '#5be3a0',
		glow: 'rgba(95, 212, 255, 0.5)',
		neon: '#8be6ff',
	},
	/** jade green */
	jade: {
		name: 'jade',
		accent: '#3ddc97',
		accentInk: '#03231a',
		accentSoft: 'rgba(61, 220, 151, 0.16)',
		surface: 'rgba(6, 18, 14, 0.78)',
		surfaceRaised: 'rgba(18, 44, 36, 0.92)',
		line: 'rgba(255, 255, 255, 0.10)',
		text: '#ffffff',
		muted: 'rgba(230, 255, 245, 0.62)',
		danger: '#ff7a7a',
		success: '#3ddc97',
		glow: 'rgba(61, 220, 151, 0.5)',
		neon: '#6dffbf',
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
	].join(';');
