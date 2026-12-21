"use client";

import * as React from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { TI } from "@/components/tutor/answer";
import { TQS, qLabel, statusOf, tq, useTutor } from "@/lib/tutor/store";

type Kind = "study" | "review" | "test" | "mock" | "sprint" | "sheet" | "break";
interface Block { s: string; e: string; kind: Kind; t: string; qs?: string[]; note?: string }
interface Day { date: string; label: string; blocks: Block[] }

/** The real plan: 40 min tonight, about 12 h tomorrow with breaks, 3 h on exam morning. */
export const PLAN: Day[] = [
  { date: "2026-12-21", label: "Tonight · Mon 21", blocks: [
    { s: "20:20", e: "20:35", kind: "study", t: "Unit I · Calgon and breakpoint", qs: ["ch-s1-1", "ch-s1-2"] },
    { s: "20:35", e: "20:50", kind: "study", t: "Unit I · Hardness numerical", qs: ["ch-l1-3"] },
    { s: "20:50", e: "21:00", kind: "test", t: "Checkpoint · tonight's 3" },
    { s: "21:00", e: "21:00", kind: "break", t: "Dinner, then sleep by 10:30 (alarm 5:30)" },
  ] },
  { date: "2026-12-22", label: "Tomorrow · Tue 22", blocks: [
    { s: "06:00", e: "06:15", kind: "review", t: "Reviews due (last night's 3)" },
    { s: "06:15", e: "07:45", kind: "study", t: "Unit I · Ion exchange, purification (+10M), scales (+10M), Nalgonda, RO", qs: ["ch-l1-1", "ch-l1-4", "ch-l1-6", "ch-l1-2", "ch-l1-5"] },
    { s: "07:45", e: "07:55", kind: "test", t: "Checkpoint · Unit I" },
    { s: "07:55", e: "08:15", kind: "break", t: "Breakfast" },
    { s: "08:15", e: "08:50", kind: "study", t: "Unit II · Nernst, EMF numerical, galvanic cell (+10M)", qs: ["ch-s2-3", "ch-l2-1", "ch-l2-5"] },
    { s: "08:50", e: "09:30", kind: "study", t: "Unit II · Calomel electrode (+10M), cathodic protection (+10M)", qs: ["ch-l2-3", "ch-l2-4"] },
    { s: "09:30", e: "10:00", kind: "study", t: "Unit II · Corrosion: Fe vs Al, factors", qs: ["ch-s2-2", "ch-l2-2"] },
    { s: "10:00", e: "10:10", kind: "test", t: "Checkpoint · Unit II" },
    { s: "10:10", e: "10:20", kind: "break", t: "Break: water, stretch" },
    { s: "10:20", e: "11:00", kind: "study", t: "Unit III · Calorific value, fuels, refining", qs: ["ch-s3-1", "ch-s3-2", "ch-l3-3"] },
    { s: "11:00", e: "11:35", kind: "study", t: "Unit III · Cracking, DMFC", qs: ["ch-l3-4", "ch-l3-1"] },
    { s: "11:35", e: "12:05", kind: "study", t: "Unit III · Zinc–air, hythane and green hydrogen", qs: ["ch-l3-2", "ch-l3-5"] },
    { s: "12:05", e: "12:15", kind: "test", t: "Checkpoint · Unit III" },
    { s: "12:15", e: "12:40", kind: "review", t: "Reviews due (Units I–II coming back)" },
    { s: "12:40", e: "13:30", kind: "study", t: "Unit IV · Addition vs condensation (SAQ + LAQ together), free radical, PVC/Buna-S/Nylon", qs: ["ch-s4-3", "ch-l4-6", "ch-l4-2", "ch-l4-1"] },
    { s: "13:30", e: "14:30", kind: "break", t: "Lunch" },
    { s: "14:30", e: "15:20", kind: "study", t: "Unit IV · Tacticity, polyacetylene, PLA (SAQ + LAQ together)", qs: ["ch-l4-3", "ch-l4-4", "ch-s4-2", "ch-l4-5"] },
    { s: "15:20", e: "15:30", kind: "test", t: "Checkpoint · Unit IV" },
    { s: "15:30", e: "16:15", kind: "study", t: "Unit V · Raman (SAQ + LAQ together), UV–Visible", qs: ["ch-s5-2", "ch-l5-4", "ch-l5-2"] },
    { s: "16:15", e: "17:10", kind: "study", t: "Unit V · IR, glucose sensor, CO sensor, smart materials", qs: ["ch-l5-3", "ch-l5-1", "ch-l5-5", "ch-s5-3"] },
    { s: "17:10", e: "17:20", kind: "test", t: "Checkpoint · Unit V" },
    { s: "17:20", e: "17:35", kind: "break", t: "Snack" },
    { s: "17:35", e: "18:20", kind: "review", t: "Reviews due + Diagram sprint" },
    { s: "18:20", e: "19:05", kind: "mock", t: "Mock paper (44 min)" },
    { s: "19:05", e: "19:45", kind: "sheet", t: "Fix your leaks: redo Recall for every question under 90% (Morning sheet shows them)" },
    { s: "19:45", e: "20:30", kind: "review", t: "Mind maps: walk through all 5 units with eyes closed, then reviews due" },
    { s: "20:30", e: "21:30", kind: "break", t: "Dinner" },
    { s: "21:30", e: "22:30", kind: "review", t: "Leftovers: anything behind, then a second Mock if all done (no new reading after this)" },
    { s: "22:30", e: "22:30", kind: "break", t: "Sleep (alarm 5:30)" },
  ] },
  { date: "2026-12-23", label: "Exam morning · Wed 23", blocks: [
    { s: "06:00", e: "07:00", kind: "review", t: "Reviews due + Morning sheet (your leaks)" },
    { s: "07:00", e: "07:45", kind: "sprint", t: "Diagram sprint (all diagrams, 2 min each, just the labels)" },
    { s: "07:45", e: "08:30", kind: "sheet", t: "Master equations, once, slowly" },
    { s: "08:30", e: "09:00", kind: "review", t: "Mind maps, one glance per unit, then stop" },
    { s: "09:15", e: "09:15", kind: "break", t: "Leave for the exam" },
  ] },
];

