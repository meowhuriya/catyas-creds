"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { AnswerView, TI } from "@/components/tutor/answer";
import { markQuiz, type TutorQ } from "@/lib/tutor/store";

/* ---------- Answer types and their skeletons ---------- */
export type QType = "process" | "device" | "technique" | "material" | "compare" | "factors" | "numerical" | "define" | "edevice" | "ederive" | "ebias" | "echar";

export const TYPES: Record<QType, { name: string; spot: string; five: string[]; hook: string }> = {
  process:   { name: "Process / method", spot: "explain the process, technique, mechanism, steps", five: ["Definition", "Principle", "Steps (numbered)", "Reactions", "Diagram", "Advantages"], hook: "Do Proper Steps, Reactions, Draw, Advantages" },
  device:    { name: "Device / cell / sensor", spot: "construction and working, with a diagram", five: ["Definition", "Construction", "Working", "Reactions", "Diagram", "Applications"], hook: "C-W-R-D-A: Construction, Working, Reactions, Diagram, Applications" },
  technique: { name: "Technique + applications", spot: "principle and applications of a spectroscopy or sensing method", five: ["Definition", "Principle", "How it works", "Diagram", "Applications"], hook: "Principle first, then how, then where it's used" },
  material:  { name: "Material / fuel", spot: "preparation, properties, applications", five: ["Definition", "Preparation (reaction)", "Properties", "Applications"], hook: "Make it, describe it, use it" },
  compare:   { name: "Compare / classify", spot: "differentiate, compare, classify", five: ["One line on each", "Table (4–5 rows)", "Examples", "Verdict"], hook: "Line, table, examples" },
  factors:   { name: "Factors / reasons / why", spot: "factors affecting, why does, justify, analyse", five: ["One-line answer", "Each factor/reason as a heading", "Example for each", "Final line"], hook: "Answer first, then each reason with an example" },
  numerical: { name: "Numerical", spot: "numbers are given", five: ["Given", "Formula", "Substitute", "Solve line by line", "Boxed answer + units", "What it means"], hook: "Given, Formula, Put, Solve, Box" },
  edevice:   { name: "Device: construction and working", spot: "explain the construction / structure and working, with neat diagrams", five: ["Definition", "Construction / structure", "Diagram + symbol", "Working (step by step)", "Characteristics", "Applications"], hook: "Say what it is, build it, draw it, run it, graph it, use it" },
  ederive:   { name: "Derivation", spot: "derive expressions for…", five: ["Output waveform / circuit", "Quantity 1: integral → boxed result", "Quantity 2: integral → boxed result", "Quantity 3: formula → boxed result", "Values to remember"], hook: "Write what you start from, one step per line, box each result" },
  ebias:     { name: "Bias circuit", spot: "explain the … bias method, with circuit and analysis", five: ["Circuit (drawn)", "KVL analysis", "Stability factor S", "Advantages / why it's stable", "Disadvantages or comparison"], hook: "Draw, KVL, S, then say why it's good or bad" },
  echar:     { name: "Characteristics", spot: "draw and explain input and output characteristics", five: ["Configuration + circuit", "Input characteristics (graph)", "Output characteristics (graph)", "Regions / resistances", "Use"], hook: "Circuit, input graph, output graph, regions" },
  define:    { name: "Define + explain", spot: "define, state, what is", five: ["Definition", "Explanation / terms", "Significance or example"], hook: "Say it, explain it, why it matters" },
};
export const BEA = [
  { k: "Before", t: "Introduction: why it matters + the basic idea it depends on" },
  { k: "Extra", t: "1–2 extra headings of related content (your lesson's 'For 10 marks' parts)" },
  { k: "After", t: "Comparison table or advantages/limitations + a 2-line conclusion" },
];

