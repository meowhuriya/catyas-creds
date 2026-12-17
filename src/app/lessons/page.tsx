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

  return (
    <div className="mx-auto max-w-5xl space-y-8 pb-16">
      <header className="space-y-1">
        <p className="text-[13px] font-medium text-app-ink-muted">Matrices and Calculus · exam 21 Dec, 10 am</p>
        <h1 className="font-display text-[34px] font-semibold leading-tight tracking-[-0.025em] text-app-ink">Lessons</h1>
        <p className="max-w-2xl text-app-ink-muted">Basics first, the why behind every formula, then a graded practice ladder up to your own question-bank questions.</p>
      </header>

      <section className="grid gap-3 sm:grid-cols-3">
        {next ? (
          <Link href={`/lessons/${next.id}`} className="vc-tile space-y-1 p-4 hover:border-app-accent sm:col-span-1" style={{ borderTop: `4px solid ${UNIT_COLOR[next.unit]}` }}>
            <p className="flex items-center gap-1.5 text-xs font-medium text-app-ink-muted"><Sparkles className="h-3.5 w-3.5" /> Next up{when(next) ? ` · ${when(next)}` : ""}</p>
            <p className="font-display text-xl font-semibold text-app-ink">{next.id} · {next.title}</p>
            <p className="text-xs text-app-ink-muted">{next.minutes} min{next.qbank.length ? ` · then ${next.qbank.join(", ")}` : ""}</p>
          </Link>
        ) : <div className="vc-tile p-4 text-app-ink-muted">All ready lessons done.</div>}
        <div className="vc-tile space-y-1 p-4">
          <p className="flex items-center gap-1.5 text-xs font-medium text-app-ink-muted"><BookOpen className="h-3.5 w-3.5" /> Progress</p>
          <p className="font-display text-2xl text-app-ink tabular-nums">{read}<span className="text-sm text-app-ink-muted"> / {LESSONS.length} lessons done</span></p>
          <p className="text-xs text-app-ink-muted">{scored.length ? `Average practice score ${avg}%` : "Your practice scores show up here."}</p>
        </div>
        <Link href="/cards" className="vc-tile space-y-1 p-4 hover:border-app-accent">
          <p className="flex items-center gap-1.5 text-xs font-medium text-app-ink-muted"><Layers className="h-3.5 w-3.5" /> Flashcards</p>
          <p className="font-display text-2xl text-app-ink tabular-nums">{missed}<span className="text-sm text-app-ink-muted"> missed to revise</span></p>
          <p className="text-xs text-app-ink-muted">Practice you got wrong comes back as cards, plus every lesson's formula box.</p>
        </Link>
      </section>

      {units.map((u) => {
        const ls = LESSONS.filter((l) => l.unit === u);
        return (
          <section key={u} className="space-y-3">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: UNIT_COLOR[u] }}>Unit {roman[u]}</p>
                <h2 className="font-display text-2xl font-bold text-app-ink">{UNIT_NAMES[u]}</h2>
              </div>
              <button onClick={() => setTest(u)} className="inline-flex items-center gap-1.5 rounded-full border border-app-border px-3 py-1.5 text-sm text-app-ink-muted hover:text-app-ink">
                <ClipboardCheck className="h-4 w-4" /> Unit {roman[u]} test
              </button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {ls.map((l: Lesson) => {
                const m = mastery(l, store[l.id]);
                const sc = lessonScore(l, store[l.id]);
                const off = l.ready === false;
                return (
                  <Link key={l.id} href={`/lessons/${l.id}`} className={cn("vc-tile flex flex-col gap-2 p-4 hover:border-app-accent", off && "opacity-60")} style={{ borderLeft: `4px solid ${UNIT_COLOR[u]}` }}>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold" style={{ color: UNIT_COLOR[u] }}>{l.kind === "foundation" ? "Foundations" : l.id}{when(l) ? ` · ${when(l)}` : ""}</span>
                      <span className={cn("rounded-full px-2 py-0.5 font-semibold", off ? "bg-[var(--ctl-fill)] text-app-ink-muted" : MASTERY_STYLE[m])}>{off ? "Being written" : store[l.id]?.read ? "Done" : MASTERY_LABEL[m]}</span>
                    </div>
                    <p className="font-semibold leading-snug text-app-ink">{l.title}</p>
                    <p className="text-sm text-app-ink-muted">{l.promise}</p>
                    <div className="mt-auto flex flex-wrap items-center gap-1.5 text-xs text-app-ink-muted">
                      <span>{l.minutes} min</span>
                      {!off && <span>· {sc.tried}/{sc.total} practice{sc.tried ? ` · ${sc.pct}%` : ""}</span>}
                      {l.qbank.map((q) => <span key={q} className="rounded px-1.5 py-0.5 font-semibold text-white" style={{ background: UNIT_COLOR[u] }}>{q}</span>)}
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
