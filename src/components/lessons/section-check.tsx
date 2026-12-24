"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { Inline } from "@/components/lessons/rich";

/**
 * "Test your knowledge" after every section. Items are built from the section itself:
 * a reaction or arrow line (recall the right side), a bold key term (fill the blank),
 * a number with its unit, or a list (recall the points). Short answers are typed and
 * checked; long ones are revealed and self-marked.
 */
export type CheckItem = { kind: "type" | "reveal" | "mcq"; prompt: string; answer: string; hint: string; options?: string[]; whys?: string[]; correct?: number };

const SUB: Record<string, string> = { "₀": "0", "₁": "1", "₂": "2", "₃": "3", "₄": "4", "₅": "5", "₆": "6", "₇": "7", "₈": "8", "₉": "9", "⁰": "0", "¹": "1", "²": "2", "³": "3", "⁴": "4", "⁵": "5", "⁶": "6", "⁷": "7", "⁸": "8", "⁹": "9", "⁺": "+", "⁻": "-" };
export function norm(s: string) {
  return s.replace(/[₀-₉⁰-⁹⁺⁻]/g, (c) => SUB[c] ?? c).replace(/\*\*|_\{|\^\{|\}|`/g, "").replace(/[−–]/g, "-").toLowerCase().replace(/[\s.,;:'"()]/g, "");
}
function lev(a: string, b: string) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}
export function matches(given: string, answer: string) {
  const g = norm(given), a = norm(answer);
  if (!g) return false;
  if (g === a) return true;
  if (a.length >= 6 && lev(g, a) <= 1) return true;
  return a.length >= 4 && g.length >= a.length && g.includes(a);
}

const NUM = /(\d[\d.,]*(?:\s?[–-]\s?\d[\d.,]*)?\s?(?:ppm|°C|˚C|kcal\/kg|kJ\/kg|nm|mV|V|atm|%|hours|mA|kΩ|Ω|Hz|microns))/;
/** Drops checks that blank part of an equation or table, and repeats of the same sentence. */
export function cleanChecks(cs: CheckItem[]): CheckItem[] {
  const seen = new Set<string>();
  return cs.filter((c) => {
    const p = c.prompt.trim();
    if (/(^|\s)T:/.test(c.answer) || p.startsWith("_____") || p.startsWith("= ") || p.startsWith("! ") || p.includes("FIG:") || /_____[_{^]|[_^]\{[^}]*_____/.test(p)) return false;
    const k = p.replace(/_____/g, "").replace(/\s+/g, " ");
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

export function buildSectionChecks(body: string, heading: string): CheckItem[] {
  const out: CheckItem[] = [];
  const text = body.replace(/```[\s\S]*?```/g, "\n");
  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
  // 1. reactions / arrow lines
  for (const l of lines) {
    const m = l.replace(/^[-=]\s*/, "").match(/^(.{2,90}?)\s→\s(.{2,140})$/);
    if (m && !/[.?!]\s/.test(m[1])) {
      const right = m[2].split(/(?<=[^.\d])\.\s|\.$/)[0].replace(/\s*\(.*?\)\s*$/, "").trim();
      if (!right) continue;
      out.push({ kind: norm(right).length <= 22 ? "type" : "reveal", prompt: `${m[1]} → ?`, answer: right, hint: "Complete it" });
      break;
    }
  }
  // 2. a sentence with a bold key term
  const sentences = text.replace(/\n- /g, "\n").split(/(?<=[.!?])\s+|\n/).map((x) => x.trim()).filter((x) => x.length > 25 && x.length < 260);
  for (const sn of sentences) {
    if (sn.startsWith("|")) continue;
    const b = [...sn.matchAll(/(.?)\*\*([^*]{2,40})\*\*(.?)/g)].find((x) => {
      const before = x[1], after = x[3], term = x[2];
      if (/[A-Za-z]/.test(before) || /[A-Za-z]/.test(after)) return false; // bold inside a word
      if (after === ":" || /:$/.test(term)) return false; // a label, not a fact
      return sn.length - term.length > 25;
    });
    if (!b) continue;
    const blanked = sn.replace(/^- /, "").replace(`**${b[2]}**`, "_____").replace(/\*\*/g, "");
    if (norm(blanked).length < 12 || out.some((o) => o.answer === b[2])) continue;
    out.push({ kind: "type", prompt: blanked, answer: b[2].replace(/[.:]$/, ""), hint: "Fill the blank" });
    break;
  }
  // 3. a number with its unit
  if (out.length < 2) for (const sn of sentences) {
    const n = sn.match(NUM);
    if (!n || /→/.test(sn) || sn.startsWith("|")) continue;
    out.push({ kind: "type", prompt: sn.replace(/^- /, "").replace(n[1], "_____").replace(/\*\*/g, ""), answer: n[1], hint: "Recall the value (with unit)" });
    break;
  }
  // 4. a list of points
  if (out.length < 2) {
    const items = lines.filter((l) => l.startsWith("- ")).map((l) => l.slice(2));
    if (items.length >= 3) out.push({ kind: "reveal", prompt: `Say the ${items.length} points of "${heading}" without looking.`, answer: items.join("\n"), hint: "Recall the list" });
  }
  // 5. code
  if (out.length < 2 && /```/.test(body)) out.push({ kind: "reveal", prompt: `Write the code from "${heading}" on paper from memory.`, answer: (body.match(/```[a-z]*\n?([\s\S]*?)```/) ?? ["", ""])[1].trim(), hint: "Write it from memory" });
  // 6. fallback: explain the section
  if (!out.length) out.push({ kind: "reveal", prompt: `In one or two sentences, explain "${heading}" in your own words.`, answer: lines.slice(0, 3).join(" "), hint: "Explain it back" });
  return out.slice(0, 2);
}

export function SectionCheck({ items, marks, onMark }: { items: CheckItem[]; marks: Record<number, "got" | "miss" | undefined>; onMark: (i: number, m: "got" | "miss") => void }) {
  return (
    <div className="les-check" role="group" aria-label="Test your knowledge">
      <p className="les-check-h">Test your knowledge</p>
      {items.map((it, i) => <CheckRow key={i} it={it} mark={marks[i]} onMark={(m) => onMark(i, m)} />)}
    </div>
  );
}

function CheckRow({ it, mark, onMark }: { it: CheckItem; mark?: "got" | "miss"; onMark: (m: "got" | "miss") => void }) {
  if (it.kind === "mcq") return <McqRow it={it} mark={mark} onMark={onMark} />;
  return <TextRow it={it} mark={mark} onMark={onMark} />;
}

/** Multiple choice with a reason for every option: a wrong pick shows why it's wrong, then the right reasoning. */
function McqRow({ it, mark, onMark }: { it: CheckItem; mark?: "got" | "miss"; onMark: (m: "got" | "miss") => void }) {
  const [pick, setPick] = React.useState<number | null>(null);
  const opts = it.options ?? [];
  const c = it.correct ?? 0;
  const done = mark !== undefined || pick !== null;
  const why = (it.whys?.[c] ?? "").replace(/^Right\.\s*/, "");
  const choose = (j: number) => { if (done) return; setPick(j); onMark(j === c ? "got" : "miss"); };
  return (
    <div className="space-y-2">
      <p className="rd-label">{it.hint.split("||")[0]}</p>
      <p className="font-semibold"><Inline text={it.prompt} /></p>
      <HintBox hint={it.hint} />
      <div className="grid gap-1.5">{opts.map((o, j) => (
        <button key={j} type="button" disabled={done} onClick={() => choose(j)}
          className={cn("edc-opt text-left", done && j === c && "is-right", pick === j && j !== c && "is-wrong")}><Inline text={o} /></button>))}</div>
      {pick !== null && pick !== c && it.whys?.[pick] && <p className="text-[0.93em] text-[var(--r-bad)]">Not quite. <span className="rd-ink"><Inline text={it.whys[pick]} /></span></p>}
      {done && <p className="text-[0.93em] text-[var(--r-good)]">{(pick === null ? mark === "got" : pick === c) ? "Right. " : "The reasoning: "}<span className="rd-ink"><Inline text={why} /></span></p>}
      {mark === "miss" && <p className="rd-bad text-[14px] font-semibold">Marked missed. Read the reasoning, then move on.</p>}
    </div>
  );
}

function TextRow({ it, mark, onMark }: { it: CheckItem; mark?: "got" | "miss"; onMark: (m: "got" | "miss") => void }) {
  const [val, setVal] = React.useState("");
  const [shown, setShown] = React.useState(!!mark);
  const [wrong, setWrong] = React.useState(false);
  const check = () => {
    if (matches(val, it.answer)) { onMark("got"); setShown(true); setWrong(false); }
    else { setWrong(true); setShown(true); }
  };
  return (
    <div className="space-y-2">
      <p className="rd-label">{it.hint.split("||")[0]}</p>
      <p className="font-semibold"><Inline text={it.prompt} /></p>
      <HintBox hint={it.hint} />
      {it.kind === "type" && !mark && !shown && (
        <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); check(); }}>
          <input className="rd-input min-w-0 flex-1" value={val} onChange={(e) => setVal(e.target.value)} placeholder="Type your answer" aria-label="Your answer" />
          <button type="submit" className="rd-primary">Check</button>
          <button type="button" className="rd-pill" onClick={() => setShown(true)}>Show</button>
        </form>
      )}
      {it.kind === "reveal" && !mark && !shown && <button type="button" className="rd-pill" onClick={() => setShown(true)}>Think first, then reveal</button>}
      {shown && (
        <div className={cn("les-check-ans", mark === "got" && "is-got", mark === "miss" && "is-miss")}>
          {it.answer.split("\n").map((l, j) => <p key={j}><Inline text={l} /></p>)}
        </div>
      )}
      {shown && !mark && (
        <div className="flex flex-wrap items-center gap-2">
          {wrong && <span className="rd-bad text-[14px]">Not matching. Was yours the same idea?</span>}
          <button type="button" className="rd-pill is-good" onClick={() => onMark("got")}>I had it</button>
          <button type="button" className="rd-pill is-bad" onClick={() => onMark("miss")}>Missed</button>
        </div>
      )}
      {mark && <p className={cn("text-[14px] font-semibold", mark === "got" ? "rd-accent" : "rd-bad")}>{mark === "got" ? "Locked in." : "Marked missed. Read the section once more, then move on."}</p>}
    </div>
  );
}

/** "Stuck?" hint, hidden until you ask for it. Stored after "||" in the hint field. */
function HintBox({ hint }: { hint: string }) {
  const h = hint.split("||")[1];
  if (!h) return null;
  return (
    <details className="les-hint">
      <summary>💡 Need a hint?</summary>
      <p><Inline text={h.replace(/^Stuck\?\s*/, "")} /></p>
    </details>
  );
}
