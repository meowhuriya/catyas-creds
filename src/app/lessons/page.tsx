"use client";

import * as React from "react";
import Link from "next/link";
import { BookOpen, ClipboardCheck, Layers, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import { PracticeCard, UNIT_COLOR, roman, when } from "@/components/lessons/practice";
import { LESSONS, Lesson, MASTERY_LABEL, Practice, UNIT_NAMES, lessonScore, mastery, missedItems, nextLesson, unitTest, useLessonStore } from "@/lib/lessons/store";

const MASTERY_STYLE: Record<string, string> = {
  new: "bg-[var(--ctl-fill)] text-app-ink-muted",
  started: "bg-sky-100 text-sky-700",
  shaky: "bg-red-100 text-red-700",
  good: "bg-amber-100 text-amber-800",
  mastered: "bg-emerald-100 text-emerald-700",
};

function UnitTest({ unit, onClose }: { unit: number; onClose: () => void }) {
  const [items] = React.useState(() => unitTest(unit, 12));
  const store = useLessonStore();
  const [startAt] = React.useState(() => new Date().toISOString());
  const graded = items.filter(({ lesson, p }) => (store[lesson.id]?.practice[p.id]?.at ?? "") >= startAt);
  const score = graded.length ? Math.round((graded.reduce((a, { lesson, p }) => a + store[lesson.id].practice[p.id].score, 0) / (items.length * 10)) * 100) : 0;
  return (
    <section className="space-y-4" style={{ ["--lc" as string]: UNIT_COLOR[unit] } as React.CSSProperties}>
      <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-app-border bg-app-surface/95 p-3 backdrop-blur">
        <p className="font-semibold text-app-ink">Unit {roman[unit]} test · {graded.length}/{items.length} answered</p>
        <p className="font-display text-xl font-bold tabular-nums" style={{ color: UNIT_COLOR[unit] }}>{score}/100</p>
        <button onClick={onClose} className="rounded-full border border-app-border px-3 py-1.5 text-sm text-app-ink-muted hover:text-app-ink">Finish</button>
      </div>
      {items.length === 0 && <p className="text-app-ink-muted">No lessons of this unit are ready yet.</p>}
      {items.map(({ lesson, p }, i) => <PracticeCard key={p.id} lesson={lesson} p={p as Practice} n={i + 1} compact />)}
      {graded.length === items.length && items.length > 0 && (
        <div className="vc-tile p-5 text-center">
          <p className="font-display text-3xl font-bold" style={{ color: UNIT_COLOR[unit] }}>{score}/100</p>
          <p className="mt-1 text-app-ink-muted">{score >= 85 ? "Exam-ready on this unit." : score >= 65 ? "Good. Redo the ones you missed, then test again." : "Go back to the lessons marked Needs work, then try again."}</p>
        </div>
      )}
    </section>
  );
}

export default function LessonsPage() {
  const store = useLessonStore();
  const [test, setTest] = React.useState<number | null>(null);
  const ready = LESSONS.filter((l) => l.ready !== false);
  const read = ready.filter((l) => store[l.id]?.read).length;
  const scored = ready.map((l) => lessonScore(l, store[l.id])).filter((s) => s.tried);
  const avg = scored.length ? Math.round(scored.reduce((a, s) => a + s.pct, 0) / scored.length) : 0;
  const next = nextLesson(store);
  const missed = missedItems(store).length;
  const units = Array.from(new Set(LESSONS.map((l) => l.unit))).sort();

  if (test !== null) return <div className="mx-auto max-w-3xl pb-16"><UnitTest unit={test} onClose={() => setTest(null)} /></div>;

  const daysToExam = Math.max(0, Math.ceil((new Date("2026-12-21T10:00:00").getTime() - Date.now()) / 86400000));
  const overall = Math.round((read / Math.max(1, LESSONS.length)) * 100);

  return (
    <div className="mx-auto max-w-5xl space-y-8 pb-16">
      <div className="relative overflow-hidden rounded-3xl p-6 sm:p-8" style={{ background: "linear-gradient(135deg, #1f4fbf, #7b4bd1)", color: "#fff" }}>
        <span aria-hidden className="pointer-events-none absolute -right-6 -top-14 select-none font-display text-[200px] font-bold leading-none text-white/10">∑</span>
        <p className="relative text-[11px] font-semibold uppercase tracking-[0.14em] text-white/80">Matrices and Calculus · MA101BS</p>
        <p role="heading" aria-level={1} className="relative mt-2 font-display text-[36px] font-bold leading-tight tracking-[-0.025em] text-white sm:text-[44px]">Lessons</p>
        <p className="relative mt-2 max-w-xl text-white/90">Basics first, the why behind every formula, then a graded ladder up to your own question-bank questions.</p>
        <div className="relative mt-6 grid max-w-2xl grid-cols-2 gap-3 sm:grid-cols-4">
          {[[`${read}/${LESSONS.length}`, "lessons done"], [scored.length ? `${avg}%` : "–", "practice score"], [String(missed), "missed to revise"], [String(daysToExam), daysToExam === 1 ? "day to exam" : "days to exam"]].map(([v, l]) => (
            <div key={l} className="rounded-2xl bg-white/15 px-3 py-2.5">
              <p className="font-display text-2xl font-bold tabular-nums text-white">{v}</p>
              <p className="text-xs text-white/80">{l}</p>
            </div>
          ))}
        </div>
        <div className="relative mt-5 h-1.5 max-w-2xl overflow-hidden rounded-full bg-white/25"><div className="h-full rounded-full bg-white" style={{ width: `${overall}%` }} /></div>
      </div>

      {next && (
        <Link href={`/lessons/${next.id}`} className="group flex flex-wrap items-center gap-4 rounded-3xl border border-app-border bg-app-surface p-5 transition hover:shadow-md" style={{ borderLeft: `6px solid ${UNIT_COLOR[next.unit]}` }}>
          <span className="grid h-12 w-12 flex-none place-content-center rounded-2xl text-white" style={{ background: UNIT_COLOR[next.unit] }}><Sparkles className="h-5 w-5" /></span>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: UNIT_COLOR[next.unit] }}>Next up{when(next) ? ` · ${when(next)}` : ""}</p>
            <p className="font-display text-xl font-semibold text-app-ink">{next.kind === "foundation" ? "Foundations" : next.id} · {next.title}</p>
            <p className="text-sm text-app-ink-muted">{next.minutes} min{next.qbank.length ? ` · then ${next.qbank.join(", ")}` : ""}</p>
          </div>
          <span className="rounded-full px-4 py-2 text-sm font-semibold text-white" style={{ background: UNIT_COLOR[next.unit] }}>Start</span>
        </Link>
      )}

      <div className="flex flex-wrap gap-2 text-sm">
        <Link href="/cards" className="inline-flex items-center gap-1.5 rounded-full border border-app-border px-3 py-1.5 text-app-ink-muted hover:text-app-ink"><Layers className="h-4 w-4" /> Flashcards from your lessons</Link>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-app-border px-3 py-1.5 text-app-ink-muted"><BookOpen className="h-4 w-4" /> Read the lesson → practice → mark it done</span>
      </div>

      {units.map((u) => {
        const ls = LESSONS.filter((l) => l.unit === u);
        const done = ls.filter((l) => store[l.id]?.read).length;
        const us = ls.map((l) => lessonScore(l, store[l.id])).filter((x) => x.tried);
        const uavg = us.length ? Math.round(us.reduce((a, x) => a + x.pct, 0) / us.length) : null;
        const c = UNIT_COLOR[u];
        return (
          <section key={u} className="overflow-hidden rounded-3xl border border-app-border bg-app-surface">
            <div className="flex flex-wrap items-center gap-4 p-5" style={{ background: `color-mix(in srgb, ${c} 10%, transparent)` }}>
              <span className="grid h-12 w-12 flex-none place-content-center rounded-2xl font-display text-lg font-bold text-white" style={{ background: c }}>{roman[u]}</span>
              <div className="min-w-0 flex-1">
                <h2 className="font-display text-xl font-bold leading-tight text-app-ink">{UNIT_NAMES[u]}</h2>
                <p className="text-sm text-app-ink-muted">{done}/{ls.length} done{uavg !== null ? ` · practice ${uavg}%` : ""}</p>
                <div className="mt-2 h-1.5 max-w-xs overflow-hidden rounded-full bg-[var(--ctl-fill)]"><div className="h-full rounded-full" style={{ width: `${(done / ls.length) * 100}%`, background: c }} /></div>
              </div>
              <button onClick={() => setTest(u)} className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-semibold text-white" style={{ background: c }}>
                <ClipboardCheck className="h-4 w-4" /> Unit test
              </button>
            </div>
            <ol className="divide-y divide-app-border">
              {ls.map((l: Lesson) => {
                const m = mastery(l, store[l.id]);
                const sc = lessonScore(l, store[l.id]);
                const off = l.ready === false;
                const isDone = !!store[l.id]?.read;
                return (
                  <li key={l.id}>
                    <Link href={`/lessons/${l.id}`} className={cn("flex items-center gap-3 px-5 py-3.5 transition hover:bg-[var(--ctl-fill)]", off && "opacity-60")}>
                      <span className={cn("grid h-9 w-9 flex-none place-content-center rounded-full text-xs font-bold", isDone ? "text-white" : "border-2")} style={isDone ? { background: c } : { borderColor: c, color: c }}>
                        {isDone ? "✓" : l.kind === "foundation" ? "F" : l.id.slice(1)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold text-app-ink">{l.title}</p>
                        <p className="truncate text-xs text-app-ink-muted">{when(l) || `${l.minutes} min`}{l.qbank.length ? ` · ${l.qbank.join(", ")}` : " · basics"}</p>
                      </div>
                      <span className={cn("hidden flex-none rounded-full px-2 py-0.5 text-xs font-semibold sm:inline", off ? "bg-[var(--ctl-fill)] text-app-ink-muted" : MASTERY_STYLE[m])}>{off ? "Being written" : isDone ? "Done" : MASTERY_LABEL[m]}</span>
                      {sc.tried > 0 && <span className="flex-none text-sm font-semibold tabular-nums" style={{ color: c }}>{sc.pct}%</span>}
                    </Link>
                  </li>
                );
              })}
            </ol>
          </section>
        );
      })}
    </div>
  );
}
