"use client";

import * as React from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { ReaderRoot } from "@/components/lessons/reader";
import { Sticker } from "@/components/brand/sticker";
import { LESSONS, LESSON_SUBJECTS, Lesson, MASTERY_LABEL, Mastery, UNIT_NAMES, lessonScore, mastery, useLessonStore } from "@/lib/lessons/store";
import { FINALS } from "@/lib/focus/finals-plan";
import { useStudiedQids } from "@/lib/cards/store";

const COLOR: Record<string, string> = { MA101BS: "#c4552a", CH102BS: "#2b7a59", EC104ES: "#36659f", CS105ES: "#6b4bb0" };
const SHORT: Record<string, string> = { MA101BS: "M&C", CH102BS: "Chemistry", EC104ES: "EDC", CS105ES: "PPS" };
const ROMAN = ["", "I", "II", "III", "IV", "V"];
const M_COLOR: Record<Mastery | "done", string> = { new: "var(--r-line)", started: "var(--r-accent)", shaky: "var(--r-bad)", good: "var(--r-warn)", mastered: "var(--r-good)", done: "var(--r-good)" };

const ROW = 44; // height of one lesson row
const X = { hub: 0, unit: 230, leaf: 520 }; // column starts
const W = { hub: 180, unit: 220, leaf: 330 };

export default function BrainPage() {
  return (
    <ReaderRoot className="-mx-2 sm:mx-0">
      <Brain />
    </ReaderRoot>
  );
}

