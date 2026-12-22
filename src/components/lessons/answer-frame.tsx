"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { TI } from "@/components/tutor/answer";
import type { TutorQ } from "@/lib/tutor/store";

/** One part of the written answer: what to write, how to start the sentence, and the model line. */
type Part = { kind: "open" | "head" | "point" | "eq" | "fig" | "table" | "final" | "close"; title: string; starter?: string; model: string[] };

const plain = (s: string) => s.replace(/\*\*/g, "").replace(/_\{([^}]*)\}/g, "$1").replace(/\^\{([^}]*)\}/g, "$1");
function starterOf(s: string, n = 7) {
  const w = plain(s).replace(/^[-=]\s*/, "").split(/\s+/);
  return w.length <= n ? "" : w.slice(0, n).join(" ") + " …";
}

/** Turn an answer (in the tutor markup) into an ordered writing frame. */
function frameOf(text: string): Part[] {
  const out: Part[] = [];
  let cur: Part | null = null;
  const push = (p: Part) => { out.push(p); cur = p; };
  for (const raw of text.split("\n")) {
    const s = raw.trim();
    if (!s) continue;
    const head = s.match(/^##\s*(.+)$/)?.[1] ?? s.match(/^\*\*([^*]+):\*\*\s*$/)?.[1];
    if (head) { push({ kind: "head", title: plain(head).replace(/^\d+\.\s*/, ""), model: [] }); continue; }
    if (s.startsWith("FIG:")) { out.push({ kind: "fig", title: "Draw the diagram: " + (s.split("|")[1] ?? "").trim(), model: [] }); continue; }
    if (s.startsWith("T:")) {
      const last = out[out.length - 1];
      if (last?.kind === "table") last.model.push(s.slice(2).trim());
      else out.push({ kind: "table", title: "Comparison table", model: [s.slice(2).trim()] });
      continue;
    }
    if (s.startsWith("= ")) {
      const last = out[out.length - 1];
      if (last?.kind === "eq") last.model.push(s.slice(2));
      else out.push({ kind: "eq", title: "Reaction(s), each on its own line", model: [s.slice(2)] });
      continue;
    }
    if (s.startsWith("! ")) { out.push({ kind: "final", title: "Box the final answer", model: [s.slice(2)] }); continue; }
    if (!out.length) { push({ kind: "open", title: "Open with the definition / what it is", starter: starterOf(s), model: [s] }); continue; }
    const c = cur as Part | null;
    if (c && (c.kind === "head" || c.kind === "open" || c.kind === "point")) c.model.push(s.replace(/^-\s*/, "• "));
    else push({ kind: "point", title: "Explain", starter: starterOf(s), model: [s.replace(/^-\s*/, "• ")] });
  }
  for (const p of out) if (p.kind === "head" && !p.starter && p.model[0]) p.starter = starterOf(p.model[0]);
  return out;
}

const ICON: Record<Part["kind"], string> = { open: "✍️", head: "📌", point: "•", eq: "⚗️", fig: "✏️", table: "▦", final: "✅", close: "🏁" };

function PartRow({ p, n }: { p: Part; n: number }) {
  const [open, setOpen] = React.useState(false);
  return (
    <li className={cn("frm-part", `is-${p.kind}`)}>
      <span className="frm-n" aria-hidden>{n}</span>
      <div className="min-w-0 flex-1 space-y-1.5">
        <p className="font-semibold"><span aria-hidden>{ICON[p.kind]} </span>{p.kind === "head" ? <>Heading: <u><TI text={p.title} noBlur /></u></> : <TI text={p.title} noBlur />}</p>
        {p.starter && <p className="frm-starter">Start like this: <i><TI text={p.starter} noBlur /></i></p>}
        {p.model.length > 0 && (open
          ? <div className="frm-model">{p.model.map((m, i) => <p key={i}><TI text={m} noBlur /></p>)}</div>
          : <button type="button" className="rd-pill" onClick={() => setOpen(true)}>Show the model lines</button>)}
      </div>
    </li>
  );
}

const RULES_5 = [
  "Start with a one-line definition. Examiners look for it first.",
  "Use the question's own words as your headings, underlined.",
  "Points, not paragraphs: one fact per line.",
  "Every reaction on its own line, balanced, with conditions if any.",
  "Draw the diagram in pencil, big, with every label.",
  "Bold or underline key terms (the words in bold in your lesson).",
];
const RULES_10 = [
  "Introduction: definition + one line on why it matters.",
  "Principle / background before the process.",
  "Body: every 5-mark heading, in order, each with its points and reactions.",
  "Then the extra 10-mark headings (the 'For 10 marks' parts of your lesson).",
  "Diagram in the middle, near the part it explains, fully labelled.",
  "A comparison table if anything can be compared.",
  "Advantages / applications as numbered points.",
  "Close with a 1–2 line conclusion that answers the question directly.",
];

/** Teaches how to frame (phrase and order) the written answer for 5 and 10 marks. */
export function AnswerFrame({ q }: { q: TutorQ }) {
  const [mode, setMode] = React.useState<"5" | "10">("5");
  const main = React.useMemo(() => frameOf(q.answer), [q]);
  const extra = React.useMemo(() => (q.ext ? frameOf(q.ext).map((p) => (p.kind === "open" ? { ...p, kind: "point" as const, title: "Explain" } : p)) : []), [q]);
  const can10 = q.kind === "laq" && extra.length > 0;
  const parts: Part[] = mode === "10" && can10
    ? [...main, ...extra, { kind: "close", title: "Conclusion: 1–2 lines that answer the question directly", starter: "Hence, …  /  Thus, …", model: [] }]
    : main;
  return (
    <details className="frm">
      <summary className="frm-sum">📝 Stuck on how to phrase it? How to frame this answer {can10 ? "(5 or 10 marks)" : `(${q.marks} marks)`}</summary>
      <div className="mt-3 space-y-4">
        {can10 && (
          <div className="rd-seg" role="tablist" aria-label="Answer size">
            <button type="button" role="tab" aria-selected={mode === "5"} className={cn(mode === "5" && "is-on")} onClick={() => setMode("5")}>5-mark answer</button>
            <button type="button" role="tab" aria-selected={mode === "10"} className={cn(mode === "10" && "is-on")} onClick={() => setMode("10")}>10-mark essay</button>
          </div>
        )}
        <div className="frm-rules">
          <p className="font-semibold">{mode === "10" && can10 ? "A 10-mark essay is built like this" : "Rules that get the marks"}</p>
          <ul>{(mode === "10" && can10 ? RULES_10 : RULES_5).map((r, i) => <li key={i}>{r}</li>)}</ul>
          {mode === "10" && can10 && <p className="rd-muted text-[0.93em]">Length: about 2–2½ pages. Aim for {parts.filter((p) => p.kind === "head").length || 6}+ headings.</p>}
        </div>
        <p className="rd-label">Your answer, in this order</p>
        <ol className="grid gap-2">
          {parts.map((p, i) => (
            <React.Fragment key={i}>
              {mode === "10" && can10 && i === main.length && <li className="frm-divider">⬇ Extra parts that turn it into a 10-mark essay</li>}
              <PartRow p={p} n={i + 1} />
            </React.Fragment>
          ))}
        </ol>
        <p className="rd-muted text-[0.93em]">Try it: say each part out loud using the starter, then check with "Show the model lines". When the order feels natural, write the whole thing on paper below.</p>
      </div>
    </details>
  );
}
