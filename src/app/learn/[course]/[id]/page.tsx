"use client";

import * as React from "react";
import Link from "next/link";
import { HqTabs } from "@/components/hq/ui";
import { useParams } from "next/navigation";
import { ROMAN, courseByKey } from "@/lib/learn/courses";
import { cs, lessonState, mastery, setLesson, useLearn } from "@/lib/learn/store";
import { syncUnit } from "@/lib/learn/hq-sync";
import { CourseProvider } from "@/components/learn/ctx";
import { Inline, Md } from "@/components/learn/rich";
import { SectionChecks, Warmup } from "@/components/learn/checks";
import { WriteIt } from "@/components/learn/write";
import { LessonTimer } from "@/components/learn/timer";
import type { Course, LLesson } from "@/lib/learn/types";

export default function LearnLessonPage() {
  const p = useParams<{ course: string; id: string }>();
  const course = courseByKey(String(p?.course ?? "")); const lesson = course?.lessons.find((l) => l.id === String(p?.id ?? ""));
  const [m, setM] = React.useState(false); React.useEffect(() => setM(true), []);
  if (!course || !lesson) return <div className="pp-root s2 s2-compact"><HqTabs compact /><div className="pp-page"><p>Lesson not found. <Link href="/learn">Back to lessons</Link></p></div></div>;
  if (!m) return <div className="pp-root s2 s2-compact" />;
  return <CourseProvider course={course}><Lesson course={course} lesson={lesson} /></CourseProvider>;
}

