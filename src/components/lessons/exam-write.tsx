"use client";

import * as React from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { AnswerView, Figure, TI } from "@/components/tutor/answer";
import { MarkMap } from "@/components/tutor/stages";
import { SectionCheck, buildSectionChecks, type CheckItem } from "@/components/lessons/section-check";
import { AnswerFrame } from "@/components/lessons/answer-frame";
import { SectionChecklist, SkeletonDrill, TypeBadge } from "@/components/lessons/structure";
import { LESSONS, recordAttempt, recordRecall } from "@/lib/lessons/store";
import { edcLabel, edcQ } from "@/lib/tutor/edc";
import { RubricItem, TQS, TutorQ, markLabel, markQuiz, qLabel, useTutor } from "@/lib/tutor/store";

/** Tutor questions this lesson prepares (Chemistry lessons map "SAQ 1" / "LAQ 3" in a unit to the slip). */
export function lessonExamQs(subject: string, unit: number, qbank: string[]): TutorQ[] {
  if (subject === "EC104ES") return qbank.map((x) => edcQ(unit, x)).filter(Boolean) as TutorQ[];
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

/** Count a self-checked big answer as an attempt on the lesson's practice item, so the Q-bank and tracker update. */
function gradeInQbank(q: TutorQ, score: number) {
  if (q.id.startsWith("edc-")) {
    const label = edcLabel(q);
    const l = LESSONS.find((x) => x.subject === "EC104ES" && x.unit === q.unit && x.qbank.includes(label));
    if (!l) return;
    recordRecall(l.id, q.id, score);
    const p = l.practice.find((x) => x.qno === label);
    if (p) recordAttempt(l.id, p, score);
    return;
  }
  const qno = `${q.kind === "saq" ? "SAQ" : "LAQ"} ${q.no}`;
  for (const l of LESSONS) {
    if (l.subject !== "CH102BS" || l.unit !== q.unit) continue;
    const p = l.practice.find((x) => x.qno === qno && (x.rung === "saq" || x.rung === "exam"));
    if (p) { recordAttempt(l.id, p, score); return; }
  }
}

type QState = { m: Record<string, "got" | "miss" | "part">; big?: boolean };
const STATE_KEY = "vc_examwrite_v3";
function useQState() {
  const [st, setSt] = React.useState<Record<string, QState>>({});
  React.useEffect(() => { try { setSt(JSON.parse(localStorage.getItem(STATE_KEY) || "{}")); } catch { /* ignore */ } }, []);
  const update = (id: string, f: (s: QState) => QState) => setSt((all) => {
    const n = { ...all, [id]: f(all[id] ?? { m: {} }) };
    try { localStorage.setItem(STATE_KEY, JSON.stringify(n)); } catch { /* ignore */ }
    return n;
  });
  return [st, update] as const;
}

/** Bold terms in an answer piece: the words examiners look for. */
function keywordsOf(body: string) {
  return Array.from(new Set([...body.matchAll(/\*\*([^*]{2,40})\*\*/g)].map((m) => m[1].replace(/:$/, "")).filter((t) => !/^(Circuit|Operation|Types|Working|Advantages|Disadvantages|Construction)$/i.test(t)))).slice(0, 8);
}

/** "Calgon dissolves in the boiler water. What does it break into?" → "Calgon dissolves in the boiler water." */
function leadOf(sp?: string) {
  if (!sp) return "";
  const keep = sp.split(/(?<=[.?!])\s+/).filter((x) => !x.trim().endsWith("?") && !/^(write|add|now write|simplify|find|put|now put|complete|minus)\b/i.test(x.trim()));
  return keep.join(" ").trim();
}

/** Put a plain "what's happening" line before every reaction, so each equation is explained, not just shown. */
function withLeads(body: string, q: TutorQ) {
  const leads = new Map(q.rubric.filter((r) => r.k === "eq").map((r) => [r.t.replace(/\s+/g, " ").trim(), leadOf(r.sp)]));
  return body.split("\n").map((l) => {
    if (!l.startsWith("= ")) return l;
    const lead = leads.get(l.slice(2).replace(/\s+/g, " ").trim());
    return lead ? `**What happens:** ${lead}\n${l}` : l;
  }).join("\n");
}

/** A proper lesson for one slip question: the idea, then the content part by part with a small test after each, then the big question. */
function QLesson({ q, st, update }: { q: TutorQ; st: QState; update: (f: (s: QState) => QState) => void }) {
  const story = !!q.lesson?.length;
  const pieces = React.useMemo(() => {
    const main = q.lesson?.length ? q.lesson : piecesOf(q.answer);
    const extra = q.extLesson?.length
      ? q.extLesson.map((p) => ({ h: `For 10 marks · ${p.h}`, body: p.body }))
      : q.ext ? piecesOf(q.ext).map((p) => ({ h: `For 10 marks · ${p.h || "extra points"}`, body: p.body })) : [];
    return [...main, ...extra];
  }, [q]);
  const firstExtra = q.lesson?.length ? q.lesson.length : piecesOf(q.answer).length;
  const checks = React.useMemo(() => pieces.map((p) => { const cs = buildSectionChecks(p.body, p.h).filter((c) => !/(^|\s)T:/.test(c.answer) && !c.prompt.startsWith("_____")); return q.id.startsWith("edc-") ? [recallCheck(p.h, p.body)] : cs; }), [pieces, q.id]);
  const [showAns, setShowAns] = React.useState(false);
  const done = (i: number) => checks[i].length ? checks[i].every((_, j) => st.m[`${i}-${j}`]) : !!st.m[`${i}-ok`];
  const open = (() => { let i = 0; while (i < pieces.length && done(i)) i++; return i; })();
  const mark = (k: string, v: "got" | "miss" | "part") => update((s) => ({ ...s, m: { ...s.m, [k]: v } }));
  const eqs = q.rubric.filter((r) => r.k === "eq" && r.sp);
  const figs = figsOf(q);
  return (
    <div className="space-y-6">
      <ol className="les-map" aria-label="Lesson map">
        {pieces.map((p, i) => (
          <li key={i} className={cn("les-map-chip", i < open && "is-done", i === open && "is-now", i >= firstExtra && "is-ten")}>
            <span>{i < open ? "✓" : i + 1}</span>{p.h.replace(/^For 10 marks · /, "").replace(/^\d+\.\s*/, "").replace(/\*\*/g, "").slice(0, 34) || (i === 0 ? "What it is" : "More")}
          </li>
        ))}
        <li className={cn("les-map-chip is-big", open >= pieces.length && "is-now")}><span>★</span>Big question</li>
      </ol>
      {!story && q.chunks.length > 0 && (
        <div className="space-y-3">
          <p className="rd-h2">The idea first</p>
          {q.chunks.map((c, i) => (
            <div key={i} className="space-y-1">
              <p className="font-semibold"><TI text={c.t} noBlur /></p>
              <p><TI text={c.simple} noBlur /></p>
              {c.why && <p className="rd-muted"><b>Why:</b> <TI text={c.why} noBlur /></p>}
              {c.ex && <p className="rd-muted"><b>For example:</b> <TI text={c.ex} noBlur /></p>}
            </div>
          ))}
        </div>
      )}
      {pieces.slice(0, Math.min(open + 1, pieces.length)).map((p, i) => (
        <div key={i} className="space-y-3">
          {q.ext && i === firstExtra && <p className="les-tenbar">Extra for a 10-mark essay: learn these too, so a full-question LAQ doesn&apos;t catch you out.</p>}
          <p className="rd-h2 les-sech"><span className={cn("les-secno", i >= firstExtra && "is-ten")}>{i + 1}</span><TI text={p.h ? p.h.replace(/^\d+\.\s*/, "") : i === 0 ? "What it is" : "More on this"} noBlur /></p>
          {q.notes?.[p.h] && <p className="les-note"><b>In the exam:</b> <TI text={q.notes[p.h]} noBlur /></p>}
          {q.notes && keywordsOf(p.body).length > 0 && <p className="les-keys"><span className="rd-label">Keywords</span>{keywordsOf(p.body).map((k) => <span key={k} className="les-key"><TI text={k} noBlur /></span>)}</p>}
          <AnswerView text={story || i >= firstExtra ? p.body : withLeads(p.h ? p.body.replace(new RegExp("^\\*\\*" + p.h.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ":\\*\\*\\s*"), "") : p.body, q)} labels={q.labels} />
          {checks[i].length > 0
            ? <SectionCheck items={checks[i]} marks={Object.fromEntries(checks[i].map((_, j) => [j, st.m[`${i}-${j}`] as "got" | "miss" | undefined]))} onMark={(j, m) => mark(`${i}-${j}`, m)} />
            : !done(i) && <button type="button" className="rd-pill" onClick={() => mark(`${i}-ok`, "got")}>Got it, keep reading</button>}
        </div>
      ))}
      {open < pieces.length && <p className="les-lockbox">Answer the test above to keep reading.</p>}

      {open >= pieces.length && (
        <div className="les-big space-y-5 p-5">
          <div>
            <p className="rd-label">Now the big question · {q.marks} marks{q.ext ? " (or 10 as an essay)" : ""}</p>
            <p className="mt-1 text-[1.1em] font-semibold"><TI text={q.q} noBlur /></p>
          </div>

          <div className="big-step">
            <p className="big-step-h"><span>1</span>Plan the skeleton</p>
            <SkeletonDrill q={q} done={st.m["drill"] === "got"} onDone={() => mark("drill", "got")} />
            {st.m["drill"] === "got" && <TypeBadge q={q} />}
          </div>

          <div className="big-step">
            <p className="big-step-h"><span>2</span>Write it on paper</p>
            <p className="rd-muted">Scroll the lesson out of sight. Write the whole answer by yourself{figs.length ? ", with the diagram" : ""}, about {q.kind === "saq" ? "1–2 minutes" : "4–5 minutes"}. Use the mark map so no part is missed.</p>
            <MarkMap q={q} />
            <AnswerFrame q={q} />
            {!showAns && <button type="button" className="rd-primary" onClick={() => setShowAns(true)}>I&apos;ve written it. Check myself</button>}
          </div>

          {showAns && (
            <div className="big-step">
              <p className="big-step-h"><span>3</span>Check yourself</p>
              {eqs.length > 0 && (
                <details className="les-rung" open>
                  <summary className="font-semibold">The reactions: did you write each one right?</summary>
                  <ol className="mt-2 grid gap-2">{eqs.map((it, i) => <StepRow key={it.id} q={q} it={it} n={i + 1} />)}</ol>
                </details>
              )}
              <SectionChecklist q={q} marks={st.m as Record<string, "got" | "miss" | "part" | undefined>} onMark={(k, m) => mark(k, m)} onScore={(sc) => gradeInQbank(q, sc)} />
              <details className="les-rung"><summary className="font-semibold">See the whole model answer</summary><div className="mt-2 space-y-3"><AnswerView text={q.answer} labels={q.labels} onLabel={(f, l, g) => markLabel(q.id, f, l, g ? "got" : "miss")} />{q.ext && <><p className="rd-label">For 10 marks, also</p><AnswerView text={q.ext} labels={q.labels} /></>}</div></details>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function ExamWrite({ qs, className }: { qs: TutorQ[]; className?: string }) {
  useTutor();
  const [st, update] = useQState();
  if (!qs.length) return null;
  const finished = (id: string) => Object.keys(st[id]?.m ?? {}).some((k) => k.startsWith("sec-"));
  const firstOpen = qs.findIndex((q) => !finished(q.id));
  return (
    <section id="exam" className={cn("scroll-mt-28 space-y-4", className)}>
      {qs.map((q, i) => (
        <details key={q.id} className="les-q les-qfold" data-unit={q.unit} open={qs.length === 1 || i === (firstOpen < 0 ? 0 : firstOpen)}>
          <summary className="les-qsum">
            <span className="rd-label">{qLabel(q)} · {q.marks} marks{q.est ? ` · about ${q.est.learn + q.est.ten} min` : ""}{finished(q.id) ? " · ✓ checked" : ""}</span>
            <span className="rd-h block"><TI text={q.q} noBlur /></span>
          </summary>
          <div className="mt-4 space-y-5">
            {q.est && <p className="les-est">⏱ About {q.est.learn} min for the {q.marks}-mark answer{q.est.ten ? ` + ${q.est.ten} min for the 10-mark part` : ""}.</p>}
            <QLesson q={q} st={st[q.id] ?? { m: {} }} update={(f) => update(q.id, f)} />
          </div>
        </details>
      ))}
    </section>
  );
}

/** EDC: one active-recall check per answer section — write it from memory, then compare with its key lines. */
function recallCheck(h: string, body: string): CheckItem {
  const lines = body.split("\n").map((l) => l.trim()).filter(Boolean);
  const eqs = lines.filter((l) => /^[=!] /.test(l)).map((l) => l.slice(2));
  const bold = Array.from(new Set(Array.from(body.matchAll(/\*\*([^*]+)\*\*/g)).map((m) => m[1].replace(/[.:]$/, "")))).slice(0, 8);
  const figs = lines.filter((l) => l.startsWith("FIG:")).map((l) => "Diagram: " + (l.split("|")[1] ?? "draw it"));
  const key = [...eqs, ...figs, ...(bold.length ? ["Key words: " + bold.join(", ")] : [])];
  const what = eqs.length ? `every step and equation (${eqs.length})` : figs.length ? "the diagram with its labels and the points under it" : "every point";
  return { kind: "reveal", hint: "Write it from memory", prompt: `Cover this part. On paper, write "${h || "the opening"}": ${what}. Then reveal and compare.`, answer: (key.length ? key : lines.slice(0, 4)).join("\n") };
}
