"use client";

import * as React from "react";
import { Check, Moon, Palette, Sun } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useTheme } from "@/lib/theme/theme-context";
import { THEMES } from "@/lib/theme/accent";
import { cn } from "@/lib/utils";

/** Theme picker: each theme is a whole look (surfaces, text and accent together). */
export function AppearancePanel({ className }: { className?: string }) {
  const { themeId, setThemeId } = useTheme();
  return (
    <div className={cn("grid grid-cols-2 gap-2", className)}>
      {THEMES.map((t) => {
        const [bg, card, acc, ink] = t.swatch;
        const active = t.id === themeId;
        return (
          <button
            key={t.id}
            type="button"
            onClick={() => setThemeId(t.id)}
            aria-pressed={active}
            className={cn(
              "vc-press group overflow-hidden rounded-xl border text-left transition-all duration-300",
              active ? "border-[var(--color-ink)] shadow-[0_0_0_1px_var(--color-ink)]" : "border-[var(--hair)] hover:border-[var(--hair-strong)]"
            )}
          >
            <span className="block p-2" style={{ background: bg }}>
              <span className="block rounded-md p-1.5" style={{ background: card, boxShadow: "0 1px 2px rgba(0,0,0,.08)" }}>
                <span className="block h-1.5 w-10 rounded-full" style={{ background: ink, opacity: 0.85 }} />
                <span className="mt-1 block h-1.5 w-6 rounded-full" style={{ background: ink, opacity: 0.3 }} />
                <span className="mt-1.5 flex items-center gap-1">
                  <span className="block h-2.5 w-8 rounded-full" style={{ background: acc }} />
                  <span className="block h-2.5 w-2.5 rounded-full" style={{ background: acc, opacity: 0.35 }} />
                </span>
              </span>
            </span>
            <span className="flex items-center justify-between gap-1 px-2.5 py-1.5">
              <span className="min-w-0">
                <span className="block text-[12.5px] font-semibold text-[var(--color-ink)]">{t.label}</span>
                <span className="block truncate text-[10.5px] text-[var(--color-ink-muted)]">{t.blurb}</span>
              </span>
              {active && <Check className="h-3.5 w-3.5 shrink-0 text-[var(--color-ink)]" />}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export function AppearanceControl() {
  const { mode, toggleMode } = useTheme();
  return (
    <div className="flex items-center gap-1">
      <button
        type="button"
        onClick={toggleMode}
        aria-label={mode === "dark" ? "Switch to light mode" : "Switch to dark mode"}
        title={mode === "dark" ? "Light mode" : "Dark mode"}
        className="flex h-9 w-9 items-center justify-center rounded-xl text-[var(--color-ink-muted)] transition hover:bg-[var(--wash)] hover:text-[var(--color-ink)]"
      >
        {mode === "dark" ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
      </button>
      <Popover>
        <PopoverTrigger asChild>
          <button
            type="button"
            aria-label="Choose a theme"
            title="Theme"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-[var(--color-ink-muted)] transition hover:bg-[var(--wash)] hover:text-[var(--color-ink)]"
          >
            <Palette className="h-[18px] w-[18px]" />
          </button>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-[300px] p-4">
          <p className="mb-3 font-display text-[15px] font-semibold text-[var(--color-ink)]">Theme</p>
          <AppearancePanel />
        </PopoverContent>
      </Popover>
    </div>
  );
}
