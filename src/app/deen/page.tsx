"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { BookOpen, Check, Flame, Sparkles } from "lucide-react";
import { Orb, PALETTES } from "@/components/deen/orb";
import { BUTTERFLY_NAME, DeenDay, PRAYERS, Prayer, isButterfly, isFull, prayedCount, streak, updateDeenDay, useDeenDays } from "@/lib/deen/store";
import { todayKey } from "@/lib/notes/study";
import { addDays } from "@/lib/focus/store";
import { SoundEngine } from "@/lib/sound-engine";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

function hijri(date: string) {
  try {
    return new Intl.DateTimeFormat("en-u-ca-islamic-umalqura", { day: "numeric", month: "long", year: "numeric" }).format(new Date(date + "T12:00:00"));
  } catch {
    return "";
  }
}
const nice = (k: string) => new Date(k + "T00:00:00").toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" });

export default function DeenPage() {
  const days = useDeenDays();
  const toast = useToast();
  const today = todayKey();
  const [day, setDay] = React.useState(today);
  const [celebrate, setCelebrate] = React.useState(false);
  const d: DeenDay = days[day] ?? { prayers: {} };
  const count = prayedCount(d);
  const full = isFull(d);
  const fly = isButterfly(d);
  const next = PRAYERS.find((p) => !d.prayers[p.id]);

  const after = (nd: DeenDay, what: string) => {
    if (isButterfly(nd) && !isButterfly(d)) {
      SoundEngine.getInstance().playRankUp();
      setCelebrate(true);
    } else if (isFull(nd) && !isFull(d)) {
      SoundEngine.getInstance().playBloom();
      toast.success("All five orbs ✨", nd.quran ? "" : "Read some Quran to awaken the Celestial Butterfly.");
    } else if (what) {
      SoundEngine.getInstance().playBloom();
      toast.success(what, `${prayedCount(nd)}/5 today`);
    }
  };

  const togglePrayer = (p: Prayer) => {
    const on = !d.prayers[p];
    const nd: DeenDay = { ...d, prayers: { ...d.prayers, [p]: on } };
    updateDeenDay(day, () => nd);
    if (on) after(nd, `${PRAYERS.find((x) => x.id === p)!.orb} orb collected`);
  };
  const toggleQuran = () => {
    const nd: DeenDay = { ...d, quran: !d.quran };
    updateDeenDay(day, () => nd);
    if (nd.quran) after(nd, "");
  };

  const fullStreak = streak(days, today, isFull);
  const flyStreak = streak(days, today, isButterfly);
  const quranStreak = streak(days, today, (x) => !!x?.quran);
  const history = Array.from({ length: 28 }, (_, i) => addDays(today, i - 27));
  const monthOrbs = history.reduce((a, k) => a + prayedCount(days[k]), 0);
  const monthFlies = history.filter((k) => isButterfly(days[k])).length;

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[13px] font-medium text-app-ink-muted">{nice(day)}{hijri(day) ? ` · ${hijri(day)}` : ""}</p>
          <h1 className="font-display text-[34px] font-semibold leading-tight tracking-[-0.025em] text-app-ink">Namaz &amp; Quran</h1>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {Array.from({ length: 7 }, (_, i) => addDays(today, i - 6)).map((k) => (
            <button key={k} onClick={() => setDay(k)} className={cn("flex flex-col items-center rounded-xl px-2.5 py-1.5 text-[11px] font-medium transition-colors", k === day ? "bg-app-ink text-app-surface" : "bg-[var(--ctl-fill)] text-app-ink-muted hover:text-app-ink")}>
              <span>{k === today ? "Today" : new Date(k + "T00:00:00").toLocaleDateString(undefined, { weekday: "short" })}</span>
              <span className="mt-0.5 flex gap-[2px]">
                {PRAYERS.map((p) => (
                  <span key={p.id} className="h-1.5 w-1.5 rounded-full" style={{ background: days[k]?.prayers?.[p.id] ? PALETTES[p.id].mid : "rgba(148,163,184,.35)" }} />
                ))}
              </span>
            </button>
          ))}
        </div>
      </header>

      {/* the orbs */}
      <section className="relative overflow-hidden rounded-3xl px-5 py-7 text-white sm:px-8" style={{ background: "radial-gradient(ellipse at 50% 0%, #2a2160 0%, #120f2b 45%, #07060f 100%)" }}>
        {Array.from({ length: 28 }, (_, i) => (
          <span key={i} aria-hidden className="pointer-events-none absolute rounded-full bg-white" style={{ left: `${(i * 37) % 100}%`, top: `${(i * 53) % 100}%`, width: i % 4 ? 1.5 : 2.5, height: i % 4 ? 1.5 : 2.5, opacity: 0.25 + ((i * 7) % 10) / 20 }} />
        ))}
        <div className="relative grid grid-cols-3 gap-y-6 sm:grid-cols-5">
          {PRAYERS.map((p) => {
            const on = !!d.prayers[p.id];
            return (
              <button key={p.id} onClick={() => togglePrayer(p.id)} className="group flex flex-col items-center gap-2 focus:outline-none" aria-pressed={on} title={on ? `Undo ${p.name}` : `I prayed ${p.name}`}>
                <span key={String(on)} className={cn("transition-transform group-hover:scale-105 group-active:scale-95", on && "vc-orb-pop")}>
                  <Orb kind={p.id} size={92} lit={on} float />
                </span>
                <span className="text-center leading-tight">
                  <span className="block text-sm font-semibold">{p.name} <span className="font-normal text-white/60">{p.arabic}</span></span>
                  <span className={cn("block text-[11px]", on ? "text-white/80" : "text-white/40")}>{on ? p.orb : `Tap after ${p.name}`}</span>
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative mt-7 flex flex-col items-center gap-3 border-t border-white/10 pt-6 sm:flex-row sm:justify-center sm:gap-8">
          <div className="flex flex-col items-center">
            <span key={String(fly)} className={cn(fly && "vc-orb-pop")}>
              <Orb kind="butterfly" size={128} lit={fly} float />
            </span>
            <p className={cn("mt-1 text-sm font-bold uppercase tracking-[0.25em]", fly ? "text-cyan-200" : "text-white/40")}>{BUTTERFLY_NAME}</p>
          </div>
          <div className="max-w-xs space-y-3 text-center sm:text-left">
            <p className="text-sm text-white/80">
              {fly
                ? "All five prayers and the Quran. MashaAllah, a perfect day ✨"
                : full
                  ? "All five orbs! Read some Quran to awaken the butterfly."
                  : `${count}/5 orbs${next ? ` · ${next.name} next` : ""}. All five + Quran = the ${BUTTERFLY_NAME}.`}
            </p>
            <button onClick={toggleQuran} className={cn("inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition-colors", d.quran ? "bg-emerald-400/20 text-emerald-200 ring-1 ring-emerald-300/40" : "bg-white text-[#14161F] hover:bg-white/90")}>
              {d.quran ? <Check className="h-4 w-4" /> : <BookOpen className="h-4 w-4" />} {d.quran ? "Quran read" : "I read Quran"}
            </button>
            {d.quran && (
              <input
                value={d.quranNote ?? ""}
                onChange={(e) => updateDeenDay(day, (x) => ({ ...x, quranNote: e.target.value }))}
                placeholder="What did you read? (e.g. 2 pages, Surah Al-Mulk)"
                className="w-full rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs text-white placeholder:text-white/40"
              />
            )}
          </div>
        </div>
      </section>

      {/* streaks */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ["All 5 prayers", fullStreak, "days in a row"],
          ["Butterfly days", flyStreak, "in a row"],
          ["Quran", quranStreak, "days in a row"],
          ["Orbs in 4 weeks", monthOrbs, `${monthFlies} butterfl${monthFlies === 1 ? "y" : "ies"}`],
        ].map(([label, n, sub]) => (
          <div key={String(label)} className="vc-tile p-4">
            <p className="text-xs font-medium text-app-ink-muted">{label}</p>
            <p className="mt-1 flex items-center gap-1.5 font-display text-3xl font-semibold text-app-ink">{typeof n === "number" && label !== "Orbs in 4 weeks" && <Flame className="h-5 w-5 text-amber-500" />}{n}</p>
            <p className="text-[11px] text-app-ink-muted">{sub}</p>
          </div>
        ))}
      </section>

      {/* history */}
      <section className="vc-tile p-5">
        <div className="mb-3 flex items-baseline justify-between">
          <p className="text-sm font-semibold text-app-ink">Last 4 weeks</p>
          <p className="text-[11px] text-app-ink-muted">Tap a day to fill in what you missed</p>
        </div>
        <div className="grid grid-cols-7 gap-2">
          {history.map((k) => {
            const x = days[k];
            return (
              <button key={k} onClick={() => { setDay(k); window.scrollTo({ top: 0, behavior: "smooth" }); }} title={`${nice(k)}: ${prayedCount(x)}/5${x?.quran ? " + Quran" : ""}`}
                className={cn("flex flex-col items-center gap-1 rounded-xl py-2 transition-colors hover:bg-[var(--ctl-fill)]", k === day && "ring-1 ring-app-accent")}>
                <span className="text-[10px] font-semibold text-app-ink-muted">{new Date(k + "T00:00:00").getDate()}</span>
                {isButterfly(x) ? (
                  <Orb kind="butterfly" size={30} />
                ) : (
                  <span className="flex h-[30px] flex-wrap items-center justify-center gap-[3px] px-1" style={{ maxWidth: 34 }}>
                    {PRAYERS.map((p) => (
                      <span key={p.id} className="h-2 w-2 rounded-full" style={{ background: x?.prayers?.[p.id] ? `radial-gradient(circle at 35% 30%, ${PALETTES[p.id].core}, ${PALETTES[p.id].mid} 60%, ${PALETTES[p.id].edge})` : "rgba(148,163,184,.28)" }} />
                    ))}
                  </span>
                )}
                {x?.quran && !isButterfly(x) ? <BookOpen className="h-2.5 w-2.5 text-emerald-500" /> : <span className="h-2.5" />}
              </button>
            );
          })}
        </div>
      </section>

      {celebrate &&
        typeof document !== "undefined" &&
        createPortal(
          <div onClick={() => setCelebrate(false)} role="dialog" aria-label="Celestial Butterfly earned" className="fixed inset-0 z-[320] flex cursor-pointer flex-col items-center justify-center overflow-hidden text-white" style={{ background: "radial-gradient(ellipse at 50% 42%, #1f6c7a66 0%, #0b0f1d 50%, #05060b 100%)" }}>
            <div className="vc-orb-rise flex flex-col items-center">
              <Orb kind="butterfly" size={260} float />
              <p className="mt-6 text-[12px] font-bold uppercase tracking-[0.6em] text-white/60">A perfect day</p>
              <h2 className="mt-2 px-6 text-center font-display text-[40px] font-bold uppercase leading-none tracking-[0.1em] text-cyan-200 md:text-[56px]" style={{ textShadow: "0 0 30px #7de3e8aa" }}>{BUTTERFLY_NAME}</h2>
              <p className="mt-4 flex items-center gap-2 text-lg text-white/85"><Sparkles className="h-4 w-4 text-amber-300" /> All five prayers and the Quran. MashaAllah!</p>
            </div>
            <p className="absolute bottom-[8%] text-xs uppercase tracking-[0.4em] text-white/40">Tap to continue</p>
          </div>,
          document.body
        )}
    </div>
  );
}
