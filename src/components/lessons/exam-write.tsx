"use client";

import * as React from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { Figure, TI } from "@/components/tutor/answer";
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

/** One question per step of the exam answer: definition, each section, each reaction, each diagram, each table. */
function stepPrompt(it: RubricItem): { q: string; a: string } {
  const t = it.t;
  if (it.k === "def") return { q: "How do you open the answer? Write the first line (definition / what it is).", a: t };
  if (it.k === "head") return { q: `Write the part "${t}". What goes in it?`, a: `Section: ${t}. Check the exam answer above for its points.` };
  if (it.k === "eq") { const m = t.match(/^(.*?)\s→\s(.*)$/); return m ? { q: `Complete the reaction: ${m[1]} → ?`, a: m[2] } : { q: `Write this equation: ${t.split("=")[0].trim()} = ?`, a: t }; }
  if (it.k === "fig") return { q: `Draw it: ${t.replace(/^Diagram: /, "")}.`, a: "Compare with the figure above and tick the labels you got." };
  if (it.k === "table") return { q: "Write the comparison table from memory (headings first).", a: t.replace(/^Table: /, "") };
  if (it.k === "final") return { q: "What is the final answer (with units)?", a: t };
  return { q: "Recall this point.", a: t };
}

function StepRow({ q, it, n }: { q: TutorQ; it: RubricItem; n: number }) {
  const [open, setOpen] = React.useState(false);
  const [mark, setMark] = React.useState<"got" | "miss" | null>(null);
  const p = stepPrompt(it);
  const set = (m: "got" | "miss") => { setMark(m); markQuiz(q.id, `step:${it.id}`, it.t, it.k, m); };
  return (
    <li className={cn("les-step", mark === "got" && "is-got", mark === "miss" && "is-miss")}>
      <span className="rd-stepn">{n}</span>
      <div className="min-w-0 flex-1 space-y-1.5">
        <p className="font-semibold"><TI text={p.q} noBlur /></p>
        {!open ? <button type="button" className="rd-pill" onClick={() => setOpen(true)}>Write it, then check</button> : (
          <>
            <p className="rd-soft px-3 py-2"><TI text={p.a} noBlur /></p>
            {!mark && <div className="flex gap-2"><button type="button" className="rd-pill is-good" onClick={() => set("got")}>I had it</button><button type="button" className="rd-pill is-bad" onClick={() => set("miss")}>Missed</button></div>}
          </>
        )}
      </div>
    </li>
  );
}

export function ExamWrite({ qs, className }: { qs: TutorQ[]; className?: string }) {
  useTutor(); // keep in sync with tutor progress
  if (!qs.length) return null;
  return (
    <section id="exam" className={cn("scroll-mt-28 space-y-6", className)}>
      <div>
        <p role="heading" aria-level={2} className="rd-h">Write it in the exam</p>
        <p className="rd-muted mt-1 text-[0.93em]">For each slip question: where the marks come from, the diagrams to draw, then one question for every step of the answer. Misses go to your Chemistry Tutor morning sheet.</p>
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
            <Link href={`/tutor/${q.id}`} className="rd-pill">Full answer and timed recall in Chemistry Tutor →</Link>
          </div>
        );
      })}
    </section>
  );
}
