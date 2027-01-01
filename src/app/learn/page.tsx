"use client";

import * as React from "react";
import Link from "next/link";
import { HqTabs } from "@/components/hq/ui";
import { COURSES, ROMAN } from "@/lib/learn/courses";
import { cs, lessonState, today, useLearn } from "@/lib/learn/store";

export default function LearnHub() {
  const s = useLearn(); const [m, setM] = React.useState(false); React.useEffect(() => setM(true), []);
  if (!m) return <div className="pp-root s2" />;
  const t = today();
  const all = COURSES.flatMap((c) => c.lessons.map((l) => ({ c, l }))).sort((a, b) => a.l.date.localeCompare(b.l.date));
  const done = (c: (typeof COURSES)[number], id: string) => { const l = c.lessons.find((x) => x.id === id)!; const ls = lessonState(cs(s, c.key), id); return l.sections.every((x, si) => (x.checks.length ? x.checks.every((_, ci) => ls.checks[`${si}-${ci}`]?.ok) : ls.secDone[String(si)])); };
  const todays = all.filter((x) => x.l.date === t); const next = all.find((x) => !done(x.c, x.l.id));
  return (
    <div className="pp-root s2"><HqTabs /><div className="pp-page">
      <header className="pp-lhead"><p className="pp-eyebrow">Semester 2</p><h1 className="pp-h1">Lessons</h1>
        <p className="pp-muted">Taught from zero, tested in small pieces, then written from memory. One lesson for each college day in your planner.</p></header>
      {(todays[0] ?? next) ? (() => { const x = todays[0] ?? next!; return (
        <Link href={`/learn/${x.c.key}/${x.l.id}`} className="pp-card ln-next"><p className="pp-card-k">{todays.length ? "Today" : "Next lesson"}</p><p className="pp-h2">{x.l.title}</p><p className="pp-muted">{x.c.short} · Unit {ROMAN[x.l.unit] ?? x.l.unit} · about {x.l.minutes} min</p></Link>); })() : null}
      <div className="ln-grid">{COURSES.map((c) => {
        const n = c.lessons.length; const d = c.lessons.filter((l) => done(c, l.id)).length;
        return (
          <Link key={c.key} href={`/learn/${c.key}`} className={`pp-card ln-sub s2-subj s2-c-${c.key}`}>
            <p className="pp-eyebrow">{c.code}</p><p className="pp-h2">{c.short}</p>
            <div className="pp-nav-prog"><span style={{ width: `${n ? (100 * d) / n : 0}%` }} /></div>
            <p className="pp-muted pp-small">{n ? `${d} of ${n} lessons done` : "First lesson coming before its college day"}</p>
          </Link>);
      })}</div>
    </div></div>
  );
}
