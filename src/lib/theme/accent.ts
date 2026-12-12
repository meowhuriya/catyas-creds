/** Accent colour system: one hex in, a full set of CSS variables out. */

export type ThemeMode = "light" | "dark";

export const ACCENTS: { id: string; label: string; hex: string }[] = [
  { id: "ink", label: "Ink", hex: "#18181B" },
  { id: "violet", label: "Violet", hex: "#7C3AED" },
  { id: "rose", label: "Rose", hex: "#E11D48" },
  { id: "pink", label: "Pink", hex: "#DB2777" },
  { id: "blue", label: "Blue", hex: "#2563EB" },
  { id: "teal", label: "Teal", hex: "#0D9488" },
  { id: "emerald", label: "Emerald", hex: "#059669" },
  { id: "amber", label: "Amber", hex: "#D97706" },
  { id: "graphite", label: "Graphite", hex: "#475569" },
];

export const DEFAULT_ACCENT = "#18181B";
/** Earlier defaults: anyone still on one moves to sakura rose. */
export const OLD_DEFAULT_ACCENTS = ["#7C3AED", "#C8102E"];
export const MODE_KEY = "vc_mode_v2";
export const ACCENT_KEY = "vc_accent_v2";
export const ACCENT_VARS_KEY = "vc_accent_vars_v2";

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  const n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h *= 60;
  }
  return [h, s * 100, l * 100];
}

const hsl = (h: number, s: number, l: number) => `hsl(${((h % 360) + 360) % 360.0} ${s.toFixed(1)}% ${l.toFixed(1)}%)`;

export function isHex(v: unknown): v is string {
  return typeof v === "string" && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(v);
}

/** CSS custom properties derived from one accent colour. */
export function accentVars(hex: string): Record<string, string> {
  const [r, g, b] = hexToRgb(hex);
  const [h, s, l] = rgbToHsl(r, g, b);
  const lowSat = s < 18;
  return {
    "--accent": hex,
    "--accent-rgb": `${r} ${g} ${b}`,
    "--accent-2": hsl(h, s, Math.min(l + 9, 68)),
    "--accent-3": hsl(h + (lowSat ? 0 : 38), Math.max(s, 40), Math.min(Math.max(l, 45), 58)),
    "--accent-light": hsl(h, Math.max(s, 35), 74),
    "--accent-soft": `rgb(${r} ${g} ${b} / 0.10)`,
    "--accent-flower-filter": lowSat ? "saturate(0.12) brightness(1.05)" : `hue-rotate(${Math.round(h - 268)}deg)`,
  };
}

/** Applies mode + accent to <html>. Safe to call before React hydrates. */
export function applyAppearance(mode: ThemeMode, hex: string) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.setAttribute("data-theme", mode === "dark" ? "clove" : "pearl");
  root.classList.toggle("dark", mode === "dark");
  root.removeAttribute("data-accent");
  const vars = accentVars(isHex(hex) ? hex : DEFAULT_ACCENT);
  for (const [k, v] of Object.entries(vars)) root.style.setProperty(k, v);
  try {
    localStorage.setItem(ACCENT_VARS_KEY, JSON.stringify(vars));
  } catch {}
}


/* ---------------- Themes: whole looks, not just a colour ---------------- */
export type ThemeId = "ivory" | "ladybug" | "slate" | "sage" | "midnight" | "graphite";
export interface ThemeDef {
  id: ThemeId;
  label: string;
  blurb: string;
  mode: ThemeMode;
  accent: string;
  /** preview: background, card, accent, text */
  swatch: [string, string, string, string];
}
export const THEMES: ThemeDef[] = [
  { id: "ivory", label: "Ivory", blurb: "Clean white, ink accents", mode: "light", accent: "#18181B", swatch: ["#F7F7F5", "#FFFFFF", "#18181B", "#18181B"] },
  { id: "ladybug", label: "Ladybug", blurb: "White with the logo red", mode: "light", accent: "#C8102E", swatch: ["#F7F7F5", "#FFFFFF", "#C8102E", "#18181B"] },
  { id: "slate", label: "Slate", blurb: "Cool grey, indigo", mode: "light", accent: "#3E54D3", swatch: ["#F3F5F8", "#FFFFFF", "#3E54D3", "#141821"] },
  { id: "sage", label: "Sage", blurb: "Warm paper, deep green", mode: "light", accent: "#2F6B4F", swatch: ["#F5F4EF", "#FFFFFF", "#2F6B4F", "#1A1C18"] },
  { id: "midnight", label: "Midnight", blurb: "Near-black, red accents", mode: "dark", accent: "#E5484D", swatch: ["#0B0B0D", "#151518", "#E5484D", "#F2F2F3"] },
  { id: "graphite", label: "Graphite", blurb: "Soft charcoal, indigo", mode: "dark", accent: "#6E7BF2", swatch: ["#18191C", "#212226", "#6E7BF2", "#ECECEE"] },
];
export const THEME_KEY = "vc_theme_v1";
export const DEFAULT_THEME: ThemeId = "ivory";
export const themeById = (id: string | null | undefined): ThemeDef => THEMES.find((t) => t.id === id) ?? THEMES[0];

/** Applies a whole theme to <html>: light/dark, its colours and its surfaces. */
export function applyTheme(id: ThemeId) {
  if (typeof document === "undefined") return;
  const t = themeById(id);
  applyAppearance(t.mode, t.accent);
  document.documentElement.setAttribute("data-variant", t.id);
}
