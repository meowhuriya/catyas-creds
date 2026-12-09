"use client";

import * as React from "react";
import { AlertTriangle, GraduationCap, Info, Target, TrendingUp } from "lucide-react";
import { Subject, subjectColor } from "@/lib/notes/curriculum";
import { CIE_MIN, GRADES, Marks, PASS, SEE_MIN, cgpa, evaluate, schemeOf, semesterGpa, semesterSubjects, setMark, useMarks } from "@/lib/grades/r25";
import { SUBJECTS } from "@/lib/notes/curriculum";
import { cn } from "@/lib/utils";

const SEMS = [1, 2, 3, 4].flatMap((y) => ([1, 2] as const).map((s) => ({ y, s, label: `${["I", "II", "III", "IV"][y - 1]}-${s === 1 ? "I" : "II"}` })));
const GRADE_COLOR: Record<string, string> = { O: "#10B981", "A+": "#22C55E", A: "#84CC16", "B+": "#EAB308", B: "#F59E0B", C: "#F97316", F: "#EF4444" };

export default function GradesPage() {
  const marks = useMarks();
  const firstWithMarks = [...SEMS].reverse().find(({ y, s }) => SUBJECTS.some((x) => x.year === y && x.sem === s && x.kind !== "elective" && marks[x.id] && Object.keys(marks[x.id]).length));
  const [pick, setPick] = React.useState<{ y: number; s: 1 | 2 } | null>(null);
  const cur = pick ?? (firstWithMarks ? { y: firstWithMarks.y, s: firstWithMarks.s } : { y: 1, s: 1 as const });

  const subjects = semesterSubjects(cur.y, cur.s, marks);
  const electiveSlots = Array.from(new Set(SUBJECTS.filter((x) => x.year === cur.y && x.sem === cur.s && x.slot).map((x) => x.slot!)));
  const g = semesterGpa(subjects, marks);
  const all = cgpa(marks);

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[13px] font-medium text-app-ink-muted">JNTUH R25 rules · Shadan Women&apos;s College (autonomous) · CSE</p>
          <h1 className="font-display text-[34px] font-semibold leading-tight tracking-[-0.025em] text-app-ink">Grades &amp; GPA</h1>
        </div>
        <div className="flex flex-wrap gap-1 rounded-full border border-app-border bg-app-surface p-1">
          {SEMS.map(({ y, s, label }) => (
            <button key={label} onClick={() => setPick({ y, s })} className={cn("rounded-full px-3 py-1 text-xs font-semibold transition-colors", cur.y === y && cur.s === s ? "bg-app-accent text-white" : "text-app-ink-muted hover:text-app-ink")}>
              {label}
            </button>
          ))}
        </div>
      </header>

      {/* headline numbers */}
      <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Big
          label={`SGPA · Sem ${SEMS.find((x) => x.y === cur.y && x.s === cur.s)?.label}`}
          value={g.sgpa ?? g.partial}
          sub={g.sgpa !== undefined ? "Final" : g.partial !== undefined ? `So far (${g.gradedCredits}/${g.credits} credits have results)` : "Add end-exam marks to see it"}
          icon={GraduationCap}
        />
        <Big label="Projected SGPA" value={g.projected} sub="If your finals go like your internals" icon={TrendingUp} />
        <Big label="CGPA" value={all.cgpa} sub={all.cgpa !== undefined ? `${all.credits} credits graded` : "Shows once a subject has a final"} icon={Target} />
        <Big label="Percentage" value={all.percent} suffix="%" sub="(CGPA − 0.5) × 10, the R25 formula" icon={Info} />
      </section>

      {/* subjects */}
      <section className="space-y-3">
        {subjects.map((s) => (
          <SubjectRow key={s.id} s={s} m={marks[s.id] ?? {}} />
        ))}
        {electiveSlots.map((slot) => {
          const opts = SUBJECTS.filter((x) => x.year === cur.y && x.sem === cur.s && x.slot === slot);
          if (opts.some((o) => subjects.includes(o))) return null;
          return (
            <div key={slot} className="vc-tile flex flex-wrap items-center gap-2 p-4 text-sm">
              <span className="font-semibold text-app-ink">{slot}:</span>
              <span className="text-app-ink-muted">pick yours</span>
              <select defaultValue="" onChange={(e) => e.target.value && setMark(e.target.value, "chosen", 1)}
                className="rounded-control border border-app-border bg-app-surface px-2 py-1 text-xs text-app-ink">
                <option value="">Choose…</option>
                {opts.map((o) => <option key={o.id} value={o.id}>{o.code} · {o.title}</option>)}
              </select>
            </div>
          );
        })}
      </section>

      <details className="vc-tile p-4 text-xs text-app-ink-muted">
        <summary className="cursor-pointer text-sm font-semibold text-app-ink">How marks and GPA work (R25)</summary>
        <div className="mt-3 grid gap-4 md:grid-cols-2">
          <div className="space-y-1.5">
            <p><b className="text-app-ink">Theory = 40 internal (CIE) + 60 end exam (SEE).</b></p>
            <p>CIE = average of Mid 1 and Mid 2 (30 each: 10 objective + 20 descriptive) + assignments 5 (average of two) + viva / PPT / poster 5.</p>
            <p>Missed or weak mid? The end-of-semester CBT (30) counts too: the best two of the three are averaged.</p>
            <p><b className="text-app-ink">Labs</b>: 40 internal + 60 external. <b className="text-app-ink">Engineering Drawing</b>: 20 day-to-day work + 20 mid-terms, then 60 in the end exam.</p>
            <p><b className="text-app-ink">To pass</b>: internals ≥ {CIE_MIN}/40 (below that you can&apos;t sit the end exam), end exam ≥ {SEE_MIN}/60, total ≥ {PASS}/100.</p>
          </div>
          <div className="space-y-1.5">
            <div className="flex flex-wrap gap-1.5">
              {GRADES.map((x) => (
                <span key={x.letter} className="rounded-full bg-[var(--ctl-fill)] px-2 py-0.5"><b style={{ color: GRADE_COLOR[x.letter] }}>{x.letter}</b> ≥{x.min} · {x.points} pts</span>
              ))}
              <span className="rounded-full bg-[var(--ctl-fill)] px-2 py-0.5"><b style={{ color: GRADE_COLOR.F }}>F</b> &lt;40 · 0</span>
            </div>
            <p>SGPA = Σ (credits × grade points) ÷ Σ credits for the semester. CGPA is the same over every semester. Percentage = (CGPA − 0.5) × 10.</p>
            <p>Your marks stay in your account and sync to your phone. Check with your exam cell if anything here differs from what they announce.</p>
          </div>
        </div>
      </details>
    </div>
  );
}

