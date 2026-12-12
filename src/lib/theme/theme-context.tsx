"use client";

import * as React from "react";
import { onCloudSyncUpdate } from "@/lib/cloud-sync/synced-storage";
import { DEFAULT_THEME, THEMES, THEME_KEY, ThemeId, ThemeMode, applyTheme, themeById } from "./accent";

// Kept for older imports. "pearl" = light, "clove" = dark.
export type AppTheme = "pearl" | "clove" | "strawberry" | "obsidian" | "harvard" | "heritage";

interface ThemeContextType {
  /** The whole look (Ivory, Midnight, …). */
  themeId: ThemeId;
  setThemeId: (id: ThemeId) => void;
  theme: AppTheme;
  setTheme: (theme: AppTheme) => void;
  cycleTheme: () => void;
  mode: ThemeMode;
  setMode: (mode: ThemeMode) => void;
  toggleMode: () => void;
  accent: string;
  setAccent: (hex: string) => void;
}

const ThemeContext = React.createContext<ThemeContextType>({
  themeId: DEFAULT_THEME,
  setThemeId: () => {},
  theme: "pearl",
  setTheme: () => {},
  cycleTheme: () => {},
  mode: "light",
  setMode: () => {},
  toggleMode: () => {},
  accent: themeById(DEFAULT_THEME).accent,
  setAccent: () => {},
});

const LAST_LIGHT = "vc_theme_last_light";
const LAST_DARK = "vc_theme_last_dark";

function readSaved(): ThemeId {
  try {
    return themeById(localStorage.getItem(THEME_KEY)).id;
  } catch {
    return DEFAULT_THEME;
  }
}

/** Cross-fades the whole page between themes where the browser supports it. */
function smoothly(fn: () => void) {
  const d = document as Document & { startViewTransition?: (cb: () => void) => unknown };
  const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  if (d.startViewTransition && !reduce) d.startViewTransition(fn);
  else fn();
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [themeId, setId] = React.useState<ThemeId>(DEFAULT_THEME);

  React.useEffect(() => {
    const id = readSaved();
    setId(id);
    applyTheme(id);
    return onCloudSyncUpdate(THEME_KEY, () => {
      const n = readSaved();
      setId(n);
      applyTheme(n);
    });
  }, []);

  const setThemeId = React.useCallback((id: ThemeId) => {
    const t = themeById(id);
    try {
      localStorage.setItem(THEME_KEY, t.id);
      localStorage.setItem(t.mode === "dark" ? LAST_DARK : LAST_LIGHT, t.id);
    } catch {}
    smoothly(() => {
      setId(t.id);
      applyTheme(t.id);
    });
  }, []);

  const t = themeById(themeId);
  const setMode = React.useCallback(
    (m: ThemeMode) => {
      if (themeById(themeId).mode === m) return;
      let next: ThemeId = m === "dark" ? "midnight" : "ivory";
      try {
        const last = localStorage.getItem(m === "dark" ? LAST_DARK : LAST_LIGHT);
        if (last && THEMES.some((x) => x.id === last && x.mode === m)) next = last as ThemeId;
      } catch {}
      setThemeId(next);
    },
    [themeId, setThemeId]
  );
  const toggleMode = React.useCallback(() => setMode(t.mode === "dark" ? "light" : "dark"), [t.mode, setMode]);
  const theme: AppTheme = t.mode === "dark" ? "clove" : "pearl";
  const setTheme = React.useCallback((x: AppTheme) => setMode(x === "pearl" ? "light" : "dark"), [setMode]);

  return (
    <ThemeContext.Provider value={{ themeId, setThemeId, theme, setTheme, cycleTheme: toggleMode, mode: t.mode, setMode, toggleMode, accent: t.accent, setAccent: () => {} }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return React.useContext(ThemeContext);
}

/** Compatibility helper for older callers. */
export function applyThemeToDOM(theme: AppTheme) {
  applyTheme(theme === "pearl" ? "ivory" : "midnight");
}
