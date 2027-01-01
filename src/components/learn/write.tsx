"use client";

import * as React from "react";
import { useCourse } from "@/components/learn/ctx";
import { Inline, Md } from "@/components/learn/rich";
import { qLabel } from "@/lib/learn/courses";
import { cs, mastery, recordAttempt, repeatMisses, useLearn } from "@/lib/learn/store";
import { syncUnit } from "@/lib/learn/hq-sync";

const KIND: Record<string, string> = { p: "Point", c: "Code", s: "Step", d: "Diagram", f: "Formula", a: "Answer" };

/** Write the answer on paper with nothing open, then tick what you really wrote. */
export function WriteIt({ qid }: { qid: string }) {
  const c = useCourse(); const q = c.questions[qid]; const st = cs(useLearn(), c.key);
  const [stage, setStage] = React.useState<"write" | "mark" | "done">("write");
  const [got, setGot] = React.useState<string[]>([]); const [score, setScore] = React.useState(0);
  const [t0, setT0] = React.useState<number | null>(null); const [now, setNow] = React.useState(Date.now());
  React.useEffect(() => { if (!t0 || stage !== "write") return; const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, [t0, stage]);
  if (!q) return null;
  const limit = q.marks <= 2 ? 4 : q.marks <= 5 ? 12 : 22;
  const left = t0 ? limit * 60 - Math.floor((now - t0) / 1000) : limit * 60;
  const mm = (x: number) => `${x < 0 ? "-" : ""}${Math.floor(Math.abs(x) / 60)}:${String(Math.abs(x) % 60).padStart(2, "0")}`;
  const before = repeatMisses(st, qid); const prev = st.attempts[qid] ?? []; const ms = mastery(st, qid);
  const pct = q.rubric.length ? Math.round(((10 * got.length) / q.rubric.length) * 10) / 10 : 0;
  return (
    <div className="pp-write">
      <div className="pp-write-head">
        <div><p className="pp-eyebrow">{qLabel(c, qid)}{q.source === "practice" ? " · practice question, not from your question bank yet" : ""}</p><p className="pp-write-q"><Inline t={q.q} /></p></div>
        <span className={"pp-badge pp-badge-" + ms}>{ms === "mastered" ? "Mastered" : ms === "weak" ? "Needs work" : ms === "learning" ? "Learning" : "Not tried"}</span>
      </div>
      {stage === "write" ? (
        <div className="pp-write-body">
          <p>Close everything. On paper, write or draw the full answer the way you would in the exam.</p>
          <div className="pp-row">
            {!t0 ? <button className="pp-btn pp-btn-ghost" onClick={() => setT0(Date.now())}>Start a {limit}-minute exam timer</button> : <span className={"pp-timer" + (left < 0 ? " pp-timer-over" : "")}>{left >= 0 ? `${mm(left)} left` : `${mm(left)} over time`}</span>}
            <button className="pp-btn" onClick={() => setStage("mark")}>I&apos;ve written it. Check myself</button>
          </div>
          {prev.length ? <p className="pp-muted">Your scores so far: {prev.map((a) => `${a.score}/10`).join(", ")}</p> : null}
        </div>
      ) : null}
      {stage === "mark" ? (
        <div className="pp-write-body">
          <p>Compare your paper with the model answer. Tick only what you <strong>really</strong> wrote correctly.</p>
          <div className="pp-mark">{q.rubric.map((r) => {
            const on = got.includes(r.id); const again = before.includes(r.id);
            return <label key={r.id} className={"pp-mark-row" + (on ? " pp-mark-on" : "")}><input type="checkbox" checked={on} onChange={() => setGot((g) => (on ? g.filter((x) => x !== r.id) : [...g, r.id]))} /><span className="pp-mark-k">{KIND[r.k] ?? ""}</span><span className="pp-mark-t"><Inline t={r.t} />{again ? <span className="pp-again"> · missed before</span> : null}</span></label>;
          })}</div>
          <details className="pp-model"><summary>Show the model answer</summary><Md text={q.answer} /></details>
          <div className="pp-row">
            <span className="pp-score">{pct} / 10</span>
            <button className="pp-btn" onClick={() => { const sc = recordAttempt(c, qid, got); setScore(sc); setStage("done"); if (sc >= 7) syncUnit(c, q.unit, { practiced: 1 }); }}>Save this attempt</button>
            <button className="pp-btn pp-btn-ghost" onClick={() => setStage("write")}>Back</button>
          </div>
        </div>
      ) : null}
      {stage === "done" ? (
        <div className="pp-write-body">
          <p className="pp-score-big">{score} / 10</p>
          <p>{score >= 9 ? (ms === "mastered" ? "Mastered: 9+ on two different days." : "Great. Score 9+ again on another day and it counts as mastered.") : "Saved. What you missed is on your Fix list, so you can redo just those parts."}</p>
          {q.rubric.filter((r) => !got.includes(r.id)).length ? <ul className="pp-ul">{q.rubric.filter((r) => !got.includes(r.id)).map((r) => <li key={r.id}><Inline t={r.t} /></li>)}</ul> : null}
          <button className="pp-btn pp-btn-ghost" onClick={() => { setGot([]); setT0(null); setStage("write"); }}>Write it again</button>
        </div>
      ) : null}
    </div>
  );
}
