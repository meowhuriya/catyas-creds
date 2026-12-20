"use client";

import * as React from "react";
import { Check, Lightbulb, RotateCcw, Undo2, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { ReaderRoot } from "@/components/lessons/reader";

/* ---------- exact fractions ---------- */
type F = [number, number]; // numerator, denominator (> 0)
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : Math.abs(a) || 1);
const fr = (n: number, d = 1): F => { if (d < 0) { n = -n; d = -d; } const g = gcd(Math.abs(n), d); return [n / g, d / g]; };
const add = (a: F, b: F) => fr(a[0] * b[1] + b[0] * a[1], a[1] * b[1]);
const mul = (a: F, b: F) => fr(a[0] * b[0], a[1] * b[1]);
const div = (a: F, b: F) => fr(a[0] * b[1], a[1] * b[0]);
const eq = (a: F, b: F) => a[0] === b[0] && a[1] === b[1];
const isZ = (a: F) => a[0] === 0;
const show = (a: F) => (a[1] === 1 ? `${a[0]}` : `${a[0]}/${a[1]}`).replace("-", "−");
const paren = (a: F) => (a[0] < 0 ? `(${show(a)})` : show(a));
function parseNum(s: string): F | null {
  const t = s.trim().replace(/−/g, "-").replace(/[()\s]/g, "");
  if (!t) return null;
  let m = /^([+-]?\d+)\/(\d+)$/.exec(t);
  if (m && +m[2] !== 0) return fr(+m[1], +m[2]);
  m = /^[+-]?\d+$/.exec(t);
  if (m) return fr(+t);
  m = /^([+-]?)(\d*)\.(\d+)$/.exec(t);
  if (m) { const d = 10 ** m[3].length; return fr((m[1] === "-" ? -1 : 1) * (+(m[2] || 0) * d + +m[3]), d); }
  return null;
}
type Mat = F[][];
const toMat = (rows: number[][]): Mat => rows.map((r) => r.map((x) => fr(x)));

/* ---------- moves ---------- */
type Move = { kind: "swap"; a: number; b: number } | { kind: "lin"; t: number; terms: [F, number][] };
function parseMove(raw: string, n: number): Move | string {
  const s = raw.replace(/−/g, "-").replace(/↔|<->|<>/g, "~").replace(/→|=>|->/g, "=").replace(/\s+/g, "").toUpperCase();
  let m = /^R(\d)~R(\d)$/.exec(s);
  if (m) { const a = +m[1] - 1, b = +m[2] - 1; if (a >= n || b >= n || a === b) return "Those rows don't exist here."; return { kind: "swap", a, b }; }
  m = /^R(\d)=(.+)$/.exec(s);
  if (!m) return "Write it like  R2 → R2 − 3R1,  R2 → R2/2,  or  R1 ↔ R2.";
  const t = +m[1] - 1; let rhs = m[2];
  if (t >= n) return "That row doesn't exist here.";
  const d = /^R(\d)\/\(?([\d./-]+)\)?$/.exec(rhs);
  if (d) { const k = parseNum(d[2]); if (!k || isZ(k)) return "You can't divide by 0."; rhs = `(${show(div(fr(1), k)).replace("−", "-")})R${d[1]}`; }
  const terms: [F, number][] = [];
  const re = /([+-]?)(\(?[\d./-]*\)?)\*?R(\d)/g; let k: RegExpExecArray | null; let used = 0;
  while ((k = re.exec(rhs))) {
    used += k[0].length;
    let c: F = k[2] ? (parseNum(k[2]) ?? fr(NaN)) : fr(1);
    if (Number.isNaN(c[0])) return "I couldn't read a number in that move.";
    if (k[1] === "-") c = mul(c, fr(-1));
    const r = +k[3] - 1; if (r >= n) return "That row doesn't exist here.";
    terms.push([c, r]);
  }
  if (!terms.length || used !== rhs.length) return "Write it like  R2 → R2 − 3R1.";
  const self = terms.filter(([, r]) => r === t).reduce((s, [c]) => add(s, c), fr(0));
  if (isZ(self)) return `The row you change (R${t + 1}) must stay in the right side with a non-zero number. Otherwise you'd throw that row away.`;
  return { kind: "lin", t, terms };
}
const moveText = (mv: Move) => mv.kind === "swap" ? `R${mv.a + 1} ↔ R${mv.b + 1}` :
  `R${mv.t + 1} → ` + mv.terms.map(([c, r], i) => { const neg = c[0] < 0; const a = neg ? mul(c, fr(-1)) : c; const co = eq(a, fr(1)) ? "" : a[1] === 1 ? show(a) : `(${show(a)})`; return `${i ? (neg ? " − " : " + ") : neg ? "−" : ""}${co}R${r + 1}`; }).join("");
