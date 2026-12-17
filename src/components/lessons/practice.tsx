"use client";

import * as React from "react";
import { ChevronDown, Lightbulb } from "lucide-react";
import { cn } from "@/lib/utils";
import { Inline, Rich } from "@/components/lessons/rich";
import { Lesson, Practice, RUNG_LABEL, gradeNum, recordAttempt, useLessonStore } from "@/lib/lessons/store";

export const UNIT_COLOR: Record<number, string> = { 1: "#1f4fbf", 2: "#7b4bd1", 3: "#d4402b", 4: "#0f8a6a", 5: "#d9820f" };
export const roman = ["", "I", "II", "III", "IV", "V"];
export const when = (l: Lesson) =>
  l.date ? `${new Date(l.date + "T00:00:00").toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })}${l.start ? ` · ${l.start}` : ""}` : "";

export function Steps({ steps }: { steps: [string, string][] }) {
  return (
    <ol className="space-y-2.5">
      {steps.map(([d, w], i) => (
        <li key={i} className="flex gap-3">
          <span className="mt-0.5 grid h-6 w-6 flex-none place-content-center rounded-full bg-[var(--lc)] text-xs font-bold text-white">{i + 1}</span>
          <div className="min-w-0">
            <div className="text-app-ink"><Inline text={d} /></div>
            {w && <p className="mt-0.5 text-sm text-app-ink-muted"><span className="font-semibold text-[var(--lc)]">Why: </span><Inline text={w} /></p>}
          </div>
        </li>
      ))}
    </ol>
  );
}

function Grade({ score }: { score: number }) {
  return (
    <span className={cn("rounded-full px-2 py-0.5 text-xs font-bold tabular-nums", score >= 7 ? "bg-emerald-100 text-emerald-700" : score >= 5 ? "bg-amber-100 text-amber-700" : "bg-red-100 text-red-700")}>
      {score}/10
    </span>
  );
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
    if (p.type === "num") {
      const r = gradeNum(p, given);
      setRes(r);
      recordAttempt(lesson.id, p, r.score, given.join(", "));
      setSol(true);
    }
  };
  const pick = (i: number) => {
    if (done) return;
    const score = i === p.answer ? 10 : 0;
    setRes({ score, pick: i });
    recordAttempt(lesson.id, p, score, String(i));
    setSol(true);
  };
  const self = (score: number) => {
    setRes({ score });
    recordAttempt(lesson.id, p, score, "self");
  };
  const reset = () => { setRes(null); setGiven((p.labels ?? [""]).map(() => "")); setSol(false); setHint(false); };
  return (
    <div className="vc-tile space-y-3 p-4">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        {n !== undefined && <span className="font-semibold text-app-ink-muted">#{n}</span>}
        <span className="rounded-full bg-[color-mix(in_srgb,var(--lc)_14%,transparent)] px-2 py-0.5 font-semibold text-[var(--lc)]">{RUNG_LABEL[p.rung]}{p.qno ? ` · ${p.qno}` : ""}</span>
        {compact && <span className="text-app-ink-muted">{lesson.id} · {lesson.title}</span>}
        <span className="ml-auto flex items-center gap-1.5 text-app-ink-muted">
          {prev && !res && <>last <Grade score={prev.score} /></>}
          {res && <Grade score={res.score} />}
        </span>
      </div>
      <div className="text-[16px] text-app-ink"><Rich text={p.q} /></div>

      {p.type === "mcq" && (
        <div className="grid gap-2">
          {p.options!.map((o, i) => (
            <button key={i} onClick={() => pick(i)} disabled={done}
              className={cn("rounded-xl border px-3 py-2.5 text-left text-sm",
                done && i === p.answer ? "border-emerald-400 bg-emerald-50 text-emerald-800" : done && i === res?.pick ? "border-red-300 bg-red-50 text-red-700" : "border-app-border hover:border-[var(--lc)]")}>
              <span className="mr-2 font-semibold text-app-ink-muted">{"ABCD"[i]}</span><Inline text={o} />
            </button>
          ))}
        </div>
      )}

      {p.type === "num" && (
        <div className="space-y-2">
          <div className="flex flex-wrap gap-2">
            {(p.labels ?? ["Answer"]).map((lab, i) => (
              <label key={i} className="flex min-w-[8rem] flex-1 flex-col gap-1 text-xs text-app-ink-muted">
                <Inline text={lab} />
                <input inputMode="decimal" value={given[i]} disabled={done}
                  onChange={(e) => setGiven((g) => g.map((x, j) => (j === i ? e.target.value : x)))}
                  onKeyDown={(e) => e.key === "Enter" && check()}
                  className={cn("rounded-control border bg-app-surface px-2.5 py-2 text-base text-app-ink outline-none focus:border-[var(--lc)]",
                    res?.right ? (res.right[i] ? "border-emerald-400" : "border-red-400") : "border-app-border")} placeholder="e.g. 2, −1/2, 0.5" />
              </label>
            ))}
          </div>
          {!done && <button onClick={check} className="rounded-full bg-[var(--lc)] px-4 py-2 text-sm font-semibold text-white">Check my answer</button>}
          {res?.right && res.right.some((r) => !r) && (
            <p className="text-sm text-app-ink-muted">Correct: {(Array.isArray(p.answer) ? p.answer : [p.answer]).map((a, i) => `${p.labels?.[i] ?? ""} ${a}`).join(" · ")}</p>
          )}
        </div>
      )}

      {p.type === "self" && !res && (
        <p className="text-sm text-app-ink-muted">Write your answer on paper first. Then open the solution and grade yourself honestly.</p>
      )}

      <div className="flex flex-wrap gap-2 text-sm">
        {p.hint && <button onClick={() => setHint((h) => !h)} className="inline-flex items-center gap-1 rounded-full border border-app-border px-3 py-1.5 text-app-ink-muted hover:text-app-ink"><Lightbulb className="h-3.5 w-3.5" /> {hint ? "Hide hint" : "Need a hint?"}</button>}
        <button onClick={() => setSol((s) => !s)} className="inline-flex items-center gap-1 rounded-full border border-app-border px-3 py-1.5 text-app-ink-muted hover:text-app-ink"><ChevronDown className={cn("h-3.5 w-3.5 transition-transform", sol && "rotate-180")} /> {sol ? "Hide worked solution" : "Worked solution"}</button>
        {done && <button onClick={reset} className="rounded-full border border-app-border px-3 py-1.5 text-app-ink-muted hover:text-app-ink">Try again</button>}
      </div>
      {hint && p.hint && <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:bg-amber-900/20 dark:text-amber-100"><Inline text={p.hint} /></p>}
      {sol && (
        <div className="space-y-3 rounded-xl bg-[color-mix(in_srgb,var(--lc)_6%,transparent)] p-3">
          <Steps steps={p.solution} />
          {p.type === "self" && !res && (
            <div className="flex flex-wrap items-center gap-2 border-t border-app-border pt-3 text-sm">
              <span className="text-app-ink-muted">How did yours compare?</span>
              <button onClick={() => self(10)} className="rounded-full border border-emerald-300 px-3 py-1.5 font-semibold text-emerald-700">Got it</button>
              <button onClick={() => self(5)} className="rounded-full border border-amber-300 px-3 py-1.5 font-semibold text-amber-700">Partly</button>
              <button onClick={() => self(0)} className="rounded-full border border-red-300 px-3 py-1.5 font-semibold text-red-600">Missed</button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

