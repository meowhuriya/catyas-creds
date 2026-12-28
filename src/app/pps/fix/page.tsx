"use client";

import * as React from "react";
import Link from "next/link";
import { PROGRAMS, QUESTIONS, lessonFor, qLabel, qSort } from "@/lib/pps/course";
import { fixList, lastMissed, repeatMisses, usePps } from "@/lib/pps/store";
import { Inline } from "@/components/pps/rich";
import { WriteIt } from "@/components/pps/write";
import { Stepper } from "@/components/pps/stepper";

export default function PpsFix() {
  const s = usePps();
  const list = fixList(s).sort((a, b) => {
    const ra = repeatMisses(s, a).length, rb = repeatMisses(s, b).length;
    return rb - ra || qSort(a, b);
  });
  const [open, setOpen] = React.useState<string | null>(null);
  const [trace, setTrace] = React.useState<string | null>(null);
  return (
    <div className="pp-root">
      <div className="pp-page">
        <Link href="/pps" className="pp-back">← PPS course</Link>
        <h1 className="pp-h1">Fix list</h1>
        <p className="pp-muted">Every answer where your last score was under 9, or where you missed the same part twice. Parts missed more than once come first. Rewrite until you score 9+ on two different days, then it leaves this list.</p>
        {!list.length ? <section className="pp-card"><p>Nothing here yet. When you write an answer from memory and miss parts, they appear here.</p></section> : null}
        {list.map((qid) => {
          const q = QUESTIONS[qid]; const at = s.attempts[qid] ?? [];
          const rep = repeatMisses(s, qid); const last = lastMissed(s, qid);
          const items = q.rubric.filter((r) => last.includes(r.id) || rep.includes(r.id));
          const l = lessonFor(qid);
          return (
            <section key={qid} className="pp-card">
              <div className="pp-write-head">
                <div>
                  <p className="pp-eyebrow">{qLabel(qid)} · last {at[at.length - 1].score}/10 · {at.length} attempt{at.length === 1 ? "" : "s"}</p>
                  <p className="pp-write-q"><Inline t={q.q} /></p>
                </div>
              </div>
              <p className="pp-card-k">What you missed</p>
              <ul className="pp-fixl">
                {items.map((r) => (
                  <li key={r.id} className={rep.includes(r.id) ? "pp-fix-rep" : ""}>
                    {r.t.startsWith("Line: ") ? <code className="pp-ic">{r.t.slice(6)}</code> : <Inline t={r.t} />}
                    {rep.includes(r.id) ? <span className="pp-again"> · missed {at.filter((a) => a.missed.includes(r.id)).length} times</span> : null}
                  </li>
                ))}
              </ul>
              <div className="pp-row">
                <button className="pp-btn" onClick={() => setOpen(open === qid ? null : qid)}>{open === qid ? "Close" : "Rewrite it now"}</button>
                {q.progs.map((pid, i) => PROGRAMS[pid] ? (
                  <button key={pid} className="pp-btn pp-btn-ghost" onClick={() => setTrace(trace === pid ? null : pid)}>{trace === pid ? "Hide trace" : `Trace program${q.progs.length > 1 ? ` ${i + 1}` : ""}`}</button>
                ) : null)}
                {l ? <Link className="pp-btn pp-btn-ghost" href={`/pps/${l.id}`}>Open Lesson {l.n}</Link> : null}
              </div>
              {trace && q.progs.includes(trace) ? <Stepper pid={trace} /> : null}
              {open === qid ? <WriteIt qid={qid} from="fix" /> : null}
            </section>
          );
        })}
      </div>
    </div>
  );
}