function apply(M: Mat, mv: Move): Mat {
  const N = M.map((r) => r.slice());
  if (mv.kind === "swap") { N[mv.a] = M[mv.b].slice(); N[mv.b] = M[mv.a].slice(); return N; }
  N[mv.t] = M[0].map((_, j) => mv.terms.reduce((s, [c, r]) => add(s, mul(c, M[r][j])), fr(0)));
  return N;
}
function why(M: Mat, mv: Move, j: number): string {
  if (mv.kind !== "lin") return "";
  return mv.terms.map(([c, r], i) => { const v = M[r][j]; const neg = c[0] < 0 && i > 0; const a = neg ? mul(c, fr(-1)) : c;
    const part = eq(a, fr(1)) ? paren(v) : `${a[1] === 1 ? show(a) : `(${show(a)})`}×${paren(v)}`; return `${i ? (neg ? " − " : " + ") : ""}${part}`; }).join("") + ` = ${show(apply(M, mv)[mv.t][j])}`;
}

/* ---------- the robot's next move ---------- */
type Goal = "inverse" | "echelon";
function nextMove(M: Mat, cols: number, goal: Goal): { mv: Move | null; say: string } {
  const n = M.length; let r = 0;
  for (let c = 0; c < cols && r < n; c++) {
    let p = -1; for (let i = r; i < n; i++) if (!isZ(M[i][c])) { p = i; break; }
    if (p < 0) continue;
    if (p !== r) return { mv: { kind: "swap", a: r, b: p }, say: `Column ${c + 1}: the diagonal spot (row ${r + 1}) is 0. Swap with a row below that has a number there.` };
    const pv = M[r][c];
    const one = (x: F) => eq(x, fr(1)) || eq(x, fr(-1));
    if (!one(pv)) {
      for (let i = r + 1; i < n; i++) if (one(M[i][c])) return { mv: { kind: "swap", a: r, b: i }, say: `Column ${c + 1}: row ${i + 1} has a ${show(M[i][c])} here. Swap it up to the diagonal spot, so you avoid fractions.` };
    }
    if (goal === "inverse" && !eq(pv, fr(1))) return { mv: { kind: "lin", t: r, terms: [[div(fr(1), pv), r]] }, say: `Column ${c + 1}: make the diagonal number 1. Divide row ${r + 1} by ${show(pv)}.` };
    for (let i = goal === "inverse" ? 0 : r + 1; i < n; i++) {
      if (i === r || isZ(M[i][c])) continue;
      const k = div(M[i][c], pv);
      if (goal === "echelon" && k[1] !== 1 && pv[1] === 1 && M[i][c][1] === 1)
        return { mv: { kind: "lin", t: i, terms: [[pv, i], [mul(M[i][c], fr(-1)), r]] }, say: `Column ${c + 1}: row ${i + 1} has ${show(M[i][c])} here. Multiply it by the diagonal number ${show(pv)} and take away ${show(M[i][c])} × row ${r + 1}. No fractions.` };
      return { mv: { kind: "lin", t: i, terms: [[fr(1), i], [mul(k, fr(-1)), r]] }, say: `Column ${c + 1}: row ${i + 1} has ${show(M[i][c])} here. Use row ${r + 1} (the diagonal row) to turn it into 0.` };
    }
    r++;
  }
  return { mv: null, say: "" };
}
function finished(M: Mat, cols: number, goal: Goal) { return !nextMove(M, cols, goal).mv; }
const zeroRow = (row: F[], upto: number) => row.slice(0, upto).every(isZ);