const TYPE_OF: Record<string, QType> = {
  "edc-l1-1": "echar", "edc-l1-2": "edevice", "edc-l1-3": "compare", "edc-l1-4": "ederive", "edc-l1-5": "factors", "edc-l1-6": "ederive", "edc-l1-7": "edevice", "edc-l1-8": "edevice",
  "edc-l2-1": "edevice", "edc-l2-2": "echar", "edc-l2-3": "echar", "edc-l2-4": "compare", "edc-l2-5": "echar", "edc-l2-6": "edevice", "edc-l2-7": "ederive", "edc-l2-8": "edevice",
  "edc-l3-1": "factors", "edc-l3-2": "define", "edc-l3-3": "ebias", "edc-l3-4": "ebias", "edc-l3-5": "ebias", "edc-l3-6": "define", "edc-l3-7": "ederive", "edc-l3-8": "ebias",
  "edc-l4-1": "echar", "edc-l4-2": "edevice", "edc-l4-3": "edevice", "edc-l4-4": "edevice", "edc-l4-5": "edevice", "edc-l4-6": "edevice", "edc-l4-7": "edevice",
  "edc-l5-1": "edevice", "edc-l5-2": "edevice", "edc-l5-3": "compare", "edc-l5-4": "edevice", "edc-l5-5": "compare", "edc-l5-6": "edevice", "edc-l5-7": "edevice", "edc-l5-8": "edevice",
  "ch-s1-1": "factors", "ch-s1-2": "define", "ch-l1-1": "process", "ch-l1-2": "process", "ch-l1-3": "numerical", "ch-l1-4": "process", "ch-l1-5": "process", "ch-l1-6": "factors",
  "ch-s2-2": "factors", "ch-s2-3": "define", "ch-l2-1": "numerical", "ch-l2-2": "factors", "ch-l2-3": "device", "ch-l2-4": "compare", "ch-l2-5": "device",
  "ch-s3-1": "compare", "ch-s3-2": "compare", "ch-l3-1": "device", "ch-l3-2": "device", "ch-l3-3": "process", "ch-l3-4": "process", "ch-l3-5": "material",
  "ch-s4-2": "material", "ch-s4-3": "compare", "ch-l4-1": "material", "ch-l4-2": "process", "ch-l4-3": "compare", "ch-l4-4": "process", "ch-l4-5": "material", "ch-l4-6": "compare",
  "ch-s5-2": "define", "ch-s5-3": "define", "ch-l5-1": "device", "ch-l5-2": "technique", "ch-l5-3": "technique", "ch-l5-4": "technique", "ch-l5-5": "device",
};
export const typeOf = (q: TutorQ): QType => TYPE_OF[q.id] ?? (q.kind === "saq" ? "define" : "process");

/** Badge + skeleton chips, with a 5 → 10 toggle for long answers. */
export function TypeBadge({ q }: { q: TutorQ }) {
  const t = TYPES[typeOf(q)];
  const [ten, setTen] = React.useState(false);
  const can10 = q.kind === "laq" && !!q.ext;
  return (
    <div className="str-box space-y-2">
      <p className="flex flex-wrap items-center gap-2">
        <span className="str-badge">{t.name}</span>
        <span className="rd-muted text-[0.9em]">Spot it: “{t.spot}”</span>
        {can10 && <button type="button" className={cn("rd-pill ml-auto", ten && "is-on")} onClick={() => setTen((x) => !x)}>{ten ? "Showing 10 marks" : "Show 10-mark version"}</button>}
      </p>
      <ol className="str-chips">
        {ten && <li className="str-chip is-ten">Before · Intro</li>}
        {t.five.map((x, i) => <li key={i} className="str-chip">{x}</li>)}
        {ten && <li className="str-chip is-ten">Extra · 10M headings</li>}
        {ten && <li className="str-chip is-ten">After · Table + conclusion</li>}
      </ol>
      <p className="rd-muted text-[0.9em]">💡 {t.hook}</p>
    </div>
  );
}

