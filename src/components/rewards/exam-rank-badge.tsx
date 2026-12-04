"use client";

/* eslint-disable @next/next/no-img-element */
import * as React from "react";
import { EXAM_TIERS, STEP_AT, rankOfStep, stepAt } from "@/lib/rewards/exam-rank";
import { badgeSrc } from "@/lib/rewards/catalog";
import { cn } from "@/lib/utils";

const ink = (c?: string) => (!c ? "#9CA3AF" : c === "#CBD5E1" ? "#64748B" : c);

/** An exam's rank badge: the same winged badges as your days and plans. */
export function ExamRankBadge({ step, size = 48, className, title }: { step: number; size?: number; className?: string; title?: string }) {
  const r = rankOfStep(step);
  if (!r.tier) return <span title={title ?? "Unrated"} style={{ width: size, height: size * 0.66 }} className={cn("inline-block shrink-0 rounded-full border border-dashed border-app-ink-muted/40", className)} />;
  return <img src={badgeSrc(r.tier.id)} alt={r.name} title={title ?? r.name} style={{ width: size, height: size * 0.66 }} className={cn("inline-block shrink-0 object-contain", className)} draggable={false} />;
}

/** Badge + name (+ what's next), for exam cards and Today. */
export function ExamRankChip({ pct, done, size = 44, showNext = true }: { pct: number; done?: number; size?: number; showNext?: boolean }) {
  const step = stepAt(pct, done);
  const r = rankOfStep(step);
  return (
    <span className="inline-flex items-center gap-1.5">
      <ExamRankBadge step={step} size={size} />
      <span className="leading-tight">
        <span className="block text-[13px] font-bold uppercase tracking-wide" style={{ color: ink(r.tier?.color) }}>{r.name}</span>
        {showNext && <span className="block text-[10px] text-app-ink-muted">{r.nextAt === null ? "Top rank" : `${rankOfStep(step + 1).name} at ${r.nextAt}%`}</span>}
      </span>
    </span>
  );
}

/** The ladder for one exam: your rank, what's next, and every tier in a row. */
export function ExamRankLadder({ pct, done }: { pct: number; done?: number }) {
  const step = stepAt(pct, done);
  const r = rankOfStep(step);
  const next = r.nextAt === null ? null : rankOfStep(step + 1);
  const color = r.tier?.color ?? "#D1D5DB";
  return (
    <div className="flex flex-wrap items-center gap-4 rounded-2xl px-4 py-3 text-white" style={{ background: `radial-gradient(ellipse at 12% 50%, ${color}44 0%, #10141c 55%, #0a0d12 100%)` }}>
      <div className="flex items-center gap-3">
        <ExamRankBadge step={step} size={110} className="drop-shadow-[0_8px_16px_rgba(0,0,0,.5)]" />
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-white/50">Exam rank</p>
          <p className="font-display text-2xl font-bold uppercase tracking-wide" style={{ color, textShadow: r.tier ? `0 0 16px ${color}66` : undefined }}>{r.name}</p>
          <p className="text-[11px] text-white/60">{next ? `${next.name} at ${r.nextAt}% ready · you're at ${pct}%` : "Fully ready. Nothing above this."}</p>
        </div>
      </div>
      <div className="ml-auto flex items-end gap-1">
        {EXAM_TIERS.map((t, i) => {
          const reached = step >= i;
          return (
            <span key={t.id} className={cn("flex flex-col items-center gap-0.5", !reached && "opacity-30 grayscale")} title={`${t.name} at ${STEP_AT[i]}%`}>
              <ExamRankBadge step={i} size={i === step ? 46 : 32} />
              <span className="text-[9px] font-semibold uppercase tracking-wide" style={{ color: reached ? ink(t.color) : undefined }}>{t.name}</span>
            </span>
          );
        })}
      </div>
    </div>
  );
}