function Lesson({ course, lesson }: { course: Course; lesson: LLesson }) {
  const st = cs(useLearn(), course.key); const ls = lessonState(st, lesson.id);
  const [active, setActive] = React.useState("top");
  React.useEffect(() => {
    const els = Array.from(document.querySelectorAll<HTMLElement>("[data-pp-sec]"));
    const io = new IntersectionObserver((es) => {
      const v = es.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
      if (v) setActive((v.target as HTMLElement).dataset.ppSec!);
    }, { rootMargin: "-20% 0px -65% 0px" });
    els.forEach((e) => io.observe(e)); return () => io.disconnect();
  }, [lesson.id]);
  const secOk = (si: number) => { const c = lesson.sections[si].checks; return c.length ? c.every((_, ci) => ls.checks[`${si}-${ci}`]?.ok) : !!ls.secDone[String(si)]; };
  const doneParts = lesson.sections.filter((_, si) => secOk(si)).length;
  const allParts = doneParts === lesson.sections.length;
  // When every part is right, move the unit up the Academics ladder.
  const synced = React.useRef(false);
  React.useEffect(() => { if (allParts && !synced.current) { synced.current = true; syncUnit(course, lesson.unit); } }, [allParts, course, lesson.unit]);
  const idx = course.lessons.findIndex((l) => l.id === lesson.id); const next = course.lessons[idx + 1]; const prev = course.lessons[idx - 1];
  const practice = lesson.practice ?? []; const pDone = practice.filter((_, i) => ls.practice?.[String(i)]).length;
  const nav = [
    { id: "top", t: "What this lesson is for", ok: true },
    ...lesson.sections.map((x, si) => ({ id: `s${si}`, t: x.h, ok: secOk(si) })),
    ...(practice.length ? [{ id: "practice", t: "Practice, easy to exam", ok: pDone === practice.length }] : []),
    ...(lesson.qs.length ? [{ id: "write", t: "Write it yourself", ok: lesson.qs.every((q) => (st.attempts[q] ?? []).length > 0) }] : []),
  ];
  const [navHidden, setNavHidden] = React.useState(false);
  React.useEffect(() => { try { setNavHidden(localStorage.getItem("vc_learn_nav_hidden") === "1"); } catch { /* private mode */ } }, []);
  const flipNav = () => setNavHidden((h) => { const n = !h; try { localStorage.setItem("vc_learn_nav_hidden", n ? "1" : "0"); } catch { /* private mode */ } return n; });
  const go = (id: string) => document.getElementById("pp-" + id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  const dateLabel = new Date(lesson.date + "T00:00").toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });

  return (
    <div className="pp-root s2 s2-compact"><HqTabs compact />
      <div className={"pp-lesson" + (navHidden ? " nav-hidden" : "")}>
        <button type="button" className="pp-nav-flip" onClick={flipNav} aria-label={navHidden ? "Show contents" : "Hide contents"} title={navHidden ? "Show contents" : "Hide contents"}><span aria-hidden>{navHidden ? "☰" : "‹"}</span>{navHidden ? " Contents" : ""}</button>
        <aside className="pp-nav">
          <Link href={`/learn/${course.key}`} className="pp-back">← {course.short}</Link>
          <p className="pp-nav-k">Lesson {lesson.n} · Unit {ROMAN[lesson.unit] ?? lesson.unit}</p>
          <LessonTimer lessonId={lesson.id} minutes={lesson.minutes} />
          <div className="pp-nav-prog"><span style={{ width: `${(100 * doneParts) / Math.max(1, lesson.sections.length)}%` }} /></div>
          <p className="pp-muted pp-small">{doneParts} of {lesson.sections.length} parts done</p>
          <nav>{nav.map((x) => <button key={x.id} className={"pp-nav-i" + (active === x.id ? " pp-nav-on" : "")} onClick={() => go(x.id)}><span className={"pp-dot" + (x.ok && x.id !== "top" ? " pp-dot-ok" : "")} />{x.t}</button>)}</nav>
        </aside>

        <main className="pp-main">
          <header className="pp-lhead" id="pp-top" data-pp-sec="top">
            <p className="pp-eyebrow">{course.short} · Unit {ROMAN[lesson.unit] ?? lesson.unit} · {course.units[lesson.unit]}</p>
            <h1 className="pp-h1">{lesson.title}</h1>
            <p className="pp-muted">Planned {dateLabel} · about {lesson.minutes} minutes · {lesson.sections.length} parts</p>
            <div className="pp-mobile-timer"><LessonTimer lessonId={lesson.id} minutes={lesson.minutes} /></div>
          </header>

          <Warmup lessonN={lesson.n} />

          <section className="pp-card pp-qcard">
            <p className="pp-card-k">By the end you can</p>
            <ol className="pp-needs">{lesson.needs.map((n, i) => <li key={i}><button className="pp-link-btn" onClick={() => go(`s${Math.min(i, lesson.sections.length - 1)}`)}><Inline t={n} /></button></li>)}</ol>
            <p className="pp-muted pp-small pp-mt">Built from the R25 syllabus. When your question bank arrives, its questions are added here.</p>
          </section>

          {lesson.sections.map((sec, si) => (
            <section key={si} className={"pp-card pp-sec" + (secOk(si) ? " pp-sec-ok" : "")} id={`pp-s${si}`} data-pp-sec={`s${si}`}>
              <p className="pp-card-k">Part {si + 1}</p><h2 className="pp-h2">{sec.h}</h2>
              <Md text={sec.body} />
              <SectionChecks lessonId={lesson.id} si={si} checks={sec.checks} />
              {!sec.checks.length && !secOk(si) ? <button className="pp-btn pp-btn-ghost" onClick={() => setLesson(course.key, lesson.id, (l) => ({ ...l, secDone: { ...l.secDone, [String(si)]: true } }))}>Got it, next part</button> : null}
            </section>
          ))}

          {practice.length ? (
            <section className="pp-card" id="pp-practice" data-pp-sec="practice">
              <p className="pp-card-k">Practice · {pDone} of {practice.length}</p><h2 className="pp-h2">Easy to exam level</h2>
              <p>Solve each one on paper first. Open the solution only to check.</p>
              {practice.map((pr, i) => <Practice key={i} i={i} q={pr.q} a={pr.a} done={!!ls.practice?.[String(i)]} onDone={(v) => { setLesson(course.key, lesson.id, (l) => ({ ...l, practice: { ...l.practice, [String(i)]: v } })); if (v) syncUnit(course, lesson.unit, { practiced: 1 }); }} />)}
            </section>
          ) : null}

          {lesson.qs.length ? (
            <section className="pp-card" id="pp-write" data-pp-sec="write">
              <p className="pp-card-k">Write it yourself</p><h2 className="pp-h2">Now, from memory</h2>
              <p className="pp-plan"><Inline t={lesson.solve} /></p>
              {lesson.qs.map((qid) => <WriteIt key={qid} qid={qid} />)}
            </section>
          ) : null}

          {lesson.test && course.tests?.[lesson.test] ? (
            <section className="pp-card ln-test-link"><div><p className="pp-card-k">{course.units[lesson.test] ? "Unit test" : "Revision test"}</p><p>{course.tests[lesson.test].title}: {course.tests[lesson.test].items.length} questions, {course.tests[lesson.test].minutes} minutes, no notes.</p>
              {(st.tests?.[lesson.test] ?? []).length ? <p className="pp-muted pp-small">Your scores: {(st.tests?.[lesson.test] ?? []).map((r) => `${r.pct}%`).join(", ")}</p> : null}</div>
              <Link className="pp-btn" href={`/learn/${course.key}/test/${lesson.test}`}>Take the test →</Link></section>
          ) : null}

          <footer className="pp-lfoot">
            {prev ? <Link className="pp-btn pp-btn-ghost" href={`/learn/${course.key}/${prev.id}`}>← {prev.title}</Link> : <span />}
            <button className="pp-btn pp-btn-ghost" onClick={() => setLesson(course.key, lesson.id, (l) => ({ ...l, doneAt: l.doneAt ? undefined : Date.now() }))}>{ls.doneAt ? "✓ Lesson done" : "Mark lesson done"}</button>
            {next ? <Link className="pp-btn" href={`/learn/${course.key}/${next.id}`}>Next: {next.title} →</Link> : <Link className="pp-btn" href={`/learn/${course.key}`}>Back to {course.short}</Link>}
          </footer>
          {lesson.qs.some((q) => mastery(st, q) === "weak") ? <p className="pp-muted pp-center">Some answers need work. They are on the Fix list on the <Link href={`/learn/${course.key}`}>{course.short} page</Link>.</p> : null}
        </main>
      </div>
    </div>
  );
}

function Practice({ i, q, a, done, onDone }: { i: number; q: string; a: string; done: boolean; onDone: (v: boolean) => void }) {
  const [open, setOpen] = React.useState(false);
  return (
    <div className={"pp-check" + (done ? " pp-check-done" : "")}>
      <p className="pp-q"><strong>{i + 1}.</strong> <Inline t={q} /></p>
      <div className="pp-row">
        <button className="pp-btn pp-btn-ghost pp-btn-sm" onClick={() => setOpen(!open)}>{open ? "Hide solution" : "Check my solution"}</button>
        <label className="pp-row pp-row-tight"><input type="checkbox" checked={done} onChange={(e) => onDone(e.target.checked)} /> I solved it on my own</label>
      </div>
      {open ? <div className="ln-sol"><Md text={a} /></div> : null}
    </div>
  );
}
