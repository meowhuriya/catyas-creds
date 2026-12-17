"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Inline, Rich } from "@/components/lessons/rich";
import { PracticeCard, Steps, UNIT_COLOR, roman, when } from "@/components/lessons/practice";
import { LESSONS, MASTERY_LABEL, Practice, RUNG_LABEL, UNIT_NAMES, answerQuick, lessonById, lessonScore, markOpened, markRead, mastery, useLessonStore } from "@/lib/lessons/store";

export default function LessonPage() {
  const { id } = useParams<{ id: string }>();
  const lesson = lessonById(id);
  const store = useLessonStore();
  React.useEffect(() => { if (lesson && lesson.ready !== false) markOpened(lesson.id); }, [lesson]);
  if (!lesson) return <p className="p-6 text-app-ink-muted">Lesson not found. <Link href="/lessons" className="underline">All lessons</Link></p>;
  const idx = LESSONS.indexOf(lesson);
  const prev = LESSONS[idx - 1];
  const next = LESSONS[idx + 1];
  const p = store[lesson.id];
  const sc = lessonScore(lesson, p);
  const m = mastery(lesson, p);
  const color = UNIT_COLOR[lesson.unit];
  const rungs: Practice["rung"][] = ["warm", "build", "saq", "exam"];
  let n = 0;

  return (
    <div className="mx-auto max-w-3xl space-y-8 pb-16" style={{ ["--lc" as string]: color } as React.CSSProperties}>
      <Link href="/lessons" className="inline-flex items-center gap-1 text-sm text-app-ink-muted hover:text-app-ink"><ArrowLeft className="h-4 w-4" /> All lessons</Link>

      <header className="rounded-2xl p-6 text-white sm:p-8" style={{ background: color }}>
        <p className="text-xs font-semibold uppercase tracking-wider opacity-85">
          Unit {roman[lesson.unit]} · {lesson.kind === "foundation" ? "Foundations" : `Lesson ${lesson.id.slice(1)}`} · {lesson.minutes} min{when(lesson) ? ` · planned ${when(lesson)}` : ""}
        </p>
        <h1 className="mt-3 font-display text-[34px] font-bold leading-[1.05] tracking-[-0.02em] sm:text-[42px]">{lesson.title}</h1>
        <p className="mt-3 max-w-xl text-[17px] opacity-95">{lesson.promise}</p>
        {lesson.ready !== false && (
          <div className="mt-5 flex flex-wrap items-center gap-3 text-sm">
            <span className="rounded-full bg-white/20 px-3 py-1 font-semibold">{MASTERY_LABEL[m]}</span>
            <span className="opacity-90">{sc.tried}/{sc.total} practice done{sc.tried ? ` · score ${sc.pct}%` : ""}</span>
          </div>
        )}
      </header>

      {lesson.ready === false ? (
        <div className="vc-tile p-6 text-app-ink-muted">This lesson is being written. It will appear here before its planned time{when(lesson) ? ` (${when(lesson)})` : ""}. It covers {lesson.qbank.join(", ") || "the basics of this unit"}.</div>
      ) : (
        <>
          <section className="vc-tile space-y-2 p-5" style={{ borderLeft: `4px solid ${color}` }}>
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--lc)]">After this lesson you can</p>
            <ul className="list-disc space-y-1 pl-5 text-app-ink">{lesson.outcomes.map((o, i) => <li key={i}><Inline text={o} /></li>)}</ul>
          </section>

          <section className="space-y-3">
            <h2 className="font-display text-2xl font-bold text-app-ink">Words you'll meet</h2>
            <dl className="grid gap-2 sm:grid-cols-2">
              {lesson.terms.map(([t, d]) => (
                <div key={t} className="rounded-xl border border-app-border p-3">
                  <dt className="font-semibold text-app-ink"><Inline text={t} /></dt>
                  <dd className="mt-0.5 text-sm text-app-ink-muted"><Inline text={d} /></dd>
                </div>
              ))}
            </dl>
          </section>

          {lesson.sections.map((s, i) => (
            <section key={i} className="space-y-3">
              <p className="text-xs font-bold text-[var(--lc)]">{String(i + 1).padStart(2, "0")}</p>
              <h2 className="font-display text-[26px] font-bold leading-tight tracking-[-0.015em] text-app-ink">{s.h}</h2>
              <Rich text={s.body} className="text-[16.5px] leading-relaxed text-app-ink" />
            </section>
          ))}

          <section className="vc-tile space-y-4 p-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--lc)]">Worked example</p>
            <div className="text-[16px] font-semibold text-app-ink"><Rich text={lesson.example.q} /></div>
            <Steps steps={lesson.example.steps} />
            <p className="rounded-xl bg-[color-mix(in_srgb,var(--lc)_10%,transparent)] px-3 py-2 font-semibold text-app-ink"><Inline text={lesson.example.answer} /></p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display text-2xl font-bold text-app-ink">Mistakes that cost marks</h2>
            <ul className="space-y-1.5">{lesson.mistakes.map((x, i) => <li key={i} className="flex gap-2 text-app-ink"><X className="mt-1 h-4 w-4 flex-none text-red-500" /><span><Inline text={x} /></span></li>)}</ul>
          </section>

          <section className="space-y-4">
            <div>
              <h2 className="font-display text-2xl font-bold text-app-ink">Practice ladder</h2>
              <p className="text-sm text-app-ink-muted">Warm-ups, then build-ups, then your own question-bank questions. Every answer is graded; long-question grades also count in your Finals Q-bank.</p>
            </div>
            {rungs.map((r) => {
              const items = lesson.practice.filter((x) => x.rung === r);
              if (!items.length) return null;
              return (
                <div key={r} className="space-y-3">
                  <p className="text-sm font-semibold text-app-ink">{RUNG_LABEL[r]}{items.length > 1 ? "s" : ""}</p>
                  {items.map((x) => <PracticeCard key={x.id} lesson={lesson} p={x} n={++n} />)}
                </div>
              );
            })}
          </section>

          {lesson.quick.length > 0 && (
            <section className="space-y-3">
              <h2 className="font-display text-2xl font-bold text-app-ink">Quick check</h2>
              {lesson.quick.map((q, i) => {
                const chosen = p?.quick[i];
                return (
                  <div key={i} className="vc-tile space-y-2 p-4">
                    <p className="font-semibold text-app-ink"><Inline text={q.q} /></p>
                    <div className="grid gap-2">
                      {q.options.map((o, j) => (
                        <button key={j} onClick={() => chosen === undefined && answerQuick(lesson.id, i, j)}
                          className={cn("rounded-xl border px-3 py-2 text-left text-sm", chosen !== undefined && j === q.answer ? "border-emerald-400 bg-emerald-50 text-emerald-800" : chosen === j ? "border-red-300 bg-red-50 text-red-700" : "border-app-border hover:border-[var(--lc)]")}>
                          <span className="mr-2 font-semibold text-app-ink-muted">{"ABCD"[j]}</span><Inline text={o} />
                        </button>
                      ))}
                    </div>
                    {chosen !== undefined && <p className="text-sm text-app-ink-muted">{chosen === q.answer ? "Right. " : "Not quite. "}<Inline text={q.why} /></p>}
                  </div>
                );
              })}
            </section>
          )}

          <section className="vc-tile space-y-3 p-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--lc)]">Formula box · also in your flashcards</p>
            {lesson.formulas.map(([f, w], i) => (
              <div key={i} className="border-b border-app-border pb-2 last:border-0 last:pb-0">
                <p className="font-semibold text-app-ink"><Inline text={f} /></p>
                <p className="text-sm text-app-ink-muted">Why: <Inline text={w} /></p>
              </div>
            ))}
          </section>

          <section className="rounded-2xl bg-[color-mix(in_srgb,var(--lc)_8%,transparent)] p-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-app-ink-muted">Why this lesson exists · syllabus mapping</p>
            <p className="mt-1 text-app-ink">{lesson.syllabus}</p>
            {lesson.qbank.length > 0 && <p className="mt-2 text-sm text-app-ink-muted">Unlocks your question-bank questions: <span className="font-semibold text-app-ink">{lesson.qbank.join(", ")}</span></p>}
          </section>

          <button onClick={() => markRead(lesson.id, !p?.read)}
            className={cn("inline-flex w-full items-center justify-center gap-2 rounded-2xl py-3 font-semibold", p?.read ? "border border-app-border text-app-ink-muted" : "bg-[var(--lc)] text-white")}>
            <Check className="h-4 w-4" /> {p?.read ? "Done · tap to undo" : "Mark lesson as done"}
          </button>
        </>
      )}

      <nav className="grid grid-cols-2 gap-3 text-sm">
        {prev ? <Link href={`/lessons/${prev.id}`} className="vc-tile p-4 hover:border-[var(--lc)]"><span className="flex items-center gap-1 text-xs text-app-ink-muted"><ArrowLeft className="h-3.5 w-3.5" /> Previous</span><span className="font-semibold text-app-ink">{prev.title}</span></Link> : <span />}
        {next ? <Link href={`/lessons/${next.id}`} className="vc-tile p-4 text-right hover:border-[var(--lc)]"><span className="flex items-center justify-end gap-1 text-xs text-app-ink-muted">Next <ArrowRight className="h-3.5 w-3.5" /></span><span className="font-semibold text-app-ink">{next.title}</span></Link> : <span />}
      </nav>
      <p className="text-center text-xs text-app-ink-muted">Unit {roman[lesson.unit]} · {UNIT_NAMES[lesson.unit]}</p>
    </div>
  );
}
