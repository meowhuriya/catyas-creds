"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, PanelLeftClose, PanelLeftOpen, Type, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Inline, Rich } from "@/components/lessons/rich";
import { PracticeCard, Steps, roman, when } from "@/components/lessons/practice";
import { QuickRecall } from "@/components/lessons/recall";
import { ReaderRoot, ReaderSettings, useReader } from "@/components/lessons/reader";
import { LESSONS, Lesson, MASTERY_LABEL, Practice, RUNG_LABEL, UNIT_NAMES, answerQuick, lessonById, lessonScore, markOpened, markRead, mastery, useLessonStore } from "@/lib/lessons/store";

const RUNGS: Practice["rung"][] = ["warm", "build", "saq", "exam"];

export default function LessonPage() {
  const { id } = useParams<{ id: string }>();
  const lesson = lessonById(id);
  React.useEffect(() => { if (lesson && lesson.ready !== false) markOpened(lesson.id); }, [lesson]);
  if (!lesson) return <p className="p-6">Lesson not found. <Link href="/lessons" className="underline">All lessons</Link></p>;
  return (
    <ReaderRoot className="-mx-2 sm:mx-0">
      <LessonBody lesson={lesson} />
    </ReaderRoot>
  );
}

function useActive(ids: string[]) {
  const [on, setOn] = React.useState(ids[0]);
  React.useEffect(() => {
    const els = ids.map((x) => document.getElementById(x)).filter(Boolean) as HTMLElement[];
    const io = new IntersectionObserver((es) => {
      const vis = es.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
      if (vis[0]) setOn(vis[0].target.id);
    }, { rootMargin: "-90px 0px -60% 0px" });
    els.forEach((e) => io.observe(e));
    return () => io.disconnect();
  }, [ids.join("|")]); // eslint-disable-line react-hooks/exhaustive-deps
  return on;
}

