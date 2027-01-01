"use client";

import * as React from "react";
import { Check, Moon, Palette, Sun } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useTheme } from "@/lib/theme/theme-context";
import { THEMES } from "@/lib/theme/accent";
import { cn } from "@/lib/utils";
import { useLook } from "@/lib/theme/look";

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
          <LookSwitch />
        </PopoverContent>
      </Popover>
    </div>
  );
}

/** iOS look (default) or the classic themes. The classic theme grid shows only in the classic look. */
function LookSwitch() {
  const [look, setLook] = useLook();
  return (
    <div>
      <p className="mb-2 font-display text-[15px] font-semibold text-[var(--color-ink)]">Look</p>
      <div className="mb-3 grid grid-cols-2 gap-1 rounded-xl bg-[var(--color-surface-muted)] p-1">
        {(["ios", "classic"] as const).map((l) => (
          <button key={l} type="button" onClick={() => setLook(l)} aria-pressed={look === l}
            className={cn("rounded-lg px-3 py-1.5 text-[13px] font-semibold transition", look === l ? "bg-[var(--color-surface)] text-[var(--color-ink)] shadow-sm" : "text-[var(--color-ink-muted)]")}>
            {l === "ios" ? "iOS" : "Classic themes"}
          </button>
        ))}
      </div>
      {look === "classic" ? <AppearancePanel /> : <p className="text-[12.5px] text-[var(--color-ink-muted)]">Apple-style look with soft sticker colours. Use the moon button for dark mode.</p>}
    </div>
  );
}