/* ---------- presets ---------- */
type Preset = { id: string; name: string; goal: Goal | "multiply"; A: number[][]; bar?: number; B?: number[][]; note?: string };
const I = (n: number) => Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)));
const aug = (A: number[][], B: number[][]) => A.map((r, i) => [...r, ...B[i]]);
const PRESETS: Preset[] = [
  { id: "q6", name: "Q6 · Inverse of a 4 × 4 (Gauss–Jordan)", goal: "inverse", A: aug([[-1, -3, 3, -1], [1, 1, -1, 0], [2, -5, 2, -3], [-1, 1, 0, 1]], I(4)), bar: 4 },
  { id: "inv3", name: "Practice · Inverse of a 3 × 3", goal: "inverse", A: aug([[2, 0, 1], [1, 1, 0], [0, 1, 1]], I(3)), bar: 3 },
  { id: "q7", name: "Q7 · Consistent? Solve (4 equations)", goal: "echelon", A: [[1, 2, 2, 2], [3, -2, -1, 5], [2, -5, 3, -4], [1, 4, 6, 0]], bar: 3 },
  { id: "s2b", name: "Past paper June-26 2b · Consistent? Solve", goal: "echelon", A: [[2, -1, 1, 5], [3, 1, -2, -2], [1, -3, -1, 2]], bar: 3 },
  { id: "x6", name: "Practice · x + y + z = 6 system", goal: "echelon", A: [[1, 1, 1, 6], [1, -1, 1, 2], [2, 1, -1, 1]], bar: 3 },
  { id: "j3a", name: "Past paper JNTUH 3a · Homogeneous system", goal: "echelon", A: [[1, 2, 3], [3, 4, 4], [7, 10, 12]] },
  { id: "q5", name: "Q5 · Echelon form and rank", goal: "echelon", A: [[1, 2, 3, 4], [2, 1, 4, 5], [1, 5, 5, 7], [8, 1, 14, 17]] },
  { id: "q4", name: "Q4 · Rank (rows part)", goal: "echelon", A: [[0, 1, -3, -1], [1, 0, 1, 1], [3, 1, 0, 2], [1, 1, -2, 0]], note: "This checker does the row part. For normal form you then use column moves on paper." },
  { id: "q17a2", name: "Q17 · Cayley–Hamilton: check your A²", goal: "multiply", A: [[3, 1, 1], [-1, 5, -1], [1, -1, 5]], B: [[3, 1, 1], [-1, 5, -1], [1, -1, 5]] },
  { id: "q17a3", name: "Q17 · Cayley–Hamilton: check your A³ (A² × A)", goal: "multiply", A: [[9, 7, 7], [-9, 25, -11], [9, -9, 27]], B: [[3, 1, 1], [-1, 5, -1], [1, -1, 5]] },
  { id: "q18a2", name: "Q18 · Cayley–Hamilton: check your A²", goal: "multiply", A: [[1, -2, 2], [1, -2, 3], [0, -1, 2]], B: [[1, -2, 2], [1, -2, 3], [0, -1, 2]] },
];

