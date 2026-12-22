"use client";

import * as React from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { AnswerView, Figure, TI } from "@/components/tutor/answer";
import { MarkMap } from "@/components/tutor/stages";
import { SectionCheck, buildSectionChecks } from "@/components/lessons/section-check";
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

/** Split the exam answer into small teachable pieces (a heading or label starts a new piece; max ~4 lines). */
function piecesOf(text: string): { h: string; body: string }[] {
  const out: { h: string; lines: string[] }[] = [];
  let cur = null as { h: string; lines: string[] } | null;
  const textLines = (l: string) => l.trim() && !l.startsWith("FIG:");
  for (const raw of text.split("\n")) {
    const l = raw.trimEnd();
    if (!l.trim()) continue;
    const head = l.match(/^##\s*(.+)$/)?.[1] ?? l.match(/^\*\*([^*]+):\*\*\s*$/)?.[1];
    const label = !head ? l.match(/^\*\*([^*]{2,60}):\*\*/)?.[1] : undefined;
    if (head || label || !cur || (cur.lines.filter(textLines).length >= 4 && !l.startsWith("FIG:") && !l.startsWith("T:"))) {
      const prevH: string = cur ? cur.h : "";
      cur = { h: head ?? label ?? prevH, lines: head ? [] : [l] };
      out.push(cur);
    } else cur.lines.push(l);
  }
  return out.filter((p) => p.lines.length).map((p) => ({ h: p.h, body: p.lines.join("\n") }));
}

type LadderState = { m: Record<string, "got" | "miss">; lvl: number };
const LADDER_KEY = "vc_examwrite_v2";
function useLadder() {
  const [st, setSt] = React.useState<Record<string, LadderState>>({});
  React.useEffect(() => { try { setSt(JSON.parse(localStorage.getItem(LADDER_KEY) || "{}")); } catch { /* ignore */ } }, []);
  const update = (id: string, f: (s: LadderState) => LadderState) => setSt((all) => {
    const n = { ...all, [id]: f(all[id] ?? { m: {}, lvl: 1 }) };
    try { localStorage.setItem(LADDER_KEY, JSON.stringify(n)); } catch { /* ignore */ }
    return n;
  });
  return [st, update] as const;
}

const LEVELS = ["", "Level 1 · Learn it piece by piece", "Level 2 · Build it up from memory", "Level 3 · Exam level: write the whole answer"];

/** Basic → advanced ladder for one slip question. */
function Ladder({ q, st, update }: { q: TutorQ; st: LadderState; update: (f: (s: LadderState) => LadderState) => void }) {
  const pieces = React.useMemo(() => piecesOf(q.answer), [q]);
  const checks = React.useMemo(() => pieces.map((p) => buildSectionChecks(p.body, p.h)), [pieces]);
  const [showFull, setShowFull] = React.useState(false);
  const pieceDone = (i: number) => checks[i].length ? checks[i].every((_, j) => st.m[`${i}-${j}`]) : !!st.m[`${i}-ok`];
  const openUpTo = (() => { let i = 0; while (i < pieces.length && pieceDone(i)) i++; return i; })();
  const allLearnt = openUpTo >= pieces.length;
  const right = Object.values(st.m).filter((x) => x === "got").length, tot = Object.keys(st.m).length;
  const mark = (k: string, v: "got" | "miss") => update((s) => ({ ...s, m: { ...s.m, [k]: v } }));
  const figs = figsOf(q);
  return (
    <div className="space-y-4">
      <div className="les-ladder" aria-label="Your level">
        {[1, 2, 3].map((l) => (
          <button key={l} type="button" disabled={l > 1 && !allLearnt} onClick={() => update((s) => ({ ...s, lvl: l }))} className={cn("les-ladder-step", st.lvl === l && "is-on", l < st.lvl && "is-done")}>
            <span>{l}</span>{["", "Learn", "Build up", "Exam"][l]}
          </button>
        ))}
        {tot > 0 && <span className="rd-muted ml-auto text-[12px] tabular-nums">{right}/{tot} right</span>}
      </div>
      <p className="rd-label">{LEVELS[st.lvl]}</p>

      {st.lvl === 1 && (
        <div className="space-y-4">
          {q.chunks.length > 0 && (
            <div className="space-y-2">
              {q.chunks.map((c, i) => (
                <div key={i} className="rd-soft space-y-1 px-4 py-3">
                  <p className="font-semibold"><TI text={c.t} noBlur /></p>
                  <p><TI text={c.simple} noBlur /></p>
                  {c.why && <p className="rd-muted text-[0.95em]"><b>Why:</b> <TI text={c.why} noBlur /></p>}
                </div>
              ))}
            </div>
          )}
          {pieces.slice(0, Math.min(openUpTo + 1, pieces.length)).map((p, i) => (
            <div key={i} className="space-y-2">
              <div className="les-answer px-4 py-3">
                <p className="rd-muted text-[12px]">Piece {i + 1} of {pieces.length}{p.h ? ` · ${p.h.replace(/\*\*/g, "")}` : ""}</p>
                <AnswerView text={p.body} labels={q.labels} />
              </div>
              {checks[i].length > 0
                ? <SectionCheck items={checks[i]} marks={Object.fromEntries(checks[i].map((_, j) => [j, st.m[`${i}-${j}`]]))} onMark={(j, m) => mark(`${i}-${j}`, m)} />
                : !pieceDone(i) && <button type="button" className="rd-pill" onClick={() => mark(`${i}-ok`, "got")}>Read it, next piece</button>}
            </div>
          ))}
          {allLearnt && <button type="button" className="rd-primary" onClick={() => update((s) => ({ ...s, lvl: 2 }))}>All pieces learnt. Level 2: build it up →</button>}
        </div>
      )}

      {st.lvl === 2 && (
        <div className="space-y-3">
          <p className="rd-muted text-[0.93em]">The answer is hidden now. Each step asks one part of it, in the order you write it.</p>
          <ol className="grid gap-2">{q.rubric.map((it, i) => <StepRow key={it.id} q={q} it={it} n={i + 1} />)}</ol>
          <button type="button" className="rd-primary" onClick={() => update((s) => ({ ...s, lvl: 3 }))}>Level 3: write the whole answer →</button>
        </div>
      )}

      {st.lvl === 3 && (
        <div className="space-y-4">
          <p className="font-semibold">Close everything. On paper, write the full answer to: <TI text={q.q} noBlur /></p>
          <p className="rd-muted text-[0.93em]">Aim for about {q.kind === "saq" ? "1 minute" : "4 minutes"}. Use the mark map so you don't miss a part.</p>
          <MarkMap q={q} />
          {figs.length > 0 && (
            <div className="space-y-2">
              <p className="rd-label">Draw from memory, then check</p>
              {showFull && figs.map((f, i) => <Figure key={i} files={f.files} cap={f.cap} labels={f.labels} onLabel={(l, g) => markLabel(q.id, f.files[0], l, g ? "got" : "miss")} />)}
            </div>
          )}
          {!showFull
            ? <button type="button" className="rd-primary" onClick={() => setShowFull(true)}>I&apos;ve written it. Show the full answer</button>
            : <div className="les-answer px-4 py-3"><AnswerView text={q.answer} labels={q.labels} /></div>}
          {showFull && q.ext && (
            <details className="les-rung"><summary className="font-semibold">If it comes for 10 marks, also write</summary><div className="mt-2"><AnswerView text={q.ext} labels={q.labels} /></div></details>
          )}
          <Link href={`/tutor/${q.id}#recall`} className="rd-pill">Timed recall with marking in Chemistry Tutor →</Link>
        </div>
      )}
    </div>
  );
}

export function ExamWrite({ qs, className }: { qs: TutorQ[]; className?: string }) {
  useTutor(); // keep in sync with tutor progress
  const [st, update] = useLadder();
  if (!qs.length) return null;
  return (
    <section id="exam" className={cn("scroll-mt-28 space-y-6", className)}>
      <div>
        <p role="heading" aria-level={2} className="rd-h">Learn and write your slip questions</p>
        <p className="rd-muted mt-1 text-[0.93em]">Each question goes basic to advanced: learn it in small pieces with a quick test after each, then build it up step by step from memory, then write the whole answer like the exam.</p>
      </div>
      {qs.map((q) => (
        <div key={q.id} className="les-exam space-y-4 p-5 sm:p-6">
          <div>
            <p className="rd-label">{qLabel(q)} · {q.marks} marks</p>
            <p className="font-semibold mt-1"><TI text={q.q} noBlur /></p>
          </div>
          <Ladder q={q} st={st[q.id] ?? { m: {}, lvl: 1 }} update={(f) => update(q.id, f)} />
        </div>
      ))}
    </section>
  );
}