const KIND: Record<Kind, string> = { study: "Study", review: "Review", test: "Checkpoint", mock: "Mock", sprint: "Diagrams", sheet: "Sheet", break: "" };
const at = (d: string, hm: string) => new Date(`${d}T${hm}:00`);
const t12 = (hm: string) => { const [h, m] = hm.split(":").map(Number); return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`; };

export function PlanView() {
  const store = useTutor();
  const [now, setNow] = React.useState(() => new Date());
  React.useEffect(() => { const t = setInterval(() => setNow(new Date()), 60e3); return () => clearInterval(t); }, []);
  const studied = (id: string) => (store.q[id]?.sessions.length ?? 0) > 0;
  const allQs = PLAN.flatMap((d) => d.blocks.flatMap((b) => b.qs ?? []));
  const doneN = allQs.filter(studied).length;
  // the block that should be happening now, and whether she is behind
  const flat = PLAN.flatMap((d) => d.blocks.map((b) => ({ d, b })));
  const cur = flat.find(({ d, b }) => at(d.date, b.s) <= now && now < at(d.date, b.e));
  const behind = flat.filter(({ d, b }) => b.qs && at(d.date, b.e) < now && b.qs.some((q) => !studied(q))).flatMap(({ b }) => b.qs!.filter((q) => !studied(q)));
  return (
    <div className="space-y-5">
      <section className="rd-card p-5 space-y-2">
        <div className="flex items-end justify-between gap-3">
          <div><p className="rd-label">The plan · tonight, tomorrow and exam morning</p><p className="rd-h">{doneN}/{allQs.length} questions recalled at least once</p></div>
        </div>
        <div className="rd-track"><div style={{ width: `${(100 * doneN) / allQs.length}%` }} /></div>
        <p className="rd-muted text-[14px]">A question counts here once you have done its Recall. Fast lane when short of time: skim Understand → Exam answer with blur → "Complete it" → Recall.</p>
        {behind.length > 0 && (
          <p className="rd-note text-[15px]"><strong>{behind.length} behind:</strong> {behind.map((id) => qLabel(tq(id)!)).join(", ")}. Don't redo the plan. Use the fast lane for the next block and fold these into the next review slot.</p>
        )}
      </section>
      {PLAN.map((d) => (
        <section key={d.date} className="space-y-2">
          <h3 className="rd-label px-1">{d.label}</h3>
          <ol className="tu-plan">
            {d.blocks.map((b, i) => {
              const isNow = cur?.b === b;
              const done = b.qs ? b.qs.every(studied) : at(d.date, b.e) < now;
              return (
                <li key={i} className={cn("tu-pblock", `k-${b.kind}`, isNow && "is-now", done && b.kind !== "break" && "is-done")}>
                  <span className="tu-ptime tabular-nums">{t12(b.s)}</span>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{KIND[b.kind] && <span className="rd-tag mr-2">{KIND[b.kind]}</span>}<TI text={b.t} noBlur />{isNow && <span className="rd-tag ml-2">now</span>}</p>
                    {b.qs && (
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {b.qs.map((id) => { const q = tq(id)!; const st = statusOf(store.q[id]); return (
                          <Link key={id} href={`/tutor/${id}`} className={cn("rd-pill", studied(id) && "is-good")}><span className={cn("tu-dot", `is-${st}`)} /><span>{qLabel(q).replace(/^Unit [IVX]+ · /, "")}</span></Link>
                        ); })}
                      </div>
                    )}
                    {b.kind === "review" && <Link href="/tutor#today" className="rd-pill mt-1.5">Open Today</Link>}
                    {b.kind === "test" && <Link href="/tutor#test" className="rd-pill mt-1.5">Open Quick test</Link>}
                    {b.kind === "mock" && <Link href="/tutor#mock" className="rd-pill mt-1.5">Open Mock</Link>}
                    {b.kind === "sprint" && <Link href="/tutor#sprint" className="rd-pill mt-1.5">Open Diagram sprint</Link>}
                    {b.kind === "sheet" && <Link href="/tutor#sheet" className="rd-pill mt-1.5">Open Morning sheet</Link>}
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      ))}
      <p className="rd-muted text-[13px] px-1">All {TQS.length} slip questions are in the plan, each exactly once.</p>
    </div>
  );
}