const DOUBTS: [string, string][] = [
  ["Why don't we turn the diagonal number into 0?", "The diagonal number is the one you keep. It holds that row's letter (like 3y = 3). You turn the numbers around it into 0, never the diagonal one."],
  ["Why do we leave the numbers above alone?", "For echelon form (rank, consistency) you only make zeros below. Only the inverse (Gauss–Jordan) also clears above."],
  ["Do I have to make every diagonal number 1?", "For the inverse: yes. For echelon form: no, 3y = 3 is fine, you just divide at the end."],
  ["Which row do I use to clear a column?", "Always the diagonal row of that column. Column 2 → row 2. Using row 1 there ruins the 0s you already made in column 1."],
  ["Is R1 → 2R1 − R2 allowed?", "Yes. It's two allowed moves in one. Just keep a non-zero number in front of the row you change."],
  ["Can I do three rows in one go?", "You can, but write each row's working separately. Doing it in your head is where the sign slips come from."],
  ["Numbers to the right changed from 0 to −1. Is that bad?", "No. Only columns to the left are finished. Columns to the right will be fixed later."],
  ["What do I do once the staircase is done?", "Count non-zero rows for both ranks. Different → no solution. Equal to the number of letters → one answer (solve from the bottom row up). Equal but smaller → endless answers (set one letter = k)."],
  ["The 1s in row 1 — is x = 1?", "No. Those are the numbers in front of x, y, z, not the answers. You only know x after solving."],
  ["Trivial vs unique vs no solution?", "Trivial: x = y = z = 0 (only for = 0 systems). Unique: exactly one answer. No solution: you got 0 = something. Endless: a letter is free."],
];

/* ---------- UI ---------- */
function Cell({ v, bar, j }: { v: React.ReactNode; bar?: number; j: number }) {
  return <td className={cn("px-2 py-1 text-center tabular-nums", bar !== undefined && j === bar && "border-l-2")} style={{ borderColor: "var(--r-ink)" }}>{v}</td>;
}
function MatView({ M, bar, hi }: { M: Mat; bar?: number; hi?: number[] }) {
  return (
    <div className="inline-block overflow-x-auto rounded-lg px-1" style={{ borderLeft: "2px solid var(--r-ink)", borderRight: "2px solid var(--r-ink)" }}>
      <table className="text-[0.95em]"><tbody>
        {M.map((r, i) => <tr key={i} style={hi?.includes(i) ? { background: "color-mix(in srgb, var(--r-accent) 12%, transparent)" } : undefined}>{r.map((x, j) => <Cell key={j} j={j} bar={bar} v={show(x)} />)}</tr>)}
      </tbody></table>
    </div>
  );
}

export default function CoachPage() {
  return <ReaderRoot className="-mx-2 sm:mx-0"><Coach /></ReaderRoot>;
}