/* ---------- Skeleton-first drill ---------- */
function shuffle<T>(a: T[], seed: number) { const b = [...a]; let s = seed || 7; for (let i = b.length - 1; i > 0; i--) { s = (s * 16807) % 2147483647; const j = s % (i + 1); [b[i], b[j]] = [b[j], b[i]]; } return b; }
export function SkeletonDrill({ q, done, onDone }: { q: TutorQ; done: boolean; onDone: () => void }) {
  const steps = TYPES[typeOf(q)].five;
  const pool = React.useMemo(() => shuffle(steps.map((s, i) => ({ s, i })), q.id.length * 31 + q.no), [q, steps]);
  const [got, setGot] = React.useState<number[]>(done ? steps.map((_, i) => i) : []);
  const [bad, setBad] = React.useState<number | null>(null);
  const tap = (i: number) => {
    if (got.includes(i)) return;
    if (i === got.length) { const n = [...got, i]; setGot(n); if (n.length === steps.length) onDone(); }
    else { setBad(i); setTimeout(() => setBad(null), 500); }
  };
  const complete = got.length === steps.length;
  return (
    <div className="str-box space-y-2">
      <p className="font-semibold">🧩 Skeleton first: tap the parts in the order you'd write them</p>
      <ol className="str-chips">{got.map((i) => <li key={i} className="str-chip is-done">{steps[i]}</li>)}{!complete && <li className="str-chip is-slot">?</li>}</ol>
      {!complete && <div className="flex flex-wrap gap-2">{pool.filter((x) => !got.includes(x.i)).map((x) => <button key={x.i} type="button" onClick={() => tap(x.i)} className={cn("rd-pill", bad === x.i && "is-bad str-shake")}>{x.s}</button>)}</div>}
      {complete && <p className="text-[0.93em] font-semibold" style={{ color: "var(--r-good)" }}>Skeleton ✓ Now write the answer under these headings.</p>}
    </div>
  );
}

