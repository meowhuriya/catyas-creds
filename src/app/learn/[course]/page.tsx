"use client";

import * as React from "react";
import Link from "next/link";
import { HqTabs } from "@/components/hq/ui";
import { useParams } from "next/navigation";
import { ROMAN, courseByKey } from "@/lib/learn/courses";
import { cs, fixList, lessonState, mastery, today, useLearn } from "@/lib/learn/store";
import { CourseProvider } from "@/components/learn/ctx";
import { WriteIt } from "@/components/learn/write";
import type { Course } from "@/lib/learn/types";

export default function LearnCoursePage() {
  const p = useParams<{ course: string }>(); const course = courseByKey(String(p?.course ?? ""));
  const [m, setM] = React.useState(false); React.useEffect(() => setM(true), []);
  if (!course) return <div className="pp-root s2"><HqTabs /><div className="pp-page"><p>Subject not found. <Link href="/learn">All lessons</Link></p></div></div>;
  if (!m) return <div className="pp-root s2" />;
  return <CourseProvider course={course}><Home course={course} /></CourseProvider>;
}

function MiniRing({ d, n }: { d: number; n: number }) {
  const r = 11, c = 2 * Math.PI * r, f = n ? d / n : 0;
  return <span className={"s2-mring" + (f === 1 ? " is-done" : "")} title={`${d} of ${n} parts`}><svg width="28" height="28" viewBox="0 0 28 28" aria-hidden><circle cx="14" cy="14" r={r} fill="none" strokeWidth="3" className="s2-mring-bg" /><circle cx="14" cy="14" r={r} fill="none" strokeWidth="3" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - f)} transform="rotate(-90 14 14)" className="s2-mring-fg" /></svg>{f === 1 ? <i>✓</i> : null}</span>;
}

function Home({ course }: { course: Course }) {
  const st = cs(useLearn(), course.key); const t = today();
  const parts = (id: string) => { const l = course.lessons.find((x) => x.id === id)!; const ls = lessonState(st, id); const done = l.sections.filter((s, si) => (s.checks.length ? s.checks.every((_, ci) => ls.checks[`${si}-${ci}`]?.ok) : ls.secDone[String(si)])).length; return [done, l.sections.length]; };
  const next = course.lessons.find((l) => { const [d, n] = parts(l.id); return d < n; });
  const fix = fixList(st);
  const units = Object.keys(course.units);
  return (
    <div className="pp-root s2"><HqTabs /><div className="pp-page">
      <Link href="/learn" className="pp-back">← All subjects</Link>
      <header className="pp-lhead"><p className="pp-eyebrow">{course.code}</p><h1 className="pp-h1">{course.name}</h1>
        <p className="pp-muted">One lesson per college day, built a week ahead of your planner. {course.lessons.length} ready so far.</p></header>
      {next ? (
        <Link href={`/learn/${course.key}/${next.id}`} className="pp-card ln-next"><p className="pp-card-k">{next.date <= t ? "Continue" : "Next up"}</p><p className="pp-h2">{next.title}</p><p className="pp-muted">Unit {ROMAN[next.unit] ?? next.unit} · planned {new Date(next.date + "T00:00").toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })} · about {next.minutes} min</p></Link>
      ) : null}
      {fix.length ? (
        <section className="pp-card"><p className="pp-card-k">Fix list · {fix.length}</p><p className="pp-muted">Answers under 9/10, or a part you missed twice. Rewrite them here.</p>
          {fix.map((q) => <WriteIt key={q} qid={q} />)}</section>
      ) : null}
      {Object.keys(course.tests ?? {}).filter((k) => !course.units[k]).length ? (
        <section className="pp-card"><p className="pp-card-k">Revision tests</p>
          <div className="ln-list">{Object.keys(course.tests ?? {}).filter((k) => !course.units[k]).map((k) => { const runs = st.tests?.[k] ?? []; const best = runs.length ? Math.max(...runs.map((r) => r.pct)) : null; return (
            <Link key={k} href={`/learn/${course.key}/test/${k}`} className="ln-row"><span className={"pp-dot" + (best !== null && best >= 70 ? " pp-dot-ok" : "")} /><span className="ln-row-t"><strong>{course.tests![k].title}</strong><span className="pp-muted pp-small">{course.tests![k].items.length} questions · {course.tests![k].minutes} min{best !== null ? ` · best ${best}%` : ""}</span></span><span className="pp-muted">→</span></Link>); })}</div>
        </section>
      ) : null}
      {units.map((u) => {
        const ls = course.lessons.filter((l) => l.unit === u);
        return (
          <section key={u} className="pp-card">
            {(() => { const dn = ls.filter((l) => { const [d, n] = parts(l.id); return d === n; }).length; return (
              <div className="s2-unit-h"><div><p className="pp-card-k">Unit {ROMAN[u] ?? u}</p><h2 className="pp-h2">{course.units[u]}</h2></div>
                {ls.length ? <div className="s2-unit-p"><span>{dn}/{ls.length} lessons</span><div className="pp-nav-prog"><span style={{ width: `${(100 * dn) / ls.length}%` }} /></div></div> : null}</div>); })()}
            {ls.length ? <div className="ln-list">{ls.map((l) => {
              const [d, n] = parts(l.id); const qs = l.qs.map((q) => mastery(st, q));
              return (
                <Link key={l.id} href={`/learn/${course.key}/${l.id}`} className="ln-row">
                  <span className={"s2-date" + (l.date === t ? " is-today" : "")}><b>{new Date(l.date + "T00:00").getDate()}</b><small>{new Date(l.date + "T00:00").toLocaleDateString("en-IN", { month: "short" })}</small></span>
                  <span className="ln-row-t"><strong>{l.title}</strong><span className="pp-muted pp-small">Lesson {l.n} · {l.minutes} min{qs.length ? ` · ${qs.filter((x) => x === "mastered").length}/${qs.length} answers mastered` : ""}</span></span>
                  <MiniRing d={d} n={n} />
                </Link>);
            })}</div> : <p className="pp-muted pp-small">Lessons come a week before your planner reaches this unit.</p>}
            {course.tests?.[u] ? (() => { const runs = st.tests?.[u] ?? []; const best = runs.length ? Math.max(...runs.map((r) => r.pct)) : null; return (
              <Link href={`/learn/${course.key}/test/${u}`} className="ln-row"><span className={"pp-dot" + (best !== null && best >= 70 ? " pp-dot-ok" : "")} /><span className="ln-row-t"><strong>Unit {ROMAN[u] ?? u} test</strong><span className="pp-muted pp-small">{course.tests![u].items.length} questions · {course.tests![u].minutes} min{best !== null ? ` · best ${best}%` : ""}</span></span><span className="pp-muted">→</span></Link>); })() : null}
          </section>);
      })}
    </div></div>
  );
}
