"use client";

import * as React from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { AnswerView, Figure, TI } from "@/components/tutor/answer";
import { MarkMap } from "@/components/tutor/stages";
import { RubricItem, TQS, TutorQ, markLabel, markQuiz, qLabel, useTutor } from "@/lib/tutor/store";

/** Tutor questions this lesson prepares (Chemistry lessons map "SAQ 1" / "LAQ 3" in a unit to the slip). */
export function lessonExamQs(subject: string, unit: number, qbank: string[]): TutorQ[] {
  if (subject !== "CH102BS") return [];
  return qbank.map((x) => { const [k, n] = x.split(" "); return TQS.find((q) => q.id === `ch-${k === "SAQ" ? "s" : "l"}${unit}-${n}`); }).filter(Boolean) as TutorQ[];
}

function figsOf(q: TutorQ) {
  return (q.answer + "\n" + (q.ext ?? "")).split("\n").map((l) => l.trim()).filter((l) => l.startsWith("FIG:")).map((l) => {
    const [f, cap] = l.slice(4).split("|"); const files = f.split(",").map((x) => x.trim());
    return { files, cap: (cap ?? "").trim(), labels: files.flatMap((x) => q.labels[x] ?? []) };
  });
}

/** Lines written under a "## heading" in the answer, for "what goes in this part?" */
function underHead(q: TutorQ, head: string) {
  const lines = (q.answer + "\n" + (q.ext ?? "")).split("\n");
  const i = lines.findIndex((l) => l.replace(/^#+\s*/, "").replace(/\*\*/g, "").replace(/:$/, "").trim() === head.replace(/:$/, "").trim());
  if (i < 0) return "";
  const out: string[] = [];
  for (const l of lines.slice(i + 1)) { if (/^#|^\*\*[^*]+:\*\*\s*$/.test(l.trim())) break; if (l.trim() && !l.startsWith("FIG:")) out.push(l.replace(/^[-=]\s*/, "").replace(/^T:\s*/, "").trim()); }
  return out.join("\n");
}

/** One question per step: a "what happens if…" scenario for reactions, a real question for each point. */
function stepPrompt(q: TutorQ, it: RubricItem): { q: string; a: string; hint?: string } {
  const t = it.t;
  if (it.sp) return { q: it.sp, a: t, hint: it.hint };
  if (it.k === "head") { const body = underHead(q, t); return { q: `Next part of your answer: "${t}". What do you write here? Say it out loud first.`, a: body || t }; }
  if (it.k === "fig") return { q: `Draw it from memory: ${t.replace(/^Diagram: /, "")}. Label every part.`, a: "Compare with the figure above and tick the labels you got." };
  if (it.k === "table") return { q: "Write the comparison table from memory (headings first, then each row).", a: t.replace(/^Table: /, "") };
  if (it.k === "final") return { q: "What is the final answer (with units)?", a: t };
  if (it.k === "def") return { q: "How do you open the answer? Write the first line.", a: t };
  return { q: "What's this point?", a: t };
}

function StepRow({ q, it, n }: { q: TutorQ; it: RubricItem; n: number }) {
  const [open, setOpen] = React.useState(false);
  const [hint, setHint] = React.useState(false);
  const [mark, setMark] = React.useState<"got" | "miss" | null>(null);
  const p = stepPrompt(q, it);
  const set = (m: "got" | "miss") => { setMark(m); markQuiz(q.id, `step:${it.id}`, it.t, it.k, m); };
  return (
    <li className={cn("les-step", mark === "got" && "is-got", mark === "miss" && "is-miss")}>
      <span className="rd-stepn">{n}</span>
      <div className="min-w-0 flex-1 space-y-1.5">
        <p className="font-semibold"><TI text={p.q} noBlur /></p>
        {hint && p.hint && !open && <p className="rd-muted text-[0.92em]">Hint: <TI text={p.hint} noBlur /></p>}
        {!open ? (
          <div className="flex flex-wrap gap-2">
            <button type="button" className="rd-pill" onClick={() => setOpen(true)}>I&apos;ve written it, check</button>
            {p.hint && !hint && <button type="button" className="rd-pill" onClick={() => setHint(true)}>Hint</button>}
          </div>
        ) : (
          <>
            <p className="rd-soft whitespace-pre-line px-3 py-2"><TI text={p.a} noBlur /></p>
            {!mark && <div className="flex gap-2"><button type="button" className="rd-pill is-good" onClick={() => set("got")}>I had it</button><button type="button" className="rd-pill is-bad" onClick={() => set("miss")}>Missed</button></div>}
          </>
        )}
      </div>
    </li>
  );
}

const READ_KEY = "vc_examwrite_read";
function useRead() {
  const [read, setRead] = React.useState<Record<string, boolean>>({});
  React.useEffect(() => { try { setRead(JSON.parse(localStorage.getItem(READ_KEY) || "{}")); } catch { /* ignore */ } }, []);
  const set = (id: string, v: boolean) => setRead((r) => { const n = { ...r, [id]: v }; try { localStorage.setItem(READ_KEY, JSON.stringify(n)); } catch { /* ignore */ } return n; });
  return [read, set] as const;
}

/** Teach the whole answer before testing it: the idea in simple words, then the exact answer to write. */
function LearnFirst({ q }: { q: TutorQ }) {
  return (
    <div className="space-y-4">
      {q.chunks.length > 0 && (
        <div className="space-y-3">
          <p className="rd-label">1 · Understand it</p>
          {q.chunks.map((c, i) => (
            <div key={i} className="rd-soft space-y-1.5 px-4 py-3">
              <p className="font-semibold"><TI text={c.t} noBlur /></p>
              <p><TI text={c.simple} noBlur /></p>
              {c.why && <p className="rd-muted text-[0.95em]"><b>Why:</b> <TI text={c.why} noBlur /></p>}
              {c.ex && <p className="rd-muted text-[0.95em]"><b>Example:</b> <TI text={c.ex} noBlur /></p>}
            </div>
          ))}
        </div>
      )}
      <div className="space-y-2">
        <p className="rd-label">2 · The answer you write in the exam</p>
        <p className="rd-muted text-[0.93em]">Read it slowly. Every line here is something the steps below will ask you.</p>
        <div className="les-answer px-4 py-3"><AnswerView text={q.answer} labels={q.labels} /></div>
        {q.ext && (
          <details className="les-rung">
            <summary className="font-semibold">If it comes for 10 marks, also write</summary>
            <div className="mt-2"><AnswerView text={q.ext} labels={q.labels} /></div>
          </details>
        )}
      </div>
    </div>
  );
}

export function ExamWrite({ qs, className }: { qs: TutorQ[]; className?: string }) {
  useTutor(); // keep in sync with tutor progress
  const [read, setRead] = useRead();
  if (!qs.length) return null;
  return (
    <section id="exam" className={cn("scroll-mt-28 space-y-6", className)}>
      <div>
        <p role="heading" aria-level={2} className="rd-h">Write it in the exam</p>
        <p className="rd-muted mt-1 text-[0.93em]">For each slip question: first learn the whole answer, then close it and answer one question for every step. Misses go to your Chemistry Tutor morning sheet.</p>
      </div>
      {qs.map((q) => {
        const figs = figsOf(q);
        const steps = q.rubric;
        return (
          <div key={q.id} className="les-exam space-y-4 p-5 sm:p-6">
            <div>
              <p className="rd-label">{qLabel(q)} · {q.marks} marks</p>
              <p className="font-semibold mt-1"><TI text={q.q} noBlur /></p>
            </div>
            {!read[q.id] ? (
              <>
                <LearnFirst q={q} />
                <button type="button" className="rd-primary" onClick={() => setRead(q.id, true)}>I&apos;ve learnt it. Hide the answer and test me</button>
              </>
            ) : (
            <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="rd-label">3 · Now from memory</p>
              <button type="button" className="rd-pill" onClick={() => setRead(q.id, false)}>Show the lesson again</button>
            </div>
            <MarkMap q={q} />
            {figs.length > 0 && (
              <div className="space-y-2">
                <p className="rd-label">Diagram{figs.length > 1 ? "s" : ""} to draw (from your notes)</p>
                {figs.map((f, i) => <Figure key={i} files={f.files} cap={f.cap} labels={f.labels} onLabel={(l, g) => markLabel(q.id, f.files[0], l, g ? "got" : "miss")} />)}
              </div>
            )}
            <div className="space-y-2">
              <p className="rd-label">Step by step · {steps.length} steps to write</p>
              <ol className="grid gap-2">{steps.map((it, i) => <StepRow key={it.id} q={q} it={it} n={i + 1} />)}</ol>
            </div>
            </>
            )}
            <Link href={`/tutor/${q.id}`} className="rd-pill">Full answer and timed recall in Chemistry Tutor →</Link>
          </div>
        );
      })}
    </section>
  );
}