function LessonBody({ lesson }: { lesson: Lesson }) {
  const store = useLessonStore();
  const [prefs, setPrefs] = useReader();
  const [aa, setAa] = React.useState(false);
  const same = LESSONS.filter((x) => x.subject === lesson.subject);
  const idx = same.indexOf(lesson);
  const prev = same[idx - 1];
  const next = same[idx + 1];
  const p = store[lesson.id];
  const sc = lessonScore(lesson, p);
  const m = mastery(lesson, p);
  const ready = lesson.ready !== false;
  const label = lesson.kind === "foundation" ? "Foundations" : `Lesson ${lesson.id.replace(/^\D+/, "")}`;

  const outline: [string, string][] = ready
    ? [["top", "Overview"], ...(lesson.recipe ? [["rules", "Rules & recipe"] as [string, string], ["recall", "Quick recall"] as [string, string]] : []), ["words", "Words you'll meet"], ...lesson.sections.map((s, i) => [`s${i}`, s.h] as [string, string]), ["example", "Worked example"], ["mistakes", "Mistakes"], ["practice", "Practice"], ...(lesson.quick.length ? [["check", "Quick check"] as [string, string]] : []), ["formulas", "Formula box"]]
    : [["top", "Overview"]];
  const active = useActive(outline.map(([x]) => x));
  const text = prefs.wide ? "" : "max-w-[68ch]";
  let n = 0;

  const doneBtn = ready && (
    <button onClick={() => markRead(lesson.id, !p?.read)} className={cn("w-full justify-center", p?.read ? "rd-pill py-2.5" : "rd-primary")}>
      <Check className="h-4 w-4" /> {p?.read ? "Done · undo" : "Mark lesson done"}
    </button>
  );

  return (
    <div className={cn("grid gap-10 px-5 py-7 sm:px-8 sm:py-10 lg:gap-14 xl:px-12", prefs.rail && "lg:grid-cols-[240px_minmax(0,1fr)]")}>
      {/* Side rail: scrolls with the page on phones, sits beside the text on laptops */}
      <div className={cn("hidden", prefs.rail && "lg:block")}>
        <div className="sticky top-24 space-y-7 text-[14px]">
          <div className="flex items-center justify-between">
            <Link href="/lessons" className="rd-muted inline-flex items-center gap-1.5 hover:underline"><ArrowLeft className="h-4 w-4" /> All lessons</Link>
            <button onClick={() => setPrefs({ rail: false })} className="rd-pill px-2 py-1.5" title="Hide this panel" aria-label="Hide side panel"><PanelLeftClose className="h-4 w-4" /></button>
          </div>
          {ready && (
            <div className="space-y-2">
              <div className="flex items-baseline justify-between"><span className="rd-label">Practice</span><span className="tabular-nums">{sc.tried}/{sc.total}{sc.tried > 0 && <span className="rd-muted"> · {sc.pct}%</span>}</span></div>
              <div className="rd-track"><div style={{ width: `${(sc.tried / Math.max(1, sc.total)) * 100}%` }} /></div>
            </div>
          )}
          <div className="rd-outline max-h-[42vh] overflow-y-auto pr-1">
            {outline.map(([x, t]) => <a key={x} href={`#${x}`} className={cn(active === x && "is-on")}><Inline text={t} /></a>)}
          </div>
          <ReaderSettings />
          {doneBtn}
        </div>
      </div>

      <article className="min-w-0 space-y-12">
        {/* Phone bar: not sticky, so nothing covers the text */}
        {!prefs.rail && (
          <div className="hidden items-center justify-between lg:flex">
            <Link href="/lessons" className="rd-muted inline-flex items-center gap-1.5 text-[14px] hover:underline"><ArrowLeft className="h-4 w-4" /> All lessons</Link>
            <span className="flex items-center gap-3">
              <span className="rd-muted text-[13px] tabular-nums">Practice {sc.tried}/{sc.total}</span>
              <button onClick={() => setPrefs({ rail: true })} className="rd-pill" title="Show contents, progress and reading settings"><PanelLeftOpen className="h-4 w-4" /> Show panel</button>
            </span>
          </div>
        )}
        <div className="flex items-center justify-between lg:hidden">
          <Link href="/lessons" className="rd-muted inline-flex items-center gap-1.5 text-[14px]"><ArrowLeft className="h-4 w-4" /> Lessons</Link>
          <button onClick={() => setAa((a) => !a)} className={cn("rd-pill", aa && "is-on")} aria-expanded={aa}><Type className="h-4 w-4" /> Reading</button>
        </div>
        {aa && <div className="rd-card p-4 lg:hidden"><ReaderSettings showWidth={false} /></div>}

        <div id="top" className="scroll-mt-28 space-y-4">
          <p className="rd-accent text-[14px] font-semibold">Unit {roman[lesson.unit]} · {label} · {UNIT_NAMES[lesson.subject]?.[lesson.unit]}</p>
          <p role="heading" aria-level={1} className={cn("rd-title text-[clamp(2rem,4.2vw,3.1rem)]", text)}>{lesson.title}</p>
          <p className={cn("rd-muted text-[1.12em] leading-snug", text)}>{lesson.promise}</p>
          <p className="rd-muted flex flex-wrap gap-x-4 gap-y-1 text-[14px]">
            <span>{lesson.minutes} min</span>
            {when(lesson) && <span>Planned {when(lesson)}</span>}
            {ready && <span className="rd-ink font-semibold">{p?.read ? "Done" : MASTERY_LABEL[m]}</span>}
            {ready && <span className="lg:hidden">Practice {sc.tried}/{sc.total}{sc.tried ? ` · ${sc.pct}%` : ""}</span>}
          </p>
        </div>

        {!ready ? (
          <div className="rd-soft p-6">This lesson is being written. It will be here before its planned time{when(lesson) ? ` (${when(lesson)})` : ""}. It covers {lesson.qbank.join(", ") || "the basics of this unit"}.</div>
        ) : (
          <>
            <section className={cn("rd-soft p-5 sm:p-6", text)}>
              <p className="rd-label mb-2">By the end you can</p>
              <ul className="space-y-1.5">{lesson.outcomes.map((o, i) => <li key={i} className="flex gap-2.5"><Check className="rd-accent mt-[0.35em] h-4 w-4 flex-none" /><span><Inline text={o} /></span></li>)}</ul>
            </section>

            {lesson.recipe && (
              <section id="rules" className={cn("rd-card scroll-mt-28 space-y-5 p-5 sm:p-7", text)}>
                <div>
                  <p className="rd-label">Rules &amp; recipe · read this first</p>
                  <div className="rd-soft mt-3 p-4"><p className="rd-accent mb-1 text-[0.85em] font-semibold">Like you're 5</p><Inline text={lesson.recipe.like5} /></div>
                </div>
                <div>
                  <p role="heading" aria-level={2} className="rd-h mb-3">The rules</p>
                  <ol className="space-y-3">
                    {lesson.recipe.rules.map(([r, w], i) => (
                      <li key={i} className="flex gap-3">
                        <span className="rd-stepn">{i + 1}</span>
                        <div className="min-w-0 flex-1"><Inline text={r} />{w && <p className="rd-muted mt-1 text-[0.9em]"><span className="rd-accent font-semibold">Why: </span><Inline text={w} /></p>}</div>
                      </li>
                    ))}
                  </ol>
                </div>
                <div>
                  <p role="heading" aria-level={2} className="rd-h mb-3">The order to solve</p>
                  <Steps steps={lesson.recipe.steps} />
                </div>
                <p className="rd-answer"><span className="font-semibold">In the exam: </span><Inline text={lesson.recipe.write} /></p>
              </section>
            )}

            {lesson.recipe && <QuickRecall lesson={lesson} className={text} />}

            <section id="words" className="scroll-mt-28 space-y-4">
              <p role="heading" aria-level={2} className="rd-h">Words you'll meet</p>
              <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2 2xl:grid-cols-3">
                {lesson.terms.map(([t, d]) => (
                  <div key={t} className="rd-rule-top pt-3">
                    <dt className="font-semibold"><Inline text={t} /></dt>
                    <dd className="rd-muted mt-0.5 text-[0.93em]"><Inline text={d} /></dd>
                  </div>
                ))}
              </dl>
            </section>

            {lesson.sections.map((s, i) => (
              <section key={i} id={`s${i}`} className={cn("scroll-mt-28 space-y-3", text)}>
                <p className="rd-accent text-[14px] font-semibold tabular-nums">{String(i + 1).padStart(2, "0")}</p>
                <p role="heading" aria-level={2} className="rd-h">{s.h}</p>
                <Rich text={s.body} className="rd-prose" />
              </section>
            ))}

            <section id="example" className={cn("rd-card scroll-mt-28 space-y-4 p-5 sm:p-7", text)}>
              <p className="rd-label">Worked example</p>
              <div className="font-semibold"><Rich text={lesson.example.q} /></div>
              <Steps steps={lesson.example.steps} />
              <p className="rd-answer"><Inline text={lesson.example.answer} /></p>
            </section>

            <section id="mistakes" className={cn("scroll-mt-28 space-y-3", text)}>
              <p role="heading" aria-level={2} className="rd-h">Mistakes that cost marks</p>
              <ul className="space-y-2">{lesson.mistakes.map((x, i) => <li key={i} className="flex gap-2.5"><X className="rd-bad mt-[0.3em] h-4 w-4 flex-none" /><span><Inline text={x} /></span></li>)}</ul>
            </section>

            <section id="practice" className="scroll-mt-28 space-y-6">
              <div className={text}>
                <p role="heading" aria-level={2} className="rd-h">Practice ladder</p>
                <p className="rd-muted mt-1 text-[0.93em]">Warm-ups, then build-ups, then your own question-bank questions. Every answer is graded, and question-bank grades count in your Finals Q-bank.</p>
              </div>
              {RUNGS.map((r, ri) => {
                const items = lesson.practice.filter((x) => x.rung === r);
                if (!items.length) return null;
                const wide = r === "warm" || r === "build";
                return (
                  <div key={r} className="space-y-3">
                    <p className="flex items-baseline gap-2 text-[15px] font-semibold"><span className="rd-accent tabular-nums">{ri + 1}</span>{RUNG_LABEL[r]}{items.length > 1 ? "s" : ""}<span className="rd-muted font-normal">{items.filter((x) => p?.practice[x.id]).length}/{items.length} done</span></p>
                    <div className={cn("grid items-start gap-4", wide && "xl:grid-cols-2")}>
                      {items.map((x) => <PracticeCard key={x.id} lesson={lesson} p={x} n={++n} />)}
                    </div>
                  </div>
                );
              })}
            </section>

            {lesson.quick.length > 0 && (
              <section id="check" className="scroll-mt-28 space-y-4">
                <p role="heading" aria-level={2} className="rd-h">Quick check</p>
                <div className="grid items-start gap-4 xl:grid-cols-2">
                  {lesson.quick.map((q, i) => {
                    const chosen = p?.quick[i];
                    return (
                      <div key={i} className="rd-card space-y-3 p-4 sm:p-5">
                        <p className="font-semibold"><Inline text={q.q} /></p>
                        <div className="grid gap-2">
                          {q.options.map((o, j) => (
                            <button key={j} onClick={() => chosen === undefined && answerQuick(lesson.id, i, j)}
                              className={cn("rd-opt", chosen !== undefined && j === q.answer && "is-right", chosen === j && j !== q.answer && "is-wrong")}>
                              <span className="rd-muted mr-2 font-semibold">{"ABCD"[j]}</span><Inline text={o} />
                            </button>
                          ))}
                        </div>
                        {chosen !== undefined && <p className="rd-muted text-[0.92em]">{chosen === q.answer ? "Right. " : "Not quite. "}<Inline text={q.why} /></p>}
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            <section id="formulas" className="rd-soft scroll-mt-28 space-y-1 p-5 sm:p-7">
              <p className="rd-label mb-2">Formula box · also in your flashcards</p>
              <div className="grid gap-x-8 sm:grid-cols-2">
                {lesson.formulas.map(([f, w], i) => (
                  <div key={i} className="rd-rule-top py-3">
                    <p className="font-semibold"><Inline text={f} /></p>
                    <p className="rd-muted text-[0.9em]">Why: <Inline text={w} /></p>
                  </div>
                ))}
              </div>
            </section>

            <p className={cn("rd-muted text-[0.9em]", text)}>{lesson.syllabus}{lesson.qbank.length > 0 && <> Unlocks <span className="rd-ink font-semibold">{lesson.qbank.join(", ")}</span>.</>}</p>
            <div className="lg:hidden">{doneBtn}</div>
          </>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          {prev ? <Link href={`/lessons/${prev.id}`} className="rd-card rd-hover p-4"><span className="rd-muted flex items-center gap-1 text-[13px]"><ArrowLeft className="h-3.5 w-3.5" /> Previous</span><span className="font-semibold">{prev.title}</span></Link> : <span className="hidden sm:block" />}
          {next && <Link href={`/lessons/${next.id}`} className="rd-card rd-hover p-4 sm:text-right"><span className="rd-muted flex items-center gap-1 text-[13px] sm:justify-end">Next <ArrowRight className="h-3.5 w-3.5" /></span><span className="font-semibold">{next.title}</span></Link>}
        </div>
      </article>
    </div>
  );
}