/* ---------- "Did you answer this section?" checklist ---------- */
type Sec = { title: string; body: string; w: number; ten: boolean };
function sectionsOf(text: string) {
  const out: { title: string; lines: string[] }[] = [];
  let cur: { title: string; lines: string[] } | null = null;
  for (const raw of text.split("\n")) {
    const s = raw.trim(); if (!s) continue;
    const h = s.match(/^##\s*(.+)$/)?.[1] ?? s.match(/^\*\*([^*]+):\*\*\s*$/)?.[1];
    if (h) { cur = { title: h.replace(/^\d+\.\s*/, ""), lines: [] }; out.push(cur); continue; }
    if (!cur) { cur = { title: "the opening definition", lines: [] }; out.push(cur); }
    cur.lines.push(raw);
  }
  return out.filter((x) => x.lines.length);
}
export function SectionChecklist({ q, marks, onMark, onScore }: { q: TutorQ; marks: Record<string, "got" | "miss" | "part" | undefined>; onMark: (k: string, m: "got" | "miss" | "part") => void; onScore?: (outOf10: number) => void }) {
  const secs: Sec[] = React.useMemo(() => {
    const main = sectionsOf(q.answer); const ext = q.ext ? sectionsOf(q.ext) : [];
    const w5 = q.marks / Math.max(1, main.length);
    const s: Sec[] = main.map((x) => ({ title: x.title, body: x.lines.join("\n"), w: w5, ten: false }));
    if (ext.length) { const w10 = 4 / ext.length; ext.forEach((x) => s.push({ title: x.title, body: x.lines.join("\n"), w: w10, ten: true })); s.push({ title: "a 2-line conclusion", body: "End with 1–2 lines that answer the question directly: “Hence, …” / “Thus, …”.", w: 1, ten: true }); }
    return s;
  }, [q]);
  const [open, setOpen] = React.useState<number | null>(null);
  const score = (ten: boolean) => secs.filter((s) => ten || !s.ten).reduce((a, s, i) => { const m = marks[`sec-${secs.indexOf(s)}`]; return a + (m === "got" ? s.w : m === "part" ? s.w / 2 : 0); }, 0);
  const n5 = secs.filter((s) => !s.ten).length, d5 = secs.filter((s, i) => !s.ten && marks[`sec-${i}`]).length;
  const fmt = (x: number) => (Math.round(x * 2) / 2).toString();
  void fmt;
  const set = (i: number, m: "got" | "miss" | "part") => {
    onMark(`sec-${i}`, m);
    if (m !== "got") markQuiz(q.id, `sec:${i}`, `Section: ${secs[i].title}`, "head", "miss");
    // once every 5-mark section is marked, grade the question (counts in the Q-bank and tracker)
    const next = { ...marks, [`sec-${i}`]: m };
    const main = secs.map((x, j) => ({ x, j })).filter(({ x }) => !x.ten);
    if (onScore && main.every(({ j }) => next[`sec-${j}`])) {
      const got = main.reduce((a, { x, j }) => a + (next[`sec-${j}`] === "got" ? x.w : next[`sec-${j}`] === "part" ? x.w / 2 : 0), 0);
      onScore(Math.round((got / q.marks) * 10));
    }
  };
  return (
    <div className="space-y-2">
      <p className="rd-label">Check yourself, section by section. Tap a row to see what it should say.</p>
      <ol className="grid gap-2">
        {secs.map((s, i) => {
          const m = marks[`sec-${i}`];
          return (
            <React.Fragment key={i}>
              {s.ten && (i === 0 || !secs[i - 1].ten) && <li className="frm-divider">10-mark extras</li>}
              <li className={cn("str-row", m === "got" && "is-got", m === "part" && "is-part", m === "miss" && "is-miss")}>
                <button type="button" className="str-row-q" onClick={() => setOpen(open === i ? null : i)} aria-expanded={open === i}>
                  <span>Did you answer <b><TI text={s.title} noBlur /></b>?</span><span className="rd-muted text-[12px] tabular-nums">~{Math.round(s.w * 10) / 10} m</span>
                </button>
                <div className="flex flex-wrap gap-2">
                  <button type="button" className={cn("rd-pill is-good", m === "got" && "is-on")} onClick={() => set(i, "got")}>Yes</button>
                  <button type="button" className={cn("rd-pill", m === "part" && "is-on")} onClick={() => set(i, "part")}>Partly</button>
                  <button type="button" className={cn("rd-pill is-bad", m === "miss" && "is-on")} onClick={() => set(i, "miss")}>No</button>
                </div>
                {open === i && <div className="str-model"><AnswerView text={s.body} labels={q.labels} /></div>}
              </li>
            </React.Fragment>
          );
        })}
      </ol>
      <div className="str-score">
        <span>5-mark answer: <b>{fmt(score(false))}/{q.marks}</b> ({d5}/{n5} sections checked)</span>
        {q.ext && <span>10-mark essay: <b>{fmt(score(true))}/10</b></span>}
        <span className="rd-muted text-[0.9em]">Sections marked Partly or No go to your Morning sheet.</span>
      </div>
    </div>
  );
}

/* ---------- One-page card of all structures ---------- */
export function StructuresCard() {
  return (
    <section className="rd-card p-5 space-y-3">
      <h2 className="rd-h">Answer structures</h2>
      <p className="rd-muted text-[15px]">Every 5-mark answer: <b>Definition → Headings → Reactions → Diagram → Conclusion</b> (“Do Hard Reactions, Draw Clearly”). Find the type, then follow its skeleton.</p>
      <div className="grid gap-2 sm:grid-cols-2">
        {(Object.keys(TYPES) as QType[]).map((k) => (
          <div key={k} className="rd-soft px-3 py-2">
            <p className="font-semibold">{TYPES[k].name}</p>
            <p className="rd-muted text-[13px]">Spot: {TYPES[k].spot}</p>
            <p className="text-[14px]">{TYPES[k].five.join(" → ")}</p>
          </div>
        ))}
      </div>
      <div className="rd-soft px-3 py-2">
        <p className="font-semibold">5 → 10 marks: B-E-A</p>
        <ul className="list-disc pl-5 text-[14px]">{BEA.map((b) => <li key={b.k}><b>{b.k}:</b> {b.t}</li>)}</ul>
        <p className="rd-muted text-[13px]">10 marks = Intro + the 5-mark skeleton + 1–2 extra headings + table + conclusion, about 2–2½ pages.</p>
      </div>
    </section>
  );
}
