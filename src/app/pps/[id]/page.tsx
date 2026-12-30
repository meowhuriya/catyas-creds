"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { LESSONS, QUESTIONS, ROMAN, UNIT_NAME, lessonById, qLabel } from "@/lib/pps/course";
import { lessonState, mastery, setLesson, usePps } from "@/lib/pps/store";
import { Inline, Md } from "@/components/pps/rich";
import { SectionChecks, Warmup } from "@/components/pps/checks";
import { WriteIt } from "@/components/pps/write";
import { LessonTimer } from "@/components/pps/timer";

export default function PpsLessonPage() {
  const params = useParams<{ id: string }>();
  const lesson = lessonById(String(params?.id ?? ""));
  const s = usePps();
  const [active, setActive] = React.useState("top");

  React.useEffect(() => {
    if (!lesson) return;
    const els = Array.from(document.querySelectorAll<HTMLElement>("[data-pp-sec]"));
    const io = new IntersectionObserver((es) => {
      const v = es.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
      if (v) setActive((v.target as HTMLElement).dataset.ppSec!);
    }, { rootMargin: "-20% 0px -65% 0px" });
    els.forEach((e) => io.observe(e));
    return () => io.disconnect();
  }, [lesson]);

  if (!lesson) return <div className="pp-root"><div className="pp-page"><p>Lesson not found. <Link href="/pps">Back to PPS</Link></p></div></div>;
  const ls = lessonState(s, lesson.id);
  const idx = LESSONS.findIndex((l) => l.id === lesson.id);
  const next = LESSONS[idx + 1]; const prev = LESSONS[idx - 1];
  const secOk = (si: number) => {
    const c = lesson.sections[si].checks;
    return c.length ? c.every((_, ci) => ls.checks[`${si}-${ci}`]?.ok) : !!ls.secDone[String(si)];
  };
  const doneParts = lesson.sections.filter((_, si) => secOk(si)).length;
  const nav = [
    { id: "top", t: lesson.qs.length ? "The question" : "What this lesson is for", ok: true },
    ...lesson.sections.map((x, si) => ({ id: `s${si}`, t: x.h, ok: secOk(si) })),
    ...(lesson.qs.length ? [{ id: "exam", t: "The exam answer", ok: false }, { id: "write", t: "Write it yourself", ok: lesson.qs.every((q) => (s.attempts[q] ?? []).length > 0) }] : []),
  ];
  const go = (id: string) => document.getElementById("pp-" + id)?.scrollIntoView({ behavior: "smooth", block: "start" });

  return (
    <div className="pp-root">
      <div className="pp-lesson">
        <aside className="pp-nav">
          <Link href="/pps" className="pp-back">← PPS course</Link>
          <p className="pp-nav-k">Lesson {lesson.n} · Unit {ROMAN[lesson.unit]}</p>
          <LessonTimer lessonId={lesson.id} minutes={lesson.minutes} />
          <div className="pp-nav-prog"><span style={{ width: `${(100 * doneParts) / Math.max(1, lesson.sections.length)}%` }} /></div>
          <p className="pp-muted pp-small">{doneParts} of {lesson.sections.length} parts done</p>
          <nav>
            {nav.map((x) => (
              <button key={x.id} className={"pp-nav-i" + (active === x.id ? " pp-nav-on" : "")} onClick={() => go(x.id)}>
                <span className={"pp-dot" + (x.ok && x.id !== "top" ? " pp-dot-ok" : "")} />{x.t}
              </button>
            ))}
          </nav>
        </aside>

        <main className="pp-main">
          <header className="pp-lhead" id="pp-top" data-pp-sec="top">
            <p className="pp-eyebrow">Unit {ROMAN[lesson.unit]} · {UNIT_NAME(lesson.unit)}</p>
            <h1 className="pp-h1">{lesson.title}</h1>
            <p className="pp-muted">About {lesson.minutes} minutes · {lesson.sections.length} parts{lesson.qs.length ? ` · prepares ${lesson.qs.map(qLabel).join(", ")}` : ""}</p>
            <div className="pp-mobile-timer"><LessonTimer lessonId={lesson.id} minutes={lesson.minutes} /></div>
          </header>

          <Warmup prevId={prev?.id} />

          <section className="pp-card pp-qcard">
            {lesson.qs.length ? (
              <>
                <p className="pp-card-k">From your slip</p>
                {lesson.qs.map((qid) => (
                  <div key={qid} className="pp-slipq">
                    <span className="pp-tag">{qLabel(qid)} · {QUESTIONS[qid].marks}M</span>
                    <p><Inline t={QUESTIONS[qid].q} /></p>
                  </div>
                ))}
              </>
            ) : (
              <>
                <p className="pp-card-k">Why this lesson</p>
                <p>No slip question of its own. It is the toolbox for {(lesson.foundation_for ?? []).map(qLabel).join(", ")} and every program after them.</p>
              </>
            )}
            <p className="pp-card-k pp-mt">To answer it you need</p>
            <ol className="pp-needs">{lesson.needs.map((n, i) => <li key={i}><button className="pp-link-btn" onClick={() => go(`s${Math.min(i, lesson.sections.length - 1)}`)}><Inline t={n} /></button></li>)}</ol>
          </section>

          {lesson.sections.map((sec, si) => (
            <section key={si} className={"pp-card pp-sec" + (secOk(si) ? " pp-sec-ok" : "")} id={`pp-s${si}`} data-pp-sec={`s${si}`}>
              <p className="pp-card-k">Part {si + 1}</p>
              <h2 className="pp-h2">{sec.h}</h2>
              <Md text={sec.body} />
              <SectionChecks lessonId={lesson.id} si={si} checks={sec.checks} />
              {!sec.checks.length && !secOk(si) ? (
                <button className="pp-btn pp-btn-ghost" onClick={() => setLesson(lesson.id, (l) => ({ ...l, secDone: { ...l.secDone, [String(si)]: true } }))}>Got it, next part</button>
              ) : null}
            </section>
          ))}

          {lesson.qs.length ? (
            <>
              <section className="pp-card" id="pp-exam" data-pp-sec="exam">
                <p className="pp-card-k">The exam answer</p>
                <h2 className="pp-h2">What to write</h2>
                <p className="pp-plan"><Inline t={lesson.solve} /></p>
                {lesson.qs.map((qid) => (
                  <div key={qid} className="pp-answer">
                    <p className="pp-answer-q"><span className="pp-tag">{qLabel(qid)}</span> <Inline t={QUESTIONS[qid].q} /></p>
                    <Md text={QUESTIONS[qid].answer} progs={QUESTIONS[qid].progs} />
                  </div>
                ))}
              </section>
              <section className="pp-card" id="pp-write" data-pp-sec="write">
                <p className="pp-card-k">Write it yourself</p>
                <h2 className="pp-h2">Now, from memory</h2>
                <p>A question counts as mastered when you score 9 or more on two different days. Anything you miss goes to your Fix list.</p>
                {lesson.qs.map((qid) => <WriteIt key={qid} qid={qid} />)}
              </section>
            </>
          ) : (
            <section className="pp-card"><p className="pp-card-k">Done</p><p><Inline t={lesson.solve} /></p></section>
          )}

          <footer className="pp-lfoot">
            {prev ? <Link className="pp-btn pp-btn-ghost" href={`/pps/${prev.id}`}>← {prev.title}</Link> : <span />}
            <button className="pp-btn pp-btn-ghost" onClick={() => setLesson(lesson.id, (l) => ({ ...l, doneAt: l.doneAt ? undefined : Date.now() }))}>
              {ls.doneAt ? "✓ Lesson done" : "Mark lesson done"}
            </button>
            {next ? <Link className="pp-btn" href={`/pps/${next.id}`}>Next: {next.title} →</Link> : <Link className="pp-btn" href="/pps">Back to the course</Link>}
          </footer>
          {lesson.qs.some((q) => mastery(s, q) === "weak") ? <p className="pp-muted pp-center">Some answers need work. They are on your <Link href="/pps/fix">Fix list</Link>.</p> : null}
        </main>
      </div>
    </div>
  );
}
