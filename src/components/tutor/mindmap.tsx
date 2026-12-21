"use client";

import * as React from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { TI } from "@/components/tutor/answer";
import { TQS, TUTOR, TutorQ, lastScore, statusOf, useTutor } from "@/lib/tutor/store";

/** Short topic names for the map nodes (the full question is one tap away). */
const TOPIC: Record<string, string> = {
  "ch-s1-1": "Calgon conditioning", "ch-s1-2": "Breakpoint chlorination", "ch-l1-1": "Ion exchange", "ch-l1-2": "Nalgonda technique",
  "ch-l1-3": "Hardness numerical", "ch-l1-4": "Water purification", "ch-l1-5": "Reverse osmosis", "ch-l1-6": "Scales and sludges",
  "ch-s2-2": "Fe vs Al corrosion", "ch-s2-3": "Nernst equation", "ch-l2-1": "Daniell cell EMF", "ch-l2-2": "Factors of corrosion",
  "ch-l2-3": "Calomel electrode", "ch-l2-4": "Cathodic protection", "ch-l2-5": "Galvanic cell",
  "ch-s3-1": "HCV vs LCV", "ch-s3-2": "Classification of fuels", "ch-l3-1": "DMFC", "ch-l3-2": "Zinc–air battery",
  "ch-l3-3": "Petroleum refining", "ch-l3-4": "Catalytic cracking", "ch-l3-5": "Hythane and green H_{2}",
  "ch-s4-2": "PLA applications", "ch-s4-3": "Addition vs condensation", "ch-l4-1": "PVC, Buna-S, Nylon-6,6", "ch-l4-2": "Free-radical polymerisation",
  "ch-l4-3": "Classification and tacticity", "ch-l4-4": "Conducting polyacetylene", "ch-l4-5": "Biodegradable PLA", "ch-l4-6": "Addition vs condensation (LAQ)",
  "ch-s5-2": "Raman principle", "ch-s5-3": "Smart materials", "ch-l5-1": "Glucose biosensor", "ch-l5-2": "UV–Visible and dyes",
  "ch-l5-3": "IR: night vision, security", "ch-l5-4": "Raman: cancer cells", "ch-l5-5": "CO sensors",
};
export const topicOf = (q: TutorQ) => TOPIC[q.id] ?? q.q;
const ROMAN = ["I", "II", "III", "IV", "V"];

