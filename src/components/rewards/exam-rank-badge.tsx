"use client";

import * as React from "react";
import { EXAM_TIERS, ExamRank, rankOfStep } from "@/lib/rewards/exam-rank";
import { cn } from "@/lib/utils";

/**
 * Original exam-rank emblem: a round medal on two ribbon tails, an open book in the middle,
 * 1-3 stars on the ribbon for the division. Higher tiers get an outer ring, then a crest; Radiant gets a sunburst.
 */
export function ExamRankBadge({ step, size = 48, className, title }: { step: number; size?: number; className?: string; title?: string }) {
  const r: ExamRank = rankOfStep(step);
  const uid = React.useId().replace(/:/g, "");
  const t = r.tier ?? { color: "#9CA3AF", light: "#E5E7EB", dark: "#6B7280", id: "iron" as const, name: "Unrated" };
  const level = r.tier ? EXAM_TIERS.findIndex((x) => x.id === r.tier!.id) : -1; // 0..7
  const radiant = r.step === 21;
  const unrated = r.step < 0;
  const star = (cx: number, cy: number, s: number) => {
    const p: string[] = [];
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const rr = i % 2 ? s * 0.45 : s;
      p.push(`${(cx + rr * Math.cos(a)).toFixed(2)},${(cy + rr * Math.sin(a)).toFixed(2)}`);
    }
    return p.join(" ");
  };
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} role="img" aria-label={title ?? r.name} className={cn("shrink-0", unrated && "opacity-40", className)}>
      <title>{title ?? r.name}</title>
      <defs>
        <linearGradient id={`m${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={t.light} />
          <stop offset="0.5" stopColor={t.color} />
          <stop offset="1" stopColor={t.dark} />
        </linearGradient>
        <radialGradient id={`g${uid}`} cx="0.5" cy="0.45" r="0.6">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.9" />
          <stop offset="0.35" stopColor={t.light} />
          <stop offset="1" stopColor={t.dark} />
        </radialGradient>
        <radialGradient id={`h${uid}`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor={t.color} stopOpacity="0.55" />
          <stop offset="1" stopColor={t.color} stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* glow for the top tiers */}
      {level >= 4 && <circle cx="50" cy="42" r="48" fill={`url(#h${uid})`} />}

      {/* Radiant: sunburst */}
      {radiant &&
        Array.from({ length: 16 }, (_, i) => {
          const a = (i * Math.PI) / 8;
          const long = i % 2 === 0;
          const r1 = 30, r2 = long ? 49 : 41;
          return <line key={i} x1={50 + r1 * Math.cos(a)} y1={42 + r1 * Math.sin(a)} x2={50 + r2 * Math.cos(a)} y2={42 + r2 * Math.sin(a)} stroke={t.color} strokeWidth={long ? 3.2 : 2} strokeLinecap="round" />;
        })}

      {/* ribbon tails */}
      <path d="M34 58 L26 92 L36 85 L42 94 L48 62 Z" fill={t.dark} />
      <path d="M66 58 L74 92 L64 85 L58 94 L52 62 Z" fill={t.dark} />
      <path d="M36 60 L30 86 L37 81 L42 88 L46 63 Z" fill={t.color} opacity="0.85" />
      <path d="M64 60 L70 86 L63 81 L58 88 L54 63 Z" fill={t.color} opacity="0.85" />

      {/* crest for Diamond and up: three small points on top */}
      {level >= 5 && !radiant && (
        <path d="M38 17 L42 6 L46 14 L50 3 L54 14 L58 6 L62 17 Z" fill={`url(#m${uid})`} stroke={t.dark} strokeWidth="1" />
      )}
      {radiant && <path d="M36 18 L40 4 L45 13 L50 0 L55 13 L60 4 L64 18 Z" fill={`url(#m${uid})`} stroke={t.dark} strokeWidth="1" />}

      {/* medal */}
      <circle cx="50" cy="42" r="27" fill={`url(#m${uid})`} stroke={t.dark} strokeWidth="1.5" />
      {level >= 3 && <circle cx="50" cy="42" r="31" fill="none" stroke={t.color} strokeWidth="1.6" strokeDasharray={level >= 6 ? "none" : "3 3"} />}
      <circle cx="50" cy="42" r="20" fill={`url(#g${uid})`} stroke={t.dark} strokeOpacity="0.6" strokeWidth="1" />

      {/* open book */}
      <path d="M50 37 C45 33 39 33 35 35 L35 50 C39 48 45 48 50 52 Z" fill="#ffffff" fillOpacity="0.92" stroke={t.dark} strokeWidth="1.1" strokeLinejoin="round" />
      <path d="M50 37 C55 33 61 33 65 35 L65 50 C61 48 55 48 50 52 Z" fill="#ffffff" fillOpacity="0.78" stroke={t.dark} strokeWidth="1.1" strokeLinejoin="round" />
      <line x1="50" y1="37" x2="50" y2="52" stroke={t.dark} strokeWidth="1.1" />

      {/* division stars on the ribbon */}
      {!radiant &&
        !unrated &&
        Array.from({ length: r.div }, (_, i) => {
          const xs = r.div === 1 ? [50] : r.div === 2 ? [44, 56] : [40, 50, 60];
          return <polygon key={i} points={star(xs[i], 78, 4.6)} fill="#ffffff" stroke={t.dark} strokeWidth="0.8" />;
        })}
      {radiant && <polygon points={star(50, 79, 7)} fill="#ffffff" stroke={t.dark} strokeWidth="0.9" />}
    </svg>
  );
}

