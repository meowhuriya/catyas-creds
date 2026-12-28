"use client";

import * as React from "react";
import { QUESTIONS, qLabel } from "@/lib/pps/course";
import { Attempt, mastery, recordAttempt, repeatMisses, usePps } from "@/lib/pps/store";
import { Inline, Md } from "@/components/pps/rich";

const KIND: Record<string, string> = { p: "Point", c: "Code", o: "Output", d: "Diagram / table" };

/** Write the answer on paper with nothing open, then tick what you really wrote. */
export function WriteIt({ qid, from = "lesson", onSaved }: { qid: string; from?: Attempt["from"]; onSaved?: (score: number) => void }) {
  const q = QUESTIONS[qid];
  const s = usePps();
  const [stage, setStage] = React.useState<"write" | "mark" | "done">("write");
  const [got, setGot] = React.useState<string[]>([]);
  const [score, setScore] = React.useState(0);
  const [t0, setT0] = React.useState<number | null>(null);
  const [now, setNow] = React.useState(Date.now());
  React.useEffect(() => { if (!t0 || stage !== "write") return; const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, [t0, stage]);
  if (!q) return null;
  const limit = q.marks === 2 ? 4 : 12;
  const left = t0 ? limit * 60 - Math.floor((now - t0) / 1000) : limit * 60;
  const mm = (x: number) => `${x < 0 ? "-" : ""}${Math.floor(Math.abs(x) / 60)}:${String(Math.abs(x) % 60).padStart(2, "0")}`;
  const before = repeatMisses(s, qid);
  const prev = s.attempts[qid] ?? [];
  const st = mastery(s, qid);
  const pct = q.rubric.length ? Math.round((10 * got.length) / q.rubric.length * 10) / 10 : 0;

  return (
    <div className="pp-write">
      <div className="pp-write-head">
        <div>
          <p className="pp-eyebrow">{qLabel(qid)} · {q.marks} marks</p>
          <p className="pp-write-q"><Inline t={q.q} /></p>
        </div>
        <span className={"pp-badge pp-badge-" + st}>{st === "mastered" ? "Mastered" : st === "weak" ? "Needs work" : st === "learning" ? "Learning" : "Not tried"}</span>
      </div>

      {stage === "write" ? (
        <div className="pp-write-body">
          <p>Close everything. On paper, write the full answer {q.progs.length ? "including the whole program and its output" : ""} the way you would in the exam.</p>
          <div className="pp-row">
            {!t0 ? <button className="pp-btn pp-btn-ghost" onClick={() => setT0(Date.now())}>Start a {limit}-minute exam timer</button>
              : <span className={"pp-timer" + (left < 0 ? " pp-timer-over" : "")}>{left >= 0 ? `${mm(left)} left` : `${mm(left)} over time`}</span>}
            <button className="pp-btn" onClick={() => setStage("mark")}>I&apos;ve written it. Check myself</button>
          </div>
          {prev.length ? <p className="pp-muted">Your scores so far: {prev.map((a) => `${a.score}/10`).join(", ")}</p> : null}
        </div>
      ) : null}

      {stage === "mark" ? (
        <div className="pp-write-body">
          <p>Compare your paper with the model answer. Tick only what you <strong>really</strong> wrote correctly. Code lines count only if they are exactly right, semicolons and all.</p>
          <div className="pp-mark">
            {q.rubric.map((r) => {
              const on = got.includes(r.id); const again = before.includes(r.id);
              return (
                <label key={r.id} className={"pp-mark-row" + (on ? " pp-mark-on" : "")}>
                  <input type="checkbox" checked={on} onChange={() => setGot((g) => (on ? g.filter((x) => x !== r.id) : [...g, r.id]))} />
                  <span className="pp-mark-k">{KIND[r.k] ?? ""}</span>
                  <span className="pp-mark-t">{r.t.startsWith("Line: ") ? <code className="pp-ic">{r.t.slice(6)}</code> : <Inline t={r.t} />}{again ? <span className="pp-again"> · missed before</span> : null}</span>
                </label>
              );
            })}
          </div>
          <details className="pp-model"><summary>Show the model answer</summary><Md text={q.answer} progs={q.progs} /></details>
          <div className="pp-row">
            <span className="pp-score">{pct} / 10</span>
            <button className="pp-btn" onClick={() => { const sc = recordAttempt(qid, got, from); setScore(sc); setStage("done"); onSaved?.(sc); }}>Save this attempt</button>
            <button className="pp-btn pp-btn-ghost" onClick={() => setStage("write")}>Back</button>
          </div>
        </div>
      ) : null}

      {stage === "done" ? (
        <div className="pp-write-body">
          <p className="pp-score-big">{score} / 10</p>
          <p>{score >= 9 ? (st === "mastered" ? "Mastered: 9+ on two different days." : "Great. Score 9+ again on another day and it counts as mastered.") : "Saved. Everything you missed is now on your Fix list, so you can redo just those parts."}</p>
          {q.rubric.filter((r) => !got.includes(r.id)).length ? (
            <ul className="pp-ul">{q.rubric.filter((r) => !got.includes(r.id)).map((r) => <li key={r.id}><Inline t={r.t.replace(/^Line: /, "")} /></li>)}</ul>
          ) : null}
          <button className="pp-btn pp-btn-ghost" onClick={() => { setGot([]); setT0(null); setStage("write"); }}>Write it again</button>
        </div>
      ) : null}
    </div>
  );
}
