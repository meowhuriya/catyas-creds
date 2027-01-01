"use client";

import * as React from "react";
import Link from "next/link";
import { HqTabs } from "@/components/hq/ui";
import { useParams } from "next/navigation";
import { ROMAN, courseByKey } from "@/lib/learn/courses";
import { cs, recordTest, today, useLearn } from "@/lib/learn/store";
import { syncTest } from "@/lib/learn/hq-sync";
import { CourseProvider } from "@/components/learn/ctx";
import { Inline } from "@/components/learn/rich";
import type { Check, Course } from "@/lib/learn/types";

export default function UnitTestPage() {
  const p = useParams<{ course: string; unit: string }>();
  const course = courseByKey(String(p?.course ?? "")); const unit = String(p?.unit ?? "");
  const [m, setM] = React.useState(false); React.useEffect(() => setM(true), []);
  const t = course?.tests?.[unit];
  if (!course || !t) return <div className="pp-root s2"><HqTabs /><div className="pp-page"><p>Test not found. <Link href="/learn">Back to lessons</Link></p></div></div>;
  if (!m) return <div className="pp-root s2" />;
  return <CourseProvider course={course}><Test course={course} unit={unit} /></CourseProvider>;
}

const parseNum = (x: string) => { const s = x.trim().replace(/,/g, ""); const f = /^(-?\d+(?:\.\d+)?)\s*\/\s*(-?\d+(?:\.\d+)?)$/.exec(s); return f ? Number(f[1]) / Number(f[2]) : s ? Number(s) : NaN; };
function isRight(c: Check, a: string | number | undefined) {
  if (a === undefined || a === "") return false;
  if (c.kind === "mcq") return a === c.correct;
  if (c.kind === "num") { const n = parseNum(String(a)); const tol = c.tol ?? Math.max(1e-9, Math.abs(c.answer) * 0.01); return Number.isFinite(n) && Math.abs(n - c.answer) <= tol; }
  return false;
}

