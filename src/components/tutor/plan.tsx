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
  { date: "2026-12-22", label: "Today · Tue 22 (from 12:30)", blocks: [
    { s: "12:30", e: "12:35", kind: "study", t: "Unit I · Calgon conditioning (SAQ 1) · ~5 min", qs: ["ch-s1-1"] },
    { s: "12:35", e: "12:39", kind: "study", t: "Unit I · Breakpoint chlorination (SAQ 2) · ~4 min", qs: ["ch-s1-2"] },
    { s: "12:39", e: "12:48", kind: "study", t: "Unit I · Hardness numerical (LAQ 3) · ~9 min (stop at the 10M bar today)", qs: ["ch-l1-3"] },
    { s: "12:48", e: "13:07", kind: "study", t: "Unit I · Ion exchange (LAQ 1) · ~19 min (stop at the 10M bar today)", qs: ["ch-l1-1"] },
    { s: "13:07", e: "13:16", kind: "study", t: "Unit I · Water purification (LAQ 4) · ~9 min (stop at the 10M bar today)", qs: ["ch-l1-4"] },
    { s: "13:16", e: "13:34", kind: "study", t: "Unit I · Scales and sludges (LAQ 6) · ~18 min (stop at the 10M bar today)", qs: ["ch-l1-6"] },
    { s: "13:34", e: "13:45", kind: "study", t: "Unit I · Nalgonda technique (LAQ 2) · ~11 min (stop at the 10M bar today)", qs: ["ch-l1-2"] },
    { s: "13:45", e: "13:57", kind: "study", t: "Unit I · Reverse osmosis (LAQ 5) · ~12 min (stop at the 10M bar today)", qs: ["ch-l1-5"] },
    { s: "13:57", e: "14:05", kind: "test", t: "Checkpoint · Unit I" },
    { s: "14:05", e: "14:35", kind: "break", t: "Lunch (30 min)" },
    { s: "14:35", e: "14:44", kind: "study", t: "Unit II · Nernst equation (SAQ 3) · ~9 min", qs: ["ch-s2-3"] },
    { s: "14:44", e: "15:06", kind: "study", t: "Unit II · Daniell cell EMF (LAQ 1) · ~22 min (incl. 8 for 10M)", qs: ["ch-l2-1"] },
    { s: "15:06", e: "15:30", kind: "study", t: "Unit II · Galvanic cell (LAQ 5) · ~24 min (incl. 6 for 10M)", qs: ["ch-l2-5"] },
    { s: "15:30", e: "15:35", kind: "study", t: "Unit II · Fe vs Al corrosion (SAQ 2) · ~5 min", qs: ["ch-s2-2"] },
    { s: "15:35", e: "15:49", kind: "study", t: "Unit II · Cathodic protection (LAQ 4) · ~14 min (incl. 3 for 10M)", qs: ["ch-l2-4"] },
    { s: "15:49", e: "16:10", kind: "study", t: "Unit II · Calomel electrode (LAQ 3) · ~21 min (incl. 5 for 10M)", qs: ["ch-l2-3"] },
    { s: "16:10", e: "16:30", kind: "study", t: "Unit II · Factors of corrosion (LAQ 2) · ~20 min (incl. 9 for 10M)", qs: ["ch-l2-2"] },
    { s: "16:30", e: "16:38", kind: "test", t: "Checkpoint · Unit II" },
    { s: "16:38", e: "16:46", kind: "study", t: "Unit III · HCV vs LCV (SAQ 1) · ~8 min", qs: ["ch-s3-1"] },
    { s: "16:46", e: "16:52", kind: "study", t: "Unit III · Classification of fuels (SAQ 2) · ~6 min", qs: ["ch-s3-2"] },
    { s: "16:52", e: "17:09", kind: "study", t: "Unit III · Petroleum refining (LAQ 3) · ~17 min (incl. 6 for 10M)", qs: ["ch-l3-3"] },
    { s: "17:09", e: "17:26", kind: "study", t: "Unit III · Catalytic cracking (LAQ 4) · ~17 min (incl. 6 for 10M)", qs: ["ch-l3-4"] },
    { s: "17:26", e: "17:44", kind: "study", t: "Unit III · DMFC (LAQ 1) · ~18 min (incl. 5 for 10M)", qs: ["ch-l3-1"] },
    { s: "17:44", e: "18:05", kind: "study", t: "Unit III · Zinc–air battery (LAQ 2) · ~21 min (incl. 6 for 10M)", qs: ["ch-l3-2"] },
    { s: "18:05", e: "18:24", kind: "study", t: "Unit III · Hythane and green H₂ (LAQ 5) · ~19 min (incl. 7 for 10M)", qs: ["ch-l3-5"] },
    { s: "18:24", e: "18:32", kind: "test", t: "Checkpoint · Unit III" },
    { s: "18:32", e: "18:36", kind: "study", t: "Unit IV · Addition vs condensation (SAQ 3) · ~4 min", qs: ["ch-s4-3"] },
    { s: "18:36", e: "18:51", kind: "study", t: "Unit IV · Addition vs condensation (LAQ) (LAQ 6) · ~15 min (incl. 6 for 10M)", qs: ["ch-l4-6"] },
    { s: "18:51", e: "19:11", kind: "study", t: "Unit IV · Free-radical polymerisation (LAQ 2) · ~20 min (incl. 7 for 10M)", qs: ["ch-l4-2"] },
    { s: "19:11", e: "19:30", kind: "study", t: "Unit IV · PVC, Buna-S, Nylon-6,6 (LAQ 1) · ~19 min (incl. 6 for 10M)", qs: ["ch-l4-1"] },
    { s: "19:30", e: "19:47", kind: "study", t: "Unit IV · Classification and tacticity (LAQ 3) · ~17 min (incl. 7 for 10M)", qs: ["ch-l4-3"] },
    { s: "19:47", e: "19:50", kind: "study", t: "Unit IV · PLA applications (SAQ 2) · ~3 min", qs: ["ch-s4-2"] },
    { s: "19:50", e: "20:08", kind: "study", t: "Unit IV · Biodegradable PLA (LAQ 5) · ~18 min (incl. 7 for 10M)", qs: ["ch-l4-5"] },
    { s: "20:08", e: "20:28", kind: "study", t: "Unit IV · Conducting polyacetylene (LAQ 4) · ~20 min (incl. 7 for 10M)", qs: ["ch-l4-4"] },
    { s: "20:28", e: "20:36", kind: "test", t: "Checkpoint · Unit IV" },
    { s: "20:36", e: "21:06", kind: "break", t: "Dinner (30 min)" },
    { s: "21:06", e: "21:10", kind: "study", t: "Unit V · Raman principle (SAQ 2) · ~4 min", qs: ["ch-s5-2"] },
    { s: "21:10", e: "21:21", kind: "study", t: "Unit V · Raman: cancer cells (LAQ 4) · ~11 min (stop at the 10M bar today)", qs: ["ch-l5-4"] },
    { s: "21:21", e: "21:34", kind: "study", t: "Unit V · UV–Visible and dyes (LAQ 2) · ~13 min (stop at the 10M bar today)", qs: ["ch-l5-2"] },
    { s: "21:34", e: "21:38", kind: "study", t: "Unit V · Smart materials (SAQ 3) · ~4 min", qs: ["ch-s5-3"] },
    { s: "21:38", e: "21:50", kind: "study", t: "Unit V · IR: night vision, security (LAQ 3) · ~12 min (stop at the 10M bar today)", qs: ["ch-l5-3"] },
    { s: "21:50", e: "22:02", kind: "study", t: "Unit V · Glucose biosensor (LAQ 1) · ~12 min (stop at the 10M bar today)", qs: ["ch-l5-1"] },
    { s: "22:02", e: "22:16", kind: "study", t: "Unit V · CO sensors (LAQ 5) · ~14 min (stop at the 10M bar today)", qs: ["ch-l5-5"] },
    { s: "22:16", e: "22:24", kind: "test", t: "Checkpoint · Unit V" },
    { s: "22:24", e: "22:24", kind: "break", t: "Sleep (alarm 5:30)" },
  ] },
  { date: "2026-12-23", label: "Exam morning · Wed 23", blocks: [
    { s: "06:00", e: "06:40", kind: "study", t: "Unit I · 10-mark extras (the 'For 10 marks' part of each Unit I lesson)", qs: ["ch-l1-3", "ch-l1-1", "ch-l1-4", "ch-l1-6", "ch-l1-2", "ch-l1-5"] },
    { s: "06:40", e: "07:15", kind: "study", t: "Unit V · 10-mark extras (the 'For 10 marks' part of each Unit V lesson)", qs: ["ch-l5-4", "ch-l5-2", "ch-l5-3", "ch-l5-1", "ch-l5-5"] },
    { s: "07:15", e: "07:55", kind: "review", t: "Reviews due + Morning sheet (your leaks)" },
    { s: "07:55", e: "08:30", kind: "sprint", t: "Diagram sprint (all diagrams, just the labels)" },
    { s: "08:30", e: "09:00", kind: "sheet", t: "Master equations + mind maps, then stop" },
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