function Coach() {
  const [pid, setPid] = React.useState(PRESETS[0].id);
  const p = PRESETS.find((x) => x.id === pid)!;
  return (
    <div className="mx-auto max-w-6xl space-y-6 px-3 py-6 sm:px-6">
      <div>
        <h1 className="rd-title text-[2rem] font-bold leading-tight">Step checker</h1>
        <p className="rd-muted mt-1">Do one step on paper. Type what you got. It tells you exactly which number is wrong and why. No photos, no AI.</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {PRESETS.map((x) => (
          <button key={x.id} onClick={() => setPid(x.id)} className={cn("rounded-full border px-3 py-1.5 text-[13px]", x.id === pid ? "rd-primary" : "")} style={x.id === pid ? undefined : { borderColor: "var(--r-line)" }}>{x.name}</button>
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0">{p.goal === "multiply" ? <Multiply key={p.id} p={p} /> : <RowCoach key={p.id} p={p} />}</div>
        <aside className="space-y-3">
          <p className="rd-label">Doubts you might have</p>
          {DOUBTS.map(([q, a]) => (
            <details key={q} className="rd-soft p-3">
              <summary className="cursor-pointer font-semibold">{q}</summary>
              <p className="rd-muted mt-2 text-[0.92em]">{a}</p>
            </details>
          ))}
        </aside>
      </div>
    </div>
  );
}

function RowCoach({ p }: { p: Preset }) {
  const goal = p.goal as Goal;
  const start = React.useMemo(() => toMat(p.A), [p]);
  const cols = p.bar ?? p.A[0].length;
  const [hist, setHist] = React.useState<{ M: Mat; mv?: string }[]>([{ M: start }]);
  const M = hist[hist.length - 1].M;
  const [txt, setTxt] = React.useState("");
  const [mv, setMv] = React.useState<Move | null>(null);
  const [err, setErr] = React.useState("");
  const [ans, setAns] = React.useState<string[][]>([]);
  const [res, setRes] = React.useState<(boolean | null)[][] | null>(null);
  const [hint, setHint] = React.useState("");
  const done = finished(M, cols, goal);

  const changed = mv ? (mv.kind === "swap" ? [mv.a, mv.b] : [mv.t]) : [];
  const warn = React.useMemo(() => {
    if (!mv || mv.kind !== "lin") return "";
    const cur = currentCol(M, cols, goal); const N = apply(M, mv);
    for (let c = 0; c < Math.min(cur, cols); c++) if (!eq(M[mv.t][c], N[mv.t][c])) return `Careful: this changes column ${c + 1}, which you already finished. Use the diagonal row of column ${cur + 1} instead.`;
    return "";
  }, [mv, M, cols, goal]);

  function choose() {
    const r = parseMove(txt, M.length);
    if (typeof r === "string") { setErr(r); setMv(null); return; }
    setErr(""); setMv(r); setRes(null); setHint("");
    const rows = r.kind === "swap" ? [r.a, r.b] : [r.t];
    setAns(rows.map(() => M[0].map(() => "")));
  }
  function check() {
    if (!mv) return;
    const N = apply(M, mv);
    setRes(changed.map((ri, k) => N[ri].map((v, j) => { const g = parseNum(ans[k][j] ?? ""); return g ? eq(g, v) : null; })));
  }
  function accept() {
    if (!mv) return;
    setHist((h) => [...h, { M: apply(M, mv), mv: moveText(mv) }]);
    setMv(null); setTxt(""); setRes(null); setAns([]);
  }
  function useHint() {
    const h = nextMove(M, cols, goal);
    if (!h.mv) return;
    setHint(h.say); setTxt(moveText(h.mv));
  }
  const allRight = res?.every((r) => r.every((x) => x === true));
  const N = mv ? apply(M, mv) : null;

  return (
    <div className="space-y-5">
      {p.note && <p className="rd-note text-[0.92em]">{p.note}</p>}
      <div className="rd-card space-y-3 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="rd-label">Now · step {hist.length}</p>
          <div className="flex gap-2">
            <button className="rd-ghost" onClick={() => { if (hist.length > 1) { setHist((h) => h.slice(0, -1)); setMv(null); setRes(null); } }}><Undo2 className="h-4 w-4" /> Undo</button>
            <button className="rd-ghost" onClick={() => { setHist([{ M: start }]); setMv(null); setRes(null); setTxt(""); }}><RotateCcw className="h-4 w-4" /> Restart</button>
          </div>
        </div>
        <MatView M={M} bar={p.bar} hi={changed} />
      </div>

      {done ? <Finish M={M} p={p} cols={cols} /> : (
        <div className="rd-card space-y-4 p-4 sm:p-5">
          <p className="font-semibold">1 · Which move will you do?</p>
          <div className="flex flex-wrap gap-2">
            <input className="rd-input min-w-0 flex-1 px-3 py-2" placeholder="e.g. R2 → R2 − 3R1   or   R1 ↔ R2   or   R2 → R2/2" value={txt} onChange={(e) => setTxt(e.target.value)} onKeyDown={(e) => e.key === "Enter" && choose()} />
            <button className="rd-primary" onClick={choose}>Use this move</button>
            <button className="rd-ghost" onClick={useHint}><Lightbulb className="h-4 w-4" /> What next?</button>
          </div>
          {hint && <p className="rd-note text-[0.93em]">{hint}</p>}
          {err && <p className="rd-bad text-[0.93em]">{err}</p>}
          {warn && <p className="rd-bad text-[0.93em]">{warn}</p>}

          {mv && N && (
            <div className="space-y-3">
              <p className="font-semibold">2 · {mv.kind === "swap" ? "Write the two swapped rows" : `Write your new row ${mv.t + 1}`} <span className="rd-muted font-normal">({moveText(mv)})</span></p>
              {changed.map((ri, k) => (
                <div key={ri} className="space-y-1">
                  <p className="rd-muted text-[13px]">Row {ri + 1}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {M[0].map((_, j) => {
                      const ok = res?.[k]?.[j];
                      return (
                        <React.Fragment key={j}>
                          {p.bar !== undefined && j === p.bar && <span className="self-center px-1 text-lg">|</span>}
                          <input inputMode="text" className={cn("rd-input w-16 px-2 py-1.5 text-center tabular-nums", ok === true && "ok", ok === false && "bad")}
                            value={ans[k]?.[j] ?? ""} onChange={(e) => setAns((a) => a.map((row, x) => x === k ? row.map((v, y) => (y === j ? e.target.value : v)) : row))} />
                        </React.Fragment>
                      );
                    })}
                  </div>
                </div>
              ))}
              <div className="flex flex-wrap gap-2">
                <button className="rd-primary" onClick={check}><Check className="h-4 w-4" /> Check my row</button>
                <button className="rd-ghost" onClick={() => setRes(changed.map((ri) => N[ri].map(() => false)))}>Show me the working</button>
              </div>
              {res && (allRight ? (
                <div className="rd-note space-y-2"><p className="font-semibold" style={{ color: "var(--r-good)" }}>All correct ✓</p><button className="rd-primary" onClick={accept}>Next step →</button></div>
              ) : (
                <div className="space-y-1.5">
                  {changed.map((ri, k) => N[ri].map((v, j) => res[k][j] === true ? null : (
                    <p key={`${k}-${j}`} className="text-[0.93em]"><X className="rd-bad mr-1 inline h-4 w-4" />
                      Row {ri + 1}, {p.bar !== undefined && j >= p.bar ? `right side ${j - p.bar + 1}` : `column ${j + 1}`}: {mv.kind === "swap" ? `it's just row ${(ri === mv.a ? mv.b : mv.a) + 1} moved here → ${show(v)}` : why(M, mv, j)}
                      {res[k][j] === null && ans[k][j] === "" ? "" : res[k][j] === false && ans[k][j] ? <span className="rd-muted"> (you wrote {ans[k][j]})</span> : ""}
                    </p>
                  )))}
                  <button className="rd-ghost" onClick={accept}>Fix it on paper, then continue →</button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {hist.length > 1 && (
        <details className="rd-soft p-4"><summary className="cursor-pointer font-semibold">Your steps so far ({hist.length - 1})</summary>
          <ol className="mt-3 space-y-3">{hist.slice(1).map((h, i) => <li key={i} className="space-y-1"><p className="rd-muted text-[13px]">{i + 1}. {h.mv}</p><MatView M={h.M} bar={p.bar} /></li>)}</ol>
        </details>
      )}
    </div>
  );
}
function currentCol(M: Mat, cols: number, goal: Goal) {
  const h = nextMove(M, cols, goal); if (!h.mv) return cols;
  const m = /Column (\d+)/.exec(h.say); return m ? +m[1] - 1 : cols;
}

function Finish({ M, p, cols }: { M: Mat; p: Preset; cols: number }) {
  const goal = p.goal as Goal;
  if (goal === "inverse") return (
    <div className="rd-card space-y-3 p-5"><p className="font-semibold" style={{ color: "var(--r-good)" }}>Left side is I ✓ So the right side is A⁻¹:</p>
      <MatView M={M.map((r) => r.slice(cols))} />
      <p className="rd-muted text-[0.93em]">Last check on paper: row 1 of A × column 1 of A⁻¹ should give 1.</p></div>
  );
  const rA = M.filter((r) => !zeroRow(r, cols)).length;
  const rAB = M.filter((r) => !zeroRow(r, r.length)).length;
  const n = cols; const augm = p.bar !== undefined;
  return (
    <div className="rd-card space-y-2 p-5">
      <p className="font-semibold" style={{ color: "var(--r-good)" }}>Staircase done ✓ (echelon form)</p>
      <p>Rows that are not all zero: <b>ρ(A) = {rA}</b>{augm && <> and <b>ρ([A | B]) = {rAB}</b></>}.</p>
      {augm ? (rA !== rAB ? <p>The ranks are different → a row says 0 = something → <b>no solution</b>.</p>
        : rA === n ? <p>Ranks equal and = number of letters ({n}) → <b>one answer</b>. Now solve from the bottom row up.</p>
          : <p>Ranks equal but less than {n} → <b>endless answers</b>. Set {n - rA} letter{n - rA > 1 ? "s" : ""} = k and solve from the bottom up.</p>)
        : p.id === "j3a" ? (rA === n ? <p>Rank = {n} = number of letters → <b>only x = y = z = 0</b> (trivial).</p> : <p>Rank &lt; {n} → <b>non-zero answers too</b>.</p>)
          : <p><b>Rank = {rA}</b>.</p>}
    </div>
  );
}

function Multiply({ p }: { p: Preset }) {
  const A = toMat(p.A), B = toMat(p.B!);
  const P = A.map((r) => B[0].map((_, j) => r.reduce((s, x, k) => add(s, mul(x, B[k][j])), fr(0))));
  const [ans, setAns] = React.useState<string[][]>(P.map((r) => r.map(() => "")));
  const [res, setRes] = React.useState<(boolean | null)[][] | null>(null);
  const check = () => setRes(P.map((r, i) => r.map((v, j) => { const g = parseNum(ans[i][j]); return g ? eq(g, v) : null; })));
  return (
    <div className="space-y-5">
      <div className="rd-card flex flex-wrap items-center gap-3 p-5"><MatView M={A} /><span className="text-xl">×</span><MatView M={B} /><span className="text-xl">=</span><span className="rd-muted">?</span></div>
      <div className="rd-card space-y-3 p-5">
        <p className="font-semibold">Type your answer, then check.</p>
        <p className="rd-muted text-[0.93em]">Each number = (row of the first) · (column of the second): multiply pair by pair, then add.</p>
        {P.map((r, i) => (
          <div key={i} className="flex flex-wrap gap-1.5">{r.map((_, j) => {
            const ok = res?.[i][j];
            return <input key={j} className={cn("rd-input w-16 px-2 py-1.5 text-center tabular-nums", ok === true && "ok", ok === false && "bad")}
              value={ans[i][j]} onChange={(e) => setAns((a) => a.map((row, x) => x === i ? row.map((v, y) => (y === j ? e.target.value : v)) : row))} />;
          })}</div>
        ))}
        <div className="flex gap-2"><button className="rd-primary" onClick={check}><Check className="h-4 w-4" /> Check</button><button className="rd-ghost" onClick={() => setRes(P.map((r) => r.map(() => false)))}>Show me the working</button></div>
        {res && (res.every((r) => r.every((x) => x === true)) ? <p className="font-semibold" style={{ color: "var(--r-good)" }}>All correct ✓</p> : (
          <div className="space-y-1.5">{P.map((r, i) => r.map((v, j) => res[i][j] === true ? null : (
            <p key={`${i}${j}`} className="text-[0.93em]"><X className="rd-bad mr-1 inline h-4 w-4" />Row {i + 1}, column {j + 1}: {A[i].map((x, k) => `${paren(x)}×${paren(B[k][j])}`).join(" + ")} = {show(v)}{ans[i][j] ? <span className="rd-muted"> (you wrote {ans[i][j]})</span> : ""}</p>
          )))}</div>
        ))}
      </div>
    </div>
  );
}
