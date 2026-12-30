"use client";

import * as React from "react";
import Link from "next/link";
import { LESSONS, PLAN, PPS, lessonById } from "@/lib/pps/course";
import { fixList, lessonState, today, usePps } from "@/lib/pps/store";
import outline from "@/data/pps-outline.json";

const OUT = outline as { n: number; title: string }[];

/** The PPS plan for today, for the home page. */
export function PpsTodayCard() {
  const s = usePps();
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => setMounted(true), []);
  if (!mounted) return null;
  const td = today();
  if (td > PPS.exam) return null;
  const day = PLAN.find((d) => d.date === td) ?? PLAN.find((d) => d.date > td);
  const next = LESSONS.find((l) => !lessonState(s, l.id).doneAt);
  const fix = fixList(s).length;
  if (!day) return null;
  return (
    <div className="pp-root pp-embed">
      <section className="pp-card pp-home">
        <div className="pp-home-head">
          <div>
            <p className="pp-card-k">PPS exam · Sat 2 Jan · {day.date === td ? "today's plan" : "next study day"}</p>
            <h2 className="pp-h2">{day.label}</h2>
          </div>
          {next ? <Link className="pp-btn" href={`/pps/${next.id}`}>Continue Lesson {next.n} →</Link> : <Link className="pp-btn" href="/pps">Open PPS</Link>}
        </div>
        <ol className="pp-today">
          {day.items.map((it, i) => {
            const l = it.kind === "lesson" ? lessonById(it.ref) : undefined;
            const o = it.kind === "lesson" ? OUT.find((x) => `P${x.n}` === it.ref) : undefined;
            const ok = l ? !!lessonState(s, l.id).doneAt : false;
            const href = l ? `/pps/${l.id}` : it.kind === "mock" ? "/pps/mock" : it.kind === "cheat" ? "/pps/cheatsheet" : it.kind === "rewrite" ? "/pps/fix" : "/pps";
            const title = it.kind === "lesson" ? `Lesson ${o?.n ?? ""}: ${o?.title ?? it.ref}` : it.note ?? it.ref;
            return (
              <li key={i} className={ok ? "pp-today-ok" : ""}>
                <span className="pp-today-m">{it.minutes} min</span>
                {it.kind === "lesson" && !l ? <span className="pp-muted">{title} · being written</span> : <Link href={href}>{title}</Link>}
              </li>
            );
          })}
        </ol>
        {fix ? <p className="pp-small pp-muted"><Link href="/pps/fix">{fix} answer{fix === 1 ? "" : "s"} on your Fix list</Link></p> : null}
      </section>
    </div>
  );
}
