"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, ClipboardCheck, Layers } from "lucide-react";
import { cn } from "@/lib/utils";
import { PracticeCard, UNIT_COLOR, roman, when } from "@/components/lessons/practice";
import { ReaderRoot, ReaderSettings } from "@/components/lessons/reader";
import { EDC_LESSONS, EdcCourseMap } from "@/components/lessons/edc-course";
import { LESSONS, LESSON_SUBJECTS, Lesson, MASTERY_LABEL, Practice, UNIT_NAMES, lessonScore, mastery, missedItems, nextLesson, unitTest, useLessonStore } from "@/lib/lessons/store";

const SHORT: Record<string, string> = { MA101BS: "M&C", CH102BS: "Chemistry", EC104ES: "EDC", CS105ES: "PPS" };
const shortDate = (d: string) => new Date(d + "T00:00:00").toLocaleDateString(undefined, { day: "numeric", month: "short" });

function UnitTest({ subject, unit, onClose }: { subject: string; unit: number; onClose: () => void }) {
  const [items] = React.useState(() => unitTest(subject, unit, 6));
  const nBank = items.filter(({ p }) => p.rung === "saq" || p.rung === "exam").length;
  const store = useLessonStore();
  const [startAt] = React.useState(() => new Date().toISOString());
  const graded = items.filter(({ lesson, p }) => (store[lesson.id]?.practice[p.id]?.at ?? "") >= startAt);
  const score = graded.length ? Math.round((graded.reduce((a, { lesson, p }) => a + store[lesson.id].practice[p.id].score, 0) / (items.length * 10)) * 100) : 0;
  return (
    <div className="mx-auto max-w-4xl space-y-6 px-5 py-7 sm:px-8 sm:py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <button onClick={onClose} className="rd-muted text-[14px] hover:underline">← Back to lessons</button>
          <p role="heading" aria-level={1} className="rd-title mt-2 text-[clamp(1.8rem,3.5vw,2.6rem)]">Unit {roman[unit]} quiz</p>
          <p className="rd-muted">{UNIT_NAMES[subject]?.[unit]} · your {nBank} important questions (write on paper, reveal, mark yourself) + {items.length - nBank} quick checks</p>
        </div>
        <p className="text-right"><span className="rd-title text-[2.4rem] tabular-nums">{score}</span><span className="rd-muted">/100</span><br /><span className="rd-muted text-[14px]">{graded.length}/{items.length} answered</span></p>
      </div>
      {items.length === 0 && <p className="rd-muted">No lessons of this unit are ready yet.</p>}
      {items.map(({ lesson, p }, i) => <PracticeCard key={p.id} lesson={lesson} p={p as Practice} n={i + 1} compact />)}
      {items.length > 0 && (
        <div className="rd-soft p-6 text-center">
          <p className="rd-title text-[2.2rem] tabular-nums">{score}/100</p>
          <p className="rd-muted mt-1">{graded.length < items.length ? `${items.length - graded.length} still to answer.` : score >= 85 ? "Exam-ready on this unit." : score >= 65 ? "Good. Redo the ones you missed, then test again." : "Go back to the lessons marked Needs work, then try again."}</p>
          <button onClick={onClose} className="rd-primary mt-4">Finish</button>
        </div>
      )}
    </div>
  );
}

export default function LessonsPage() {
  return (
    <ReaderRoot className="-mx-2 sm:mx-0 lx-root">
      <Index />
    </ReaderRoot>
  );
}