function useWidth<T extends HTMLElement>() {
  const ref = React.useRef<T>(null);
  const [w, setW] = React.useState(0);
  React.useEffect(() => {
    const el = ref.current; if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth)); ro.observe(el); setW(el.clientWidth);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

/** Unit mind map: unit → each question → what the answer must contain (its mark map). Node colour = your status. */
export function UnitMindMap({ unit }: { unit: number }) {
  const store = useTutor();
  const qs = TQS.filter((q) => q.unit === unit);
  const [ref, w] = useWidth<HTMLDivElement>();
  const wide = w >= 760;
  const ROW = 30, PAD = 14;
  const rows = qs.map((q) => Math.max(1, q.markmap.length));
  const heights = rows.map((r) => r * ROW + PAD);
  const H = heights.reduce((a, b) => a + b, 0) + 10;
  const tops: number[] = []; heights.reduce((acc, h, i) => { tops[i] = acc; return acc + h; }, 5);
  const X0 = 0, W0 = 170, X1 = 210, W1 = 230, X2 = X1 + W1 + 40;
  const cx0 = X0 + W0, cy0 = H / 2;
  return (
    <div ref={ref} className="tu-map">
      {wide ? (
        <div className="relative" style={{ height: H }}>
          <svg className="absolute inset-0" width={w} height={H} aria-hidden>
            {qs.map((q, i) => {
              const y = tops[i] + heights[i] / 2;
              return (
                <g key={q.id}>
                  <path d={`M${cx0},${cy0} C${cx0 + 25},${cy0} ${X1 - 25},${y} ${X1},${y}`} className="tu-link" />
                  {q.markmap.map((_, j) => {
                    const ly = tops[i] + PAD / 2 + j * ROW + ROW / 2;
                    return <path key={j} d={`M${X1 + W1},${y} C${X1 + W1 + 20},${y} ${X2 - 20},${ly} ${X2},${ly}`} className="tu-link is-thin" />;
                  })}
                </g>
              );
            })}
          </svg>
          <div className="tu-node is-root absolute" style={{ left: X0, top: cy0 - 38, width: W0 }}>
            <span className="rd-label block">Unit {ROMAN[unit - 1]}</span>{TUTOR.units[String(unit)]}
          </div>
          {qs.map((q, i) => {
            const y = tops[i] + heights[i] / 2;
            const st = statusOf(store.q[q.id]); const ls = lastScore(store.q[q.id]);
            return (
              <React.Fragment key={q.id}>
                <Link href={`/tutor/${q.id}`} className={cn("tu-node absolute", `st-${st}`, store.q[q.id]?.illusion && "st-illusion")} style={{ left: X1, top: y - 22, width: W1 }}>
                  <span className="rd-label block">{q.kind === "saq" ? "SAQ" : "LAQ"} {q.no}{ls !== null ? ` · ${Math.round(ls * 100)}%` : ""}</span>
                  <span className="block truncate"><TI text={topicOf(q)} noBlur /></span>
                </Link>
                {q.markmap.map(([t, m], j) => (
                  <div key={j} className="tu-leaf absolute" style={{ left: X2, top: tops[i] + PAD / 2 + j * ROW + 3, width: Math.max(160, w - X2 - 4) }}>
                    <span className="truncate"><TI text={t} noBlur /></span><span className="tu-m">{m}</span>
                  </div>
                ))}
              </React.Fragment>
            );
          })}
        </div>
      ) : (
        <div className="space-y-3">
          <div className="tu-node is-root"><span className="rd-label block">Unit {ROMAN[unit - 1]}</span>{TUTOR.units[String(unit)]}</div>
          <ul className="tu-tree">
            {qs.map((q) => { const st = statusOf(store.q[q.id]); return (
              <li key={q.id}>
                <Link href={`/tutor/${q.id}`} className={cn("tu-node", `st-${st}`, store.q[q.id]?.illusion && "st-illusion")}>
                  <span className="rd-label block">{q.kind === "saq" ? "SAQ" : "LAQ"} {q.no}</span><TI text={topicOf(q)} noBlur />
                </Link>
                <ul className="tu-tree">{q.markmap.map(([t, m], j) => <li key={j}><div className="tu-leaf"><span><TI text={t} noBlur /></span><span className="tu-m">{m}</span></div></li>)}</ul>
              </li>
            ); })}
          </ul>
        </div>
      )}
      <div className="mt-3 flex flex-wrap gap-3 text-[13px] rd-muted">
        <span className="flex items-center gap-1.5"><span className="tu-dot" /> Not started</span>
        <span className="flex items-center gap-1.5"><span className="tu-dot is-learning" /> Learning</span>
        <span className="flex items-center gap-1.5"><span className="tu-dot is-ready" /> Exam-ready</span>
        <span className="flex items-center gap-1.5"><span className="tu-dot is-illusion" /> Illusion alert</span>
        <span>Leaves = what the answer must contain, with marks</span>
      </div>
    </div>
  );
}

/** One question as a map: question in the middle, its answer parts around it. Used at the top of Recall as a structure cue. */
export function AnswerMap({ q }: { q: TutorQ }) {
  if (!q.markmap.length) return null;
  return (
    <div className="tu-amap">
      <div className="tu-node is-root"><TI text={topicOf(q)} noBlur /></div>
      <div className="tu-amap-legs">
        {q.markmap.map(([t, m], i) => <div key={i} className="tu-leaf"><span className="rd-stepn">{i + 1}</span><span><TI text={t} noBlur /></span><span className="tu-m">{m}</span></div>)}
      </div>
    </div>
  );
}