function Big({ label, value, sub, icon: Icon, suffix }: { label: string; value?: number; sub: string; icon: React.ElementType; suffix?: string }) {
  return (
    <div className="vc-tile p-4">
      <p className="flex items-center gap-1.5 text-xs font-medium text-app-ink-muted"><Icon className="h-3.5 w-3.5" />{label}</p>
      <p className="mt-1 font-display text-[32px] font-semibold leading-none tabular-nums text-app-ink">{value !== undefined ? value.toFixed(2) : "—"}{value !== undefined && suffix}</p>
      <p className="mt-1 text-[11px] text-app-ink-muted">{sub}</p>
    </div>
  );
}

function SubjectRow({ s, m }: { s: Subject; m: Marks }) {
  const r = evaluate(s, m);
  const scheme = schemeOf(s);
  const set = (f: keyof Marks) => (v: number | undefined) => setMark(s.id, f, v);
  const fields: [keyof Marks, string, number][] =
    scheme === "lab"
      ? [["cie", "Internal", 40], ["see", "External", 60]]
      : scheme === "drawing"
        ? [["viva", "Day-to-day", 20], ["mid1", "Mid 1", 20], ["mid2", "Mid 2", 20], ["see", "End exam", 60]]
        : [["mid1", "Mid 1", 30], ["mid2", "Mid 2", 30], ["cbt", "CBT (opt.)", 30], ["asg1", "Assign. 1", 5], ["asg2", "Assign. 2", 5], ["viva", "Viva / PPT", 5], ["see", "End exam", 60]];
  const color = subjectColor(s);
  const letter = r.grade?.letter;
  const nextNeeds = r.need.filter((n) => n.see !== null);
  return (
    <div className="vc-tile overflow-hidden p-0">
      <div className="flex flex-wrap items-center gap-3 border-b border-app-border px-4 py-3" style={{ boxShadow: `inset 3px 0 0 ${color}` }}>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-app-ink-muted">{s.code} · {s.credits} credit{s.credits === 1 ? "" : "s"} · {scheme === "lab" ? "Lab" : scheme === "drawing" ? "Drawing" : "Theory"}</p>
          <p className="truncate font-semibold text-app-ink">{s.title}</p>
        </div>
        <div className="flex items-center gap-4 text-right">
          <div>
            <p className="text-[10px] uppercase tracking-wide text-app-ink-muted">Internal</p>
            <p className="font-display text-lg font-semibold tabular-nums text-app-ink">{r.cie !== undefined ? r.cie : "—"}<span className="text-xs text-app-ink-muted">/40</span></p>
          </div>
          <div>
            <p className="text-[10px] uppercase tracking-wide text-app-ink-muted">Total</p>
            <p className="font-display text-lg font-semibold tabular-nums text-app-ink">{r.total ?? "—"}<span className="text-xs text-app-ink-muted">/100</span></p>
          </div>
          <div className="flex h-12 w-12 flex-col items-center justify-center rounded-2xl text-white" style={{ background: letter ? GRADE_COLOR[letter] : "var(--ctl-fill)" }} title={r.grade ? `${r.grade.name} · ${r.grade.points} points` : "No final yet"}>
            <span className={cn("font-display text-lg font-bold leading-none", !letter && "text-app-ink-muted")}>{letter ?? "?"}</span>
            {r.grade && <span className="text-[9px] font-semibold opacity-90">{r.grade.points} pts</span>}
          </div>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-2 px-4 py-3 sm:grid-cols-4 lg:grid-cols-7">
        {fields.map(([f, label, max]) => (
          <NumBox key={f} label={label} max={max} value={m[f]} onChange={set(f)} strong={f === "see"} />
        ))}
      </div>
      {(r.warnings.length > 0 || (!r.grade && r.cie !== undefined)) && (
        <div className="space-y-1.5 border-t border-app-border px-4 py-2.5 text-xs">
          {r.warnings.map((w) => (
            <p key={w} className="flex items-center gap-1.5 text-amber-700 dark:text-amber-300"><AlertTriangle className="h-3.5 w-3.5" />{w}</p>
          ))}
          {!r.grade && r.cie !== undefined && (
            <div className="flex flex-wrap items-center gap-1.5 text-app-ink-muted">
              <span>{r.cieComplete ? "In the end exam you need:" : "With internals so far, the end exam needs:"}</span>
              {nextNeeds.length ? (
                nextNeeds.map((n) => (
                  <span key={n.letter} className="rounded-full bg-[var(--ctl-fill)] px-2 py-0.5 tabular-nums">
                    <b style={{ color: GRADE_COLOR[n.letter] }}>{n.letter}</b> {n.see}/60
                  </span>
                ))
              ) : (
                <span>more internal marks first</span>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/** A marks box you can clear and retype; decimals allowed (e.g. 4.5); checked against the max when you leave it. */
function NumBox({ label, max, value, onChange, strong }: { label: string; max: number; value?: number; onChange: (v: number | undefined) => void; strong?: boolean }) {
  const [text, setText] = React.useState(value === undefined ? "" : String(value));
  React.useEffect(() => setText(value === undefined ? "" : String(value)), [value]);
  const commit = () => {
    const t = text.trim();
    if (!t) return onChange(undefined);
    const n = Number(t);
    if (!Number.isFinite(n)) return setText(value === undefined ? "" : String(value));
    const v = Math.max(0, Math.min(max, Math.round(n * 2) / 2));
    setText(String(v));
    if (v !== value) onChange(v);
  };
  const over = text !== "" && Number(text) > max;
  return (
    <label className="block space-y-1">
      <span className="block text-[11px] font-medium text-app-ink-muted">{label} <span className="opacity-70">/{max}</span></span>
      <input
        type="text"
        inputMode="decimal"
        value={text}
        placeholder="–"
        onChange={(e) => setText(e.target.value.replace(/[^0-9.]/g, ""))}
        onBlur={commit}
        onKeyDown={(e) => e.key === "Enter" && (e.currentTarget as HTMLInputElement).blur()}
        className={cn("w-full rounded-control border bg-app-surface px-2.5 py-1.5 text-sm tabular-nums text-app-ink outline-none focus:border-app-accent", over ? "border-red-400" : "border-app-border", strong && "font-semibold")}
      />
    </label>
  );
}