function Index() {
  const store = useLessonStore();
  const [test, setTest] = React.useState<number | null>(null);
  const [subject, setSubject] = React.useState<string>(() => nextLesson({})?.subject ?? "MA101BS");
  React.useEffect(() => {
    try { const s = localStorage.getItem("vc_lessons_tab"); if (s && LESSON_SUBJECTS.some((x) => x.code === s)) setSubject(s); } catch {}
  }, []);
  const pick = (c: string) => { setSubject(c); try { localStorage.setItem("vc_lessons_tab", c); } catch {} };
  // /lessons?test=MA101BS-2 opens that unit's quiz straight away (used by the plan's quiz to-dos)
  React.useEffect(() => {
    const m = /^([A-Z0-9]+)-(\d)$/.exec(new URLSearchParams(window.location.search).get("test") ?? "");
    if (m && LESSON_SUBJECTS.some((x) => x.code === m[1])) { setSubject(m[1]); setTest(Number(m[2])); }
  }, []);
  const SUBJ = LESSON_SUBJECTS.find((x) => x.code === subject) ?? LESSON_SUBJECTS[0];
  const SL = LESSONS.filter((l) => l.subject === SUBJ.code);
  const ready = SL.filter((l) => l.ready !== false);
  const read = ready.filter((l) => store[l.id]?.read).length;
  const scored = ready.map((l) => lessonScore(l, store[l.id])).filter((s) => s.tried);
  const avg = scored.length ? Math.round(scored.reduce((a, s) => a + s.pct, 0) / scored.length) : 0;
  const next = SL.filter((l) => l.ready !== false && !store[l.id]?.read).sort((a, b) => (a.date ?? "9").localeCompare(b.date ?? "9") || (a.start ?? "99").localeCompare(b.start ?? "99"))[0];
  const missed = missedItems(store).filter((m) => m.lesson.subject === SUBJ.code).length;
  const units = Array.from(new Set(SL.map((l) => l.unit))).sort();

  if (test !== null) return <UnitTest subject={SUBJ.code} unit={test} onClose={() => setTest(null)} />;

  const daysToExam = Math.max(0, Math.ceil((new Date(SUBJ.exam + "T10:00:00").getTime() - Date.now()) / 86400000));
  const stats: [string, string][] = [[`${read}/${SL.length}`, "lessons done"], [scored.length ? `${avg}%` : "–", "practice score"], [String(missed), "to revise"], [String(daysToExam), daysToExam === 1 ? "day to exam" : "days to exam"]];

  return (
    <div className="space-y-8 px-5 py-7 sm:px-8 sm:py-10 xl:px-12">
      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-6">
        <div className="min-w-0 max-w-xl">
          <p className="rd-accent text-[14px] font-semibold">{SUBJ.name} · exam {shortDate(SUBJ.exam)}</p>
          <p role="heading" aria-level={1} className="rd-title mt-1 text-[clamp(2.2rem,4.5vw,3.3rem)]">Lessons</p>
          <p className="rd-muted mt-2">Basics first, the why behind every formula, then a graded ladder up to your own question-bank questions.</p>
        </div>
        {SUBJ.code !== "EC104ES" && <dl className="grid grid-cols-2 gap-x-8 gap-y-3 sm:grid-cols-4">
          {stats.map(([v, l]) => (
            <div key={l}>
              <dd className="rd-title text-[1.9rem] tabular-nums leading-none">{v}</dd>
              <dt className="rd-muted mt-1 text-[13px]">{l}</dt>
            </div>
          ))}
        </dl>}
      </div>

      <div className="rd-seg rd-seg-lg">
        {LESSON_SUBJECTS.map((x) => (
          <button key={x.code} onClick={() => pick(x.code)} className={cn(x.code === SUBJ.code && "is-on")}>
            {SHORT[x.code] ?? x.name}<span className="rd-muted ml-1.5 hidden font-normal sm:inline">{shortDate(x.exam)}</span>
          </button>
        ))}
      </div>

      {SUBJ.code === "EC104ES" && EDC_LESSONS.length > 0 ? <EdcCourseMap /> : (
      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_250px]">
        <div className="min-w-0 space-y-8">
          {next && (
            <Link href={`/lessons/${next.id}`} className="rd-card rd-hover flex flex-wrap items-center gap-x-6 gap-y-3 p-5 sm:p-6">
              <div className="min-w-0 flex-1">
                <p className="rd-accent text-[14px] font-semibold">Next up{when(next) ? ` · ${when(next)}` : ""}</p>
                <p className="rd-title mt-1 text-[1.5em]">{next.title}</p>
                <p className="rd-muted mt-1 text-[14px]">{next.kind === "foundation" ? "Foundations" : `Lesson ${next.id.replace(/^\D+/, "")}`} · {next.minutes} min{next.qbank.length ? ` · then ${next.qbank.join(", ")}` : ""}</p>
              </div>
              <span className="rd-primary">Start <ArrowRight className="h-4 w-4" /></span>
            </Link>
          )}

          <div className="grid items-start gap-6 2xl:grid-cols-2">
            {units.map((u) => {
              const ls = SL.filter((l) => l.unit === u);
              const done = ls.filter((l) => store[l.id]?.read).length;
              const us = ls.map((l) => lessonScore(l, store[l.id])).filter((x) => x.tried);
              const uavg = us.length ? Math.round(us.reduce((a, x) => a + x.pct, 0) / us.length) : null;
              const c = UNIT_COLOR[u];
              return (
                <section key={u} className="rd-card overflow-hidden">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-3 p-5">
                    <span className="rd-title w-8 text-[1.3em]" style={{ color: c }}>{roman[u]}</span>
                    <div className="min-w-0 flex-1">
                      <p role="heading" aria-level={2} className="font-semibold leading-snug">{UNIT_NAMES[SUBJ.code]?.[u]}</p>
                      <div className="mt-2 flex items-center gap-3">
                        <div className="rd-track max-w-[10rem] flex-1"><div style={{ width: `${(done / ls.length) * 100}%`, background: c }} /></div>
                        <span className="rd-muted text-[13px] tabular-nums">{done}/{ls.length}{uavg !== null ? ` · ${uavg}%` : ""}</span>
                      </div>
                    </div>
                    <button onClick={() => setTest(u)} className="rd-pill"><ClipboardCheck className="h-4 w-4" /> Unit quiz</button>
                  </div>
                  <ol>
                    {ls.map((l: Lesson) => {
                      const m = mastery(l, store[l.id]);
                      const sc = lessonScore(l, store[l.id]);
                      const off = l.ready === false;
                      const isDone = !!store[l.id]?.read;
                      return (
                        <li key={l.id} className="rd-rule-top">
                          <Link href={`/lessons/${l.id}`} className={cn("rd-row flex items-center gap-3 px-5 py-3", off && "opacity-60")}>
                            <span className={cn("rd-num", isDone && "is-done")} style={isDone ? { background: c, borderColor: c } : { borderColor: c, color: c }}>
                              {isDone ? "✓" : l.kind === "foundation" ? "F" : l.id.replace(/^\D+/, "")}
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="truncate font-medium">{l.title}</p>
                              <p className="rd-muted truncate text-[13px]">{when(l) ? `${when(l)} · ~${l.minutes} min` : `~${l.minutes} min`}{l.qbank.length ? ` · ${l.qbank.join(", ")}` : " · basics"}</p>
                            </div>
                            <span className={cn("rd-chip hidden sm:inline", `m-${off ? "new" : isDone ? "mastered" : m}`)}>{off ? "Being written" : isDone ? "Done" : MASTERY_LABEL[m]}</span>
                            {sc.tried > 0 && <span className="w-10 flex-none text-right text-[14px] font-semibold tabular-nums">{sc.pct}%</span>}
                          </Link>
                        </li>
                      );
                    })}
                  </ol>
                </section>
              );
            })}
          </div>
        </div>

        <div className="hidden lg:block">
          <div className="sticky top-24 space-y-7">
            <ReaderSettings showWidth={false} />
            <Link href="/cards" className="rd-pill w-full justify-center py-2.5"><Layers className="h-4 w-4" /> Flashcards from lessons</Link>
            <p className="rd-muted text-[13px] leading-relaxed">Exam mode: go straight to your question-bank questions. Read the worked answer, close it, write it yourself, mark it. Peek at the lesson only when stuck. A 7/10 or better ticks the question in your plan.</p>
          </div>
        </div>
      </div>
      )}
    </div>
  );
}