function Test({ course, unit }: { course: Course; unit: string }) {
  const t = course.tests![unit]; const st = cs(useLearn(), course.key); const runs = st.tests?.[unit] ?? [];
  const [stage, setStage] = React.useState<"intro" | "run" | "done">("intro");
  const [ans, setAns] = React.useState<Record<number, string | number>>({});
  const [t0, setT0] = React.useState(0); const [now, setNow] = React.useState(Date.now());
  const [score, setScore] = React.useState({ right: 0, pct: 0 });
  React.useEffect(() => { if (stage !== "run") return; const i = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(i); }, [stage]);
  const left = t.minutes * 60 - Math.floor((now - t0) / 1000);
  const f = (x: number) => `${x < 0 ? "-" : ""}${Math.floor(Math.abs(x) / 60)}:${String(Math.abs(x) % 60).padStart(2, "0")}`;
  function submit() {
    const right = t.items.filter((c, i) => isRight(c, ans[i])).length; const pct = Math.round((100 * right) / t.items.length);
    recordTest(course.key, unit, { date: today(), at: Date.now(), score: right, pct, total: t.items.length, wrong: t.items.map((c, i) => (isRight(c, ans[i]) ? -1 : i)).filter((i) => i >= 0) });
    if (course.units[unit]) syncTest(course, unit, pct); setScore({ right, pct }); setStage("done"); window.scrollTo({ top: 0 });
  }
  return (
    <div className="pp-root s2"><HqTabs /><div className="pp-page">
      <Link href={`/learn/${course.key}`} className="pp-back">← {course.short}</Link>
      <header className="pp-lhead"><p className="pp-eyebrow">{course.short} · {course.units[unit] ? `Unit ${ROMAN[unit] ?? unit} test` : "Revision test"}</p><h1 className="pp-h1">{t.title}</h1>
        <p className="pp-muted">{t.items.length} questions · {t.minutes} minutes · no notes. Nothing is marked until you submit.</p></header>
      {stage === "intro" ? (
        <section className="pp-card">
          {course.units[unit] ? <p>This is your planner’s unit test. Your score goes onto the Academics ladder: <strong>70% or more</strong> on the first test moves the unit to <strong>Recalled</strong>. A later retest counts too.</p> : <p>A mixed revision test. After it, redo every wrong one fully from its lesson and add it to your mistakes list.</p>}
          {runs.length ? <p className="pp-muted">Earlier scores: {runs.map((r) => `${r.pct}%`).join(", ")}</p> : null}
          <button className="pp-btn" onClick={() => { setAns({}); setT0(Date.now()); setNow(Date.now()); setStage("run"); }}>Start the test</button>
        </section>
      ) : null}
      {stage === "run" ? (
        <>
          <div className="pp-card ln-testbar"><span className={"pp-timer" + (left < 0 ? " pp-timer-over" : "")}>{left >= 0 ? `${f(left)} left` : `${f(left)} over time`}</span>
            <span className="pp-muted">{Object.keys(ans).filter((k) => ans[Number(k)] !== "").length} of {t.items.length} answered</span>
            <button className="pp-btn" onClick={submit}>Submit</button></div>
          {t.items.map((c, i) => (
            <section key={i} className="pp-card">
              <p className="pp-q"><strong>{i + 1}.</strong> <Inline t={c.prompt} /></p>
              {c.kind === "mcq" ? (
                <div className="pp-opts">{c.options.map((o, j) => (
                  <button key={j} className={"pp-opt" + (ans[i] === j ? " ln-opt-on" : "")} onClick={() => setAns((a) => ({ ...a, [i]: j }))}><span className="pp-opt-l">{String.fromCharCode(65 + j)}</span><span><Inline t={o} /></span></button>
                ))}</div>
              ) : c.kind === "num" ? (
                <div className="pp-row"><input className="pp-ta ln-num" inputMode="decimal" value={String(ans[i] ?? "")} onChange={(e) => setAns((a) => ({ ...a, [i]: e.target.value }))} placeholder="Your answer" aria-label={`Answer ${i + 1}`} />{c.unit ? <span className="pp-muted">{c.unit}</span> : null}</div>
              ) : null}
            </section>
          ))}
          <div className="pp-row"><button className="pp-btn" onClick={submit}>Submit the test</button></div>
        </>
      ) : null}
      {stage === "done" ? (
        <>
          <section className="pp-card"><p className="pp-score-big">{score.pct}%</p><p>{score.right} of {t.items.length} right. {score.pct >= 70 ? "Passed. The unit moves up your ladder." : "Below 70%. Read the explanations below, fix them, and retest on another day."}</p>
            <div className="pp-row"><button className="pp-btn pp-btn-ghost" onClick={() => setStage("intro")}>Retake later</button><Link className="pp-btn" href={`/learn/${course.key}`}>Back to {course.short}</Link></div></section>
          {t.items.map((c, i) => {
            const ok = isRight(c, ans[i]);
            return (
              <section key={i} className={"pp-card" + (ok ? " pp-sec-ok" : "")}>
                <p className="pp-q"><strong>{i + 1}.</strong> <Inline t={c.prompt} /></p>
                <div className={"pp-fb " + (ok ? "pp-fb-ok" : "pp-fb-no")}>
                  <strong>{ok ? "Right." : ans[i] === undefined || ans[i] === "" ? "Not answered." : "Not right."}</strong>{" "}
                  {c.kind === "mcq" ? <>{!ok && typeof ans[i] === "number" ? <><Inline t={c.whys[ans[i] as number]} /> </> : null}Answer: <strong><Inline t={c.options[c.correct]} /></strong>. <Inline t={c.whys[c.correct].replace(/^Right\.\s*/, "")} /></>
                    : c.kind === "num" ? <>Answer: <strong>{c.answer}{c.unit ? " " + c.unit : ""}</strong>. <Inline t={c.why} /></> : null}
                </div>
              </section>
            );
          })}
        </>
      ) : null}
    </div></div>
  );
}
