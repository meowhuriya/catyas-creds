"use client";

import * as React from "react";
import { Minus, Plus } from "lucide-react";
import { cn } from "@/lib/utils";

/** Reading settings for lessons. They sit on top of the app theme, so a lesson
 *  always looks the way she chose, whatever the app theme is. */
export type ReaderTheme = "white" | "rose" | "paper" | "sepia" | "mint" | "night";
export type ReaderFont = "serif" | "sans" | "easy";
export interface ReaderPrefs { theme: ReaderTheme; size: number; font: ReaderFont; wide: boolean; rail: boolean }

const KEY = "vc_reader_v1";
const DEF: ReaderPrefs = { theme: "rose", size: 18, font: "serif", wide: false, rail: true };
export const READER_SIZES = [15, 16.5, 18, 19.5, 21, 23];
export const READER_THEMES: { id: ReaderTheme; name: string; bg: string; dot: string }[] = [
  { id: "white", name: "White", bg: "#ffffff", dot: "#2563eb" },
  { id: "rose", name: "Rose", bg: "#fdf3f4", dot: "#c2466a" },
  { id: "paper", name: "Paper", bg: "#fbf8f3", dot: "#b4532a" },
  { id: "sepia", name: "Sepia", bg: "#f3e9d2", dot: "#8c5a2b" },
  { id: "mint", name: "Mint", bg: "#eef6f1", dot: "#1f7a5c" },
  { id: "night", name: "Night", bg: "#16171b", dot: "#f0a46a" },
];

type Ctx = [ReaderPrefs, (p: Partial<ReaderPrefs>) => void];
const ReaderCtx = React.createContext<Ctx>([DEF, () => {}]);
export const useReader = () => React.useContext(ReaderCtx);

export function ReaderRoot({ children, className }: { children: React.ReactNode; className?: string }) {
  const [prefs, setPrefs] = React.useState<ReaderPrefs>(DEF);
  React.useEffect(() => {
    try {
      const s = JSON.parse(localStorage.getItem(KEY) || "null");
      if (s && typeof s === "object") setPrefs({ ...DEF, ...s });
    } catch {}
  }, []);
  const set = React.useCallback((p: Partial<ReaderPrefs>) => {
    setPrefs((o) => {
      const n = { ...o, ...p };
      try { localStorage.setItem(KEY, JSON.stringify(n)); } catch {}
      return n;
    });
  }, []);
  return (
    <ReaderCtx.Provider value={[prefs, set]}>
      <div className={cn("vc-reader", className)} data-r={prefs.theme} data-f={prefs.font} style={{ ["--r-size" as string]: `${prefs.size}px` } as React.CSSProperties}>
        {children}
      </div>
    </ReaderCtx.Provider>
  );
}

/** Theme, text size, font and width. Used in the side rail and in the mobile "Aa" panel. */
export function ReaderSettings({ className, showWidth = true }: { className?: string; showWidth?: boolean }) {
  const [p, set] = useReader();
  const i = READER_SIZES.indexOf(p.size);
  const idx = i < 0 ? 2 : i;
  return (
    <div className={cn("space-y-4 text-[14px]", className)}>
      <div>
        <p className="rd-label mb-2">Reading theme</p>
        <div className="flex flex-wrap gap-2">
          {READER_THEMES.map((t) => (
            <button key={t.id} onClick={() => set({ theme: t.id })} title={t.name} aria-label={`${t.name} theme`} aria-pressed={p.theme === t.id}
              className={cn("rd-swatch", p.theme === t.id && "is-on")} style={{ background: t.bg }}>
              <span style={{ background: t.dot }} />
            </button>
          ))}
        </div>
      </div>
      <div>
        <p className="rd-label mb-2">Text size</p>
        <div className="rd-seg">
          <button onClick={() => set({ size: READER_SIZES[Math.max(0, idx - 1)] })} aria-label="Smaller text" disabled={idx === 0}><Minus className="h-4 w-4" /></button>
          <span className="tabular-nums">{Math.round(p.size)}px</span>
          <button onClick={() => set({ size: READER_SIZES[Math.min(READER_SIZES.length - 1, idx + 1)] })} aria-label="Bigger text" disabled={idx === READER_SIZES.length - 1}><Plus className="h-4 w-4" /></button>
        </div>
      </div>
      <div>
        <p className="rd-label mb-2">Font</p>
        <div className="rd-seg">
          {([["serif", "Serif"], ["sans", "Sans"], ["easy", "Easy read"]] as const).map(([id, name]) => (
            <button key={id} onClick={() => set({ font: id })} className={cn(p.font === id && "is-on")}>{name}</button>
          ))}
        </div>
      </div>
      {showWidth && (
        <div>
          <p className="rd-label mb-2">Line width</p>
          <div className="rd-seg">
            <button onClick={() => set({ wide: false })} className={cn(!p.wide && "is-on")}>Comfy</button>
            <button onClick={() => set({ wide: true })} className={cn(p.wide && "is-on")}>Full</button>
          </div>
        </div>
      )}
    </div>
  );
}