function Brain() {
  const ls = useLessonStore();
  const studied = useStudiedQids(ls);
  const [subject, setSubject] = React.useState(LESSON_SUBJECTS[0]?.code ?? "MA101BS");
  React.useEffect(() => {
    const today = new Date().toISOString().slice(0, 10);
    const next = FINALS.subjects.filter((s) => s.planned && s.exam >= today).sort((a, b) => a.exam.localeCompare(b.exam))[0];
    if (next && LESSON_SUBJECTS.some((x) => x.code === next.code)) setSubject(next.code);
  }, []);

  const qsFor = (code: string, unit?: number) => FINALS.questions.filter((q) => q[1] === code && (unit === undefined || q[2] === unit));
  const all = LESSONS;
  const readAll = all.filter((l) => ls[l.id]?.read).length;
  const qAll = FINALS.questions.filter((q) => LESSON_SUBJECTS.some((s) => s.code === q[1]));
  const qDone = qAll.filter((q) => studied.has(q[0])).length;

  return (
    <div className="space-y-8 px-5 py-7 sm:px-8 sm:py-10 xl:px-12">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div className="flex items-center gap-4">
          <Sticker name="starbear" size={64} tilt={-6} />
          <div>
            <p role="heading" aria-level={1} className="rd-title text-[clamp(2rem,4vw,3rem)]">Brain map</p>
            <p className="rd-muted mt-1">Everything you&apos;re learning, and how well it has stuck. Tap a topic to open its lesson.</p>
          </div>
        </div>
        <dl className="grid grid-cols-2 gap-x-8 text-right">
          <div><dd className="rd-title text-[1.8rem] leading-none tabular-nums">{readAll}/{all.length}</dd><dt className="rd-muted mt-1 text-[13px]">lessons done</dt></div>
          <div><dd className="rd-title text-[1.8rem] leading-none tabular-nums">{qDone}/{qAll.length}</dd><dt className="rd-muted mt-1 text-[13px]">questions studied</dt></div>
        </dl>
      </div>

      {/* the four subjects at a glance */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {LESSON_SUBJECTS.map((s) => {
          const L = all.filter((l) => l.subject === s.code);
          const done = L.filter((l) => ls[l.id]?.read).length;
          const q = qsFor(s.code);
          const qd = q.filter((x) => studied.has(x[0])).length;
          const pct = Math.round(((done / Math.max(1, L.length)) * 0.5 + (qd / Math.max(1, q.length)) * 0.5) * 100);
          return (
            <button key={s.code} onClick={() => setSubject(s.code)} className={cn("rd-card rd-hover flex items-center gap-4 p-4 text-left", subject === s.code && "is-on")} style={subject === s.code ? { borderColor: COLOR[s.code] } : undefined}>
              <Ring pct={pct} color={COLOR[s.code]} />
              <span className="min-w-0">
                <span className="block font-semibold">{SHORT[s.code]}</span>
                <span className="rd-muted block text-[13px]">{done}/{L.length} lessons · {qd}/{q.length} questions</span>
              </span>
            </button>
          );
        })}
      </div>

      <MindMap code={subject} ls={ls} studied={studied} />

      <div className="rd-muted flex flex-wrap gap-x-5 gap-y-2 text-[13px]">
        {(["new", "started", "shaky", "good", "mastered"] as Mastery[]).map((m) => (
          <span key={m} className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full" style={{ background: M_COLOR[m] }} />{MASTERY_LABEL[m]}</span>
        ))}
        <span>Units show how many of their question-bank questions you&apos;ve studied.</span>
      </div>
    </div>
  );
}

function Ring({ pct, color, size = 46 }: { pct: number; color: string; size?: number }) {
  const r = size / 2 - 4, c = 2 * Math.PI * r;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="flex-none">
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--r-line)" strokeWidth="5" />
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth="5" strokeLinecap="round" strokeDasharray={`${(pct / 100) * c} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      <text x="50%" y="50%" dominantBaseline="central" textAnchor="middle" fontSize="12" fontWeight="600" fill="var(--r-ink)" fontFamily="Inter, system-ui">{pct}%</text>
    </svg>
  );
}

function MindMap({ code, ls, studied }: { code: string; ls: ReturnType<typeof useLessonStore>; studied: Set<string> }) {
  const lessons = LESSONS.filter((l) => l.subject === code);
  const units = Array.from(new Set(lessons.map((l) => l.unit))).sort((a, b) => a - b);
  const GAP = 18;
  // layout: lessons stacked, units centred on their lessons, subject centred on everything
  let y = 0;
  const leafY = new Map<string, number>();
  const unitY = new Map<number, number>();
  for (const u of units) {
    const L = lessons.filter((l) => l.unit === u);
    const top = y;
    L.forEach((l) => { leafY.set(l.id, y + ROW / 2); y += ROW; });
    unitY.set(u, (top + y) / 2);
    y += GAP;
  }
  const H = y - GAP;
  const hubY = H / 2;
  const total = X.leaf + W.leaf;
  const curve = (x1: number, y1: number, x2: number, y2: number) => `M${x1},${y1} C${(x1 + x2) / 2},${y1} ${(x1 + x2) / 2},${y2} ${x2},${y2}`;
  const color = COLOR[code];
  const subjectQs = FINALS.questions.filter((q) => q[1] === code);
  const qd = subjectQs.filter((q) => studied.has(q[0])).length;

  return (
    <div className="rd-card overflow-x-auto p-5 sm:p-8">
      <div className="relative mx-auto" style={{ width: total, height: H }}>
        <svg width={total} height={H} className="absolute inset-0" aria-hidden>
          {units.map((u) => (
            <path key={u} d={curve(X.hub + W.hub, hubY, X.unit, unitY.get(u)!)} fill="none" stroke={color} strokeOpacity="0.45" strokeWidth="2.5" />
          ))}
          {lessons.map((l) => (
            <path key={l.id} d={curve(X.unit + W.unit, unitY.get(l.unit)!, X.leaf, leafY.get(l.id)!)} fill="none" stroke={color} strokeOpacity="0.25" strokeWidth="1.5" />
          ))}
        </svg>

        {/* subject hub */}
        <div className="absolute flex flex-col justify-center rounded-2xl px-4 py-3 text-white shadow-sm" style={{ left: X.hub, top: hubY - 44, width: W.hub, height: 88, background: color }}>
          <span className="text-[17px] font-semibold leading-tight">{SHORT[code]}</span>
          <span className="text-[12px] opacity-85">{qd}/{subjectQs.length} questions studied</span>
        </div>

        {/* units */}
        {units.map((u) => {
          const q = subjectQs.filter((x) => x[2] === u);
          const d = q.filter((x) => studied.has(x[0])).length;
          return (
            <div key={u} className="rd-soft absolute flex flex-col justify-center px-3.5" style={{ left: X.unit, top: unitY.get(u)! - 30, width: W.unit, height: 60, borderLeft: `3px solid ${color}` }}>
              <span className="truncate text-[13px] font-semibold">Unit {ROMAN[u]} · {UNIT_NAMES[code]?.[u]}</span>
              <span className="mt-1 flex items-center gap-2">
                <span className="rd-track h-1.5 flex-1"><span className="block h-full rounded-full" style={{ width: `${(d / Math.max(1, q.length)) * 100}%`, background: color }} /></span>
                <span className="rd-muted text-[11px] tabular-nums">{d}/{q.length}</span>
              </span>
            </div>
          );
        })}

        {/* lessons */}
        {lessons.map((l: Lesson) => {
          const p = ls[l.id];
          const m: Mastery | "done" = p?.read && mastery(l, p) !== "mastered" ? "done" : mastery(l, p);
          const sc = lessonScore(l, p);
          return (
            <Link key={l.id} href={`/lessons/${l.id}`} className="rd-row absolute flex items-center gap-2.5 rounded-xl px-2" style={{ left: X.leaf, top: leafY.get(l.id)! - 17, width: W.leaf, height: 34 }} title={`${l.title} · ${p?.read ? "Done" : MASTERY_LABEL[mastery(l, p)]}`}>
              <span className="grid h-5 w-5 flex-none place-content-center rounded-full text-[10px] font-bold text-white" style={{ background: M_COLOR[m], color: m === "new" ? "var(--r-muted)" : "#fff" }}>{p?.read ? "✓" : ""}</span>
              <span className={cn("min-w-0 flex-1 truncate text-[13.5px]", m === "new" && "rd-muted")}>{l.kind === "foundation" ? "Basics: " : ""}{l.title}</span>
              {sc.tried > 0 && <span className="rd-muted text-[11px] tabular-nums">{sc.pct}%</span>}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
