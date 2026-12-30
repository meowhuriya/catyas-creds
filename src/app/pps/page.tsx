"use client";

import * as React from "react";
import Link from "next/link";
import { ALL_QIDS, LESSONS, PLAN, PPS, ROMAN, UNIT_NAME, lessonById, qLabel } from "@/lib/pps/course";
import { fixList, lessonState, mastery, today, usePps } from "@/lib/pps/store";
import outline from "@/data/pps-outline.json";

type O = { n: number; unit: number; title: string; qs: string[] };
const OUT = outline as O[];

function daysLeft() {
  const [y, m, d] = PPS.exam.split("-").map(Number);
  const ex = new Date(y, m - 1, d); const t = new Date(); t.setHours(0, 0, 0, 0);
  return Math.round((ex.getTime() - t.getTime()) / 86400000);
}

export default function PpsHub() {
  const s = usePps();
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => setMounted(true), []);
  const done = LESSONS.filter((l) => lessonState(s, l.id).doneAt).length;
  const st = ALL_QIDS.map((q) => mastery(s, q));
  const mastered = st.filter((x) => x === "mastered").length;
  const tried = st.filter((x) => x !== "new").length;
  const fix = fixList(s).length;
  const dl = daysLeft();
  const td = today();
  const day = PLAN.find((d) => d.date === td) ?? PLAN.find((d) => d.date > td);
  const nextLesson = LESSONS.find((l) => !lessonState(s, l.id).doneAt);

  if (!mounted) return <div className="pp-root"><div className="pp-page" /></div>;
  return (
    <div className="pp-root">
      <div className="pp-page">
        <header className="pp-hubhead">
          <div>
            <p className="pp-eyebrow">CS105ES · Final exam Sat 2 Jan</p>
            <h1 className="pp-h1">Programming for Problem Solving</h1>
            <p className="pp-muted">{dl > 0 ? `${dl} day${dl === 1 ? "" : "s"} to the exam` : dl === 0 ? "Exam today" : "Exam done"} · 34 slip questions, nothing extra</p>
          </div>
          {nextLesson ? <Link className="pp-btn" href={`/pps/${nextLesson.id}`}>Continue: Lesson {nextLesson.n} →</Link> : null}
        </header>

        <div className="pp-strip">
          <div><span className="pp-strip-n">{done}<small>/{OUT.length}</small></span><span>lessons done</span></div>
          <div><span className="pp-strip-n">{mastered}<small>/34</small></span><span>questions mastered</span></div>
          <div><span className="pp-strip-n">{tried}<small>/34</small></span><span>written at least once</span></div>
          <div><span className="pp-strip-n">{fix}</span><span>on the Fix list</span></div>
        </div>

        <div className="pp-tools">
          <Link href="/pps/cheatsheet" className="pp-tool"><strong>Cheat sheet</strong><span>All five units: syntax, patterns, common errors</span></Link>
          <Link href="/pps/fix" className="pp-tool"><strong>Fix list{fix ? ` · ${fix}` : ""}</strong><span>Programs and answers you keep getting wrong</span></Link>
          <Link href="/pps/tester" className="pp-tool"><strong>Program tester</strong><span>Type a program, run it, see every step</span></Link>
          <Link href="/pps/mock" className="pp-tool"><strong>Mock exam</strong><span>All 34 questions, random order, timed · 1 Jan</span></Link>
        </div>

        {day ? (
          <section className="pp-card">
            <p className="pp-card-k">{day.date === td ? "Today" : "Next study day"} · {day.label}</p>
            <ol className="pp-today">
              {day.items.map((it, i) => {
                const l = it.kind === "lesson" ? lessonById(it.ref) : undefined;
                const o = it.kind === "lesson" ? OUT.find((x) => `P${x.n}` === it.ref) : undefined;
                const ok = l ? !!lessonState(s, l.id).doneAt : false;
                const title = it.kind === "lesson" ? `Lesson ${o?.n ?? ""}: ${o?.title ?? it.ref}` : it.note ?? it.ref;
                return (
                  <li key={i} className={ok ? "pp-today-ok" : ""}>
                    <span className="pp-today-m">{it.minutes} min</span>
                    {l ? <Link href={`/pps/${l.id}`}>{title}</Link> : it.kind === "mock" ? <Link href="/pps/mock">{title}</Link> : it.kind === "cheat" ? <Link href="/pps/cheatsheet">{title}</Link> : it.kind === "rewrite" ? <Link href="/pps/fix">{title}</Link> : <span>{title}</span>}
                  </li>
                );
              })}
            </ol>
            <p className="pp-muted pp-small">Total {Math.round(day.items.reduce((a, b) => a + b.minutes, 0) / 6) / 10} hours of study, plus a 10-minute break every 50 minutes.</p>
          </section>
        ) : null}

        {[1, 2, 3, 4, 5].map((u) => (
          <section key={u} className="pp-unit">
            <h2 className="pp-h2">Unit {ROMAN[u]} <span className="pp-muted">· {UNIT_NAME(u)}</span></h2>
            <div className="pp-lessons">
              {OUT.filter((o) => o.unit === u).map((o) => {
                const l = lessonById(`P${o.n}`);
                const ls = l ? lessonState(s, l.id) : undefined;
                const qst = o.qs.map((q) => mastery(s, q));
                const body = (
                  <>
                    <span className="pp-ln">{o.n}</span>
                    <span className="pp-lt"><strong>{o.title}</strong>
                      <span className="pp-lq">{o.qs.length ? o.qs.map((q, i) => <span key={q} className={"pp-chip pp-chip-" + qst[i]}>{qLabel(q).replace(/^Unit \w+ · /, "")}</span>) : <span className="pp-muted">Basics for every program</span>}</span>
                    </span>
                    <span className="pp-ls">{!l ? "Being written" : ls?.doneAt ? "Done" : ls && (ls.seconds > 0 || Object.keys(ls.checks).length) ? "Started" : `${l.minutes} min`}</span>
                  </>
                );
                return l ? <Link key={o.n} href={`/pps/${l.id}`} className={"pp-lrow" + (ls?.doneAt ? " pp-lrow-done" : "")}>{body}</Link>
                  : <div key={o.n} className="pp-lrow pp-lrow-soon">{body}</div>;
              })}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
