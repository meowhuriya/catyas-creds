"use client";

import * as React from "react";
import { ChevronDown, Lightbulb, RotateCcw } from "lucide-react";
import { cn } from "@/lib/utils";
import { Inline, Rich } from "@/components/lessons/rich";
import { Lesson, Practice, RUNG_LABEL, gradeNum, isImportant, recordAttempt, useLessonStore } from "@/lib/lessons/store";

/** Soft unit tints, used only as small dots and bars. */
export const UNIT_COLOR: Record<number, string> = { 1: "#c2466a", 2: "#8a6bb0", 3: "#3f8a6c", 4: "#c08a2e", 5: "#b4532a" };
export const roman = ["", "I", "II", "III", "IV", "V"];
export const when = (l: Lesson) =>
  l.date ? `${new Date(l.date + "T00:00:00").toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })}${l.start ? ` · ${l.start}` : ""}` : "";

export function Steps({ steps }: { steps: [string, string][] }) {
  return (
    <ol className="space-y-3">
      {steps.map(([d, w], i) => (
        <li key={i} className="flex gap-3">
          <span className="rd-stepn">{i + 1}</span>
          <div className="min-w-0 flex-1">
            <Rich text={d} />
            {w && <p className="rd-muted mt-1 text-[0.9em]"><span className="rd-accent font-semibold">Why: </span><Inline text={w} /></p>}
          </div>
        </li>
      ))}
    </ol>
  );
}

export function Grade({ score }: { score: number }) {
  return <span className={cn("rd-grade", score >= 7 ? "g" : score >= 5 ? "w" : "b")}>{score}/10</span>;
}

export function PracticeCard({ lesson, p, n, compact }: { lesson: Lesson; p: Practice; n?: number; compact?: boolean }) {
  const store = useLessonStore();
  const prev = store[lesson.id]?.practice[p.id];
  const [given, setGiven] = React.useState<string[]>(() => (p.labels ?? [""]).map(() => ""));
  const [res, setRes] = React.useState<{ score: number; right?: boolean[]; pick?: number } | null>(null);
  const [hint, setHint] = React.useState(false);
  const [sol, setSol] = React.useState(false);
  const done = !!res;
  const check = () => {
    if (p.type !== "num" || done) return;
    const r = gradeNum(p, given);
    setRes(r);
    recordAttempt(lesson.id, p, r.score, given.join(", "));
    setSol(true);
  };
  const pick = (i: number) => {
    if (done) return;
    const score = i === p.answer ? 10 : 0;
    setRes({ score, pick: i });
    recordAttempt(lesson.id, p, score, String(i));
    setSol(true);
  };
  const self = (score: number) => { setRes({ score }); recordAttempt(lesson.id, p, score, "self"); };
  const reset = () => { setRes(null); setGiven((p.labels ?? [""]).map(() => "")); setSol(false); setHint(false); };

  return (
    <div className="rd-card space-y-3.5 p-4 sm:p-5">
      <div className="flex flex-wrap items-center gap-2 text-[13px]">
        {n !== undefined && <span className="rd-muted tabular-nums">{n}.</span>}
        <span className="rd-tag">{RUNG_LABEL[p.rung]}{p.qno ? ` · ${p.qno}` : ""}</span>
        {isImportant(lesson.subject, lesson.unit, p.qno) && <span className="rd-tag" style={{ color: "#a8690c", background: "rgba(232,170,40,0.16)" }}>On the exam list</span>}
        {compact && <span className="rd-muted truncate">{lesson.title}</span>}
        <span className="rd-muted ml-auto flex items-center gap-1.5">
          {prev && !res && <>last <Grade score={prev.score} /></>}
          {res && <Grade score={res.score} />}
        </span>
      </div>
      <div className="font-medium"><Rich text={p.q} /></div>

      {p.type === "mcq" && (
        <div className="grid gap-2 sm:grid-cols-2">
          {p.options!.map((o, i) => (
            <button key={i} onClick={() => pick(i)} disabled={done}
              className={cn("rd-opt", done && i === p.answer && "is-right", done && i === res?.pick && i !== p.answer && "is-wrong")}>
              <span className="rd-muted mr-2 font-semibold">{"ABCD"[i]}</span><Inline text={o} />
            </button>
          ))}
        </div>
      )}

      {p.type === "num" && (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-3">
            {(p.labels ?? ["Answer"]).map((lab, i) => (
              <label key={i} className="flex min-w-[8rem] flex-1 flex-col gap-1 text-[13px]">
                <span className="rd-muted"><Inline text={lab} /></span>
                <input inputMode="decimal" value={given[i]} disabled={done}
                  onChange={(e) => setGiven((g) => g.map((x, j) => (j === i ? e.target.value : x)))}
                  onKeyDown={(e) => e.key === "Enter" && check()}
                  className={cn("rd-input", res?.right && (res.right[i] ? "is-right" : "is-wrong"))} placeholder="e.g. 2, −1/2, 0.5" />
              </label>
            ))}
          </div>
          {!done && <button onClick={check} className="rd-primary">Check my answer</button>}
          {res?.right && res.right.some((r) => !r) && (
            <p className="rd-muted text-[0.9em]">Correct: {(Array.isArray(p.answer) ? p.answer : [p.answer]).map((a, i) => `${p.labels?.[i] ?? ""} ${a}`).join(" · ")}</p>
          )}
        </div>
      )}

      {p.type === "self" && !res && <p className="rd-muted text-[0.9em]">Write it on paper first, then open the solution and grade yourself honestly.</p>}

      <div className="flex flex-wrap gap-2">
        {p.hint && <button onClick={() => setHint((h) => !h)} className="rd-pill"><Lightbulb className="h-3.5 w-3.5" /> {hint ? "Hide hint" : "Hint"}</button>}
        <button onClick={() => setSol((s) => !s)} className="rd-pill"><ChevronDown className={cn("h-3.5 w-3.5 transition-transform", sol && "rotate-180")} /> {sol ? "Hide solution" : "Worked solution"}</button>
        {done && <button onClick={reset} className="rd-pill"><RotateCcw className="h-3.5 w-3.5" /> Try again</button>}
      </div>
      {hint && p.hint && <p className="rd-note text-[0.92em]"><Inline text={p.hint} /></p>}
      {sol && (
        <div className="rd-soft space-y-3 p-4">
          <Steps steps={p.solution} />
          {p.type === "self" && !res && (
            <div className="rd-rule flex flex-wrap items-center gap-2 pt-3 text-[14px]">
              <span className="rd-muted">How did yours compare?</span>
              <button onClick={() => self(10)} className="rd-pill is-good">Got it</button>
              <button onClick={() => self(5)} className="rd-pill is-warn">Partly</button>
              <button onClick={() => self(0)} className="rd-pill is-bad">Missed</button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