/** Badge + name + progress to the next step, for exam cards and the exam page. */
export function ExamRankChip({ pct, size = 44, showNext = true }: { pct: number; size?: number; showNext?: boolean }) {
  const step = Math.max(-1, Math.min(21, pct >= 100 ? 21 : pct <= 0 ? -1 : Math.min(20, Math.floor((pct * 21) / 100))));
  const r = rankOfStep(step);
  const color = r.tier?.id === "silver" ? "#64748B" : r.tier?.color ?? "#9CA3AF";
  return (
    <span className="inline-flex items-center gap-1.5">
      <ExamRankBadge step={step} size={size} />
      <span className="leading-tight">
        <span className="block text-[13px] font-bold uppercase tracking-wide" style={{ color }}>{r.name}</span>
        {showNext && <span className="block text-[10px] text-app-ink-muted">{r.nextAt === null ? "Top rank" : `${rankOfStep(step + 1).name} at ${r.nextAt}%`}</span>}
      </span>
    </span>
  );
}

/** The whole ladder for one exam: the tiers in a row, how far you are, and what's next. */
export function ExamRankLadder({ pct }: { pct: number }) {
  const step = pct >= 100 ? 21 : pct <= 0 ? -1 : Math.min(20, Math.floor((pct * 21) / 100));
  const r = rankOfStep(step);
  const next = r.nextAt === null ? null : rankOfStep(step + 1);
  return (
    <div className="flex flex-wrap items-center gap-4 rounded-2xl bg-[#12161d] px-4 py-3 text-white">
      <div className="flex items-center gap-3">
        <ExamRankBadge step={step} size={72} />
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-white/50">Exam rank</p>
          <p className="font-display text-2xl font-bold uppercase tracking-wide" style={{ color: r.tier?.color ?? "#D1D5DB" }}>{r.name}</p>
          <p className="text-[11px] text-white/60">{next ? `${next.name} at ${r.nextAt}% ready · you're at ${pct}%` : "Fully ready. Nothing above this."}</p>
        </div>
      </div>
      <div className="ml-auto flex items-end gap-1.5">
        {EXAM_TIERS.map((t, i) => {
          const first = i * 3; // first step of this tier
          const reached = step >= first;
          const here = r.tier?.id === t.id;
          return (
            <span key={t.id} className={cn("flex flex-col items-center gap-0.5", !reached && "opacity-30 grayscale")} title={`${t.name}${t.id === "radiant" ? " at 100%" : ` from ${Math.ceil((first * 100) / 21)}%`}`}>
              <ExamRankBadge step={t.id === "radiant" ? 21 : here ? step : Math.min(first + 2, 20)} size={here ? 40 : 30} />
              <span className="text-[9px] font-semibold uppercase tracking-wide" style={{ color: reached ? t.color : undefined }}>{t.name}</span>
            </span>
          );
        })}
      </div>
    </div>
  );
}
