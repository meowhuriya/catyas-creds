"use client";

/* eslint-disable @next/next/no-img-element */
import * as React from "react";
import { CalendarClock, ChevronRight, Flame, RotateCcw, Trash2, Trophy } from "lucide-react";
import { FocusDay, FocusTask, addDays, moveTasks, removeTasksById, spreadTasks, taskMinutes } from "@/lib/focus/store";
import { MIN_TASKS, PlanSummary, dayRank, goldStreak, nextStep, planOver, planSummaries } from "@/lib/rewards/day-rank";
import { useBadges, tierRank } from "@/lib/rewards/badges";
import { TIERS, Tier, badgeSrc, tierById } from "@/lib/rewards/catalog";
import { todayKey } from "@/lib/notes/study";
import { cn } from "@/lib/utils";

const ink = (c: string) => (c === "#CBD5E1" ? "#94A3B8" : c);

export function RankImg({ tier, size = 40, dim, ghost, className }: { tier: Tier | null; size?: number; dim?: boolean; ghost?: boolean; className?: string }) {
  // ghost: no rank yet, so show the first badge greyed out instead of an empty circle: it is what you are playing for.
  if (!tier && ghost) return <img src={badgeSrc("iron")} alt="Not ranked yet" title="Not ranked yet" style={{ width: size, height: size * 0.66 }} className={cn("inline-block object-contain opacity-35 grayscale", className)} draggable={false} />;
  if (!tier) return <span style={{ width: size, height: size * 0.66 }} className={cn("inline-block rounded-full border border-dashed border-app-ink-muted/30", className)} />;
  return <img src={badgeSrc(tier)} alt={tierById(tier).name} title={tierById(tier).name} style={{ width: size, height: size * 0.66 }} className={cn("inline-block object-contain", dim && "opacity-30 grayscale", className)} draggable={false} />;
}

/* ---------------- today's rank ---------------- */
export function TodayRankCard({
  days,
  goalMin,
  onFocus,
  onOpenDay,
}: {
  days: Record<string, FocusDay>;
  goalMin: number;
  onFocus: (t: FocusTask) => void;
  onOpenDay: (k: string) => void;
}) {
  const today = todayKey();
  const day = days[today];
  const r = dayRank(day, goalMin);
  const step = nextStep(day, goalMin);
  const t = r.tier ? tierById(r.tier) : null;
  const nextT = step ? tierById(step.tier) : null;
  const streak = goldStreak(days, today, goalMin);
  const badges = useBadges();
  const dayBadges = badges.filter((b) => b.kind === "day");
  const best = dayBadges.reduce<Tier | null>((a, b) => (!a || tierRank(b.tier) > tierRank(a) ? b.tier : a), null);
  const history = Array.from({ length: 14 }, (_, i) => addDays(today, i - 13));
  const color = t?.color ?? "#6B7280";

  return (
    <section className="vc-tile overflow-hidden p-0">
      <div className="relative flex flex-wrap items-center gap-5 overflow-hidden px-5 py-5 text-white" style={{ background: `radial-gradient(ellipse at 18% 50%, ${color}55 0%, #10141c 55%, #0a0d12 100%)` }}>
        <span aria-hidden className="pointer-events-none absolute inset-y-0 left-[38%] w-px bg-white/10" />
        <div className="relative flex h-[96px] w-[150px] shrink-0 items-center justify-center">
          <span aria-hidden className="absolute h-20 w-32 rounded-full blur-2xl" style={{ background: `radial-gradient(closest-side, ${color}99, transparent)` }} />
          <RankImg tier={r.tier} ghost size={140} className="relative drop-shadow-[0_10px_20px_rgba(0,0,0,.5)]" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-bold uppercase tracking-[0.35em] text-white/60">Today&apos;s rank</p>
          <p className="font-display text-3xl font-bold uppercase tracking-[0.08em]" style={{ color: t ? color : "#E5E7EB", textShadow: t ? `0 0 18px ${color}66` : undefined }}>
            {t ? t.name : r.rankable ? "Unranked" : "Not ranked yet"}
          </p>
          <p className="mt-0.5 text-sm text-white/75">
            {r.total === 0
              ? `Plan at least ${MIN_TASKS} to-dos to get ranked today.`
              : !r.rankable
                ? `${MIN_TASKS - r.total} more to-do${MIN_TASKS - r.total === 1 ? "" : "s"} on your list and today gets ranked.`
                : `${r.done}/${r.total} to-dos · ${r.pct}% of today's work done${r.goalMet ? " · focus goal hit" : ""}`}
          </p>
          {r.rankable && (
            <div className="mt-2 h-1.5 w-full max-w-sm overflow-hidden rounded-full bg-white/10">
              <div className="h-full rounded-full transition-all" style={{ width: `${r.pct}%`, background: `linear-gradient(90deg, ${color}, ${nextT?.color ?? color})` }} />
            </div>
          )}
        </div>
        <div className="flex shrink-0 gap-4 text-center">
          <div>
            <p className="flex items-center justify-center gap-1 font-display text-2xl leading-none"><Flame className="h-4 w-4 text-amber-400" />{streak}</p>
            <p className="mt-1 text-[10px] uppercase tracking-wider text-white/50">Sovereign streak</p>
          </div>
          <div>
            <div className="flex h-6 items-center justify-center"><RankImg tier={best} size={34} /></div>
            <p className="mt-1 text-[10px] uppercase tracking-wider text-white/50">Best day</p>
          </div>
        </div>
      </div>

      <div className="space-y-4 p-5">
        {step && nextT && (
          <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-[var(--ctl-fill)] p-3">
            <RankImg tier={step.tier} size={46} />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-app-ink">
                {step.tier === "grandmaster"
                  ? `Focus ${step.needMin} more minute${step.needMin === 1 ? "" : "s"} for Grand Archon`
                  : `${step.tasks.length === 1 ? "One to-do" : `${step.tasks.length} to-dos`} away from ${nextT.name}`}
              </p>
              {step.tasks.length > 0 && (
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {step.tasks.map((x) => (
                    <button key={x.id} onClick={() => onFocus(x)} className="inline-flex max-w-full items-center gap-1 truncate rounded-full bg-app-surface px-2.5 py-1 text-[11px] font-medium text-app-ink hover:text-[var(--color-accent)]">
                      <span className="truncate">{x.title}</span> <span className="shrink-0 text-app-ink-muted">~{taskMinutes(x)}m</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        <div>
          <div className="mb-2 flex items-baseline justify-between">
            <p className="text-xs font-semibold text-app-ink">Last 14 days</p>
            <p className="text-[11px] text-app-ink-muted">{dayBadges.length} ranked day{dayBadges.length === 1 ? "" : "s"} so far · 7 days in a row at Golden Sovereign or higher = Celestial Challenger</p>
          </div>
          <div className="grid grid-cols-7 gap-1.5 sm:grid-cols-14">
            {history.map((k) => {
              const dr = dayRank(days[k], goalMin);
              return (
                <button key={k} onClick={() => onOpenDay(k)} title={`${new Date(k + "T00:00:00").toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "short" })}: ${dr.tier ? tierById(dr.tier).name : dr.total ? "unranked" : "no plan"} · ${dr.done}/${dr.total}`}
                  className={cn("flex flex-col items-center gap-0.5 rounded-xl py-1.5 hover:bg-[var(--ctl-fill)]", k === today && "ring-1 ring-app-accent")}>
                  <span className="flex h-5 items-center"><RankImg tier={dr.tier} size={30} /></span>
                  <span className="text-[10px] font-semibold uppercase text-app-ink-muted">{new Date(k + "T00:00:00").toLocaleDateString(undefined, { weekday: "narrow" })}</span>
                  <span className="text-[9px] tabular-nums text-app-ink-muted">{dr.total ? `${dr.pct}%` : "–"}</span>
                </button>
              );
            })}
          </div>
        </div>

        <details className="text-xs text-app-ink-muted">
          <summary className="cursor-pointer font-medium text-app-ink">How ranks work</summary>
          <div className="mt-2 flex flex-wrap gap-2">
            {TIERS.filter((x) => x.at <= 100).map((x) => (
              <span key={x.id} className="inline-flex items-center gap-1 rounded-full bg-[var(--ctl-fill)] py-0.5 pl-1 pr-2">
                <RankImg tier={x.id} size={26} /> <b style={{ color: ink(x.color) }}>{x.name}</b> {x.at}%
              </span>
            ))}
          </div>
          <p className="mt-2">A day is ranked by how much of its planned work you finish (bigger to-dos count more), once it has {MIN_TASKS}+ to-dos. All done plus your daily focus goal = <b>Grand Archon</b>. Seven Golden Sovereign-or-better days in a row = <b>Celestial Challenger</b>. Plans earn ranks too, and finishing a plan with every to-do on time is Grand Archon.</p>
        </details>
      </div>
    </section>
  );
}

/* ---------------- your plans ---------------- */
export function PlansCard({ days, goalMin, onOpenDay, onToast }: { days: Record<string, FocusDay>; goalMin: number; onOpenDay: (k: string) => void; onToast: (title: string, text: string) => void }) {
  const today = todayKey();
  const plans = planSummaries(days, today);
  const [showOld, setShowOld] = React.useState(false);
  const live = plans.filter((p) => !planOver(p, today));
  const old = plans.filter((p) => planOver(p, today));
  if (!plans.length)
    return (
      <section className="vc-tile space-y-1 p-5">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-app-ink"><CalendarClock className="h-4 w-4" /> Your plans</h2>
        <p className="text-sm text-app-ink-muted">Make a plan on an exam page (&quot;Plan until the exam&quot;) and it shows up here with its own rank, how far behind you are, and a one-tap catch-up.</p>
      </section>
    );

  const catchUp = (p: PlanSummary) => {
    const last = p.end ?? p.last;
    const moves = spreadTasks(p.missed, days, { first: today, last: last < today ? today : last, goalMin });
    moveTasks(moves);
    const spread = new Set(moves.map((m) => m.to)).size;
    onToast("Caught up", `${moves.length} missed to-do${moves.length === 1 ? "" : "s"} spread over ${spread} day${spread === 1 ? "" : "s"}${p.end ? " before the exam" : ""}.`);
  };

  const row = (p: PlanSummary) => {
    const daysLeft = Math.max(0, Math.round((new Date((p.end ?? p.last) + "T00:00:00").getTime() - new Date(today + "T00:00:00").getTime()) / 86_400_000) + 1);
    const behind = p.missed.length;
    const status = planOver(p, today) ? (p.done === p.total ? "Finished" : `Ended · ${p.total - p.done} left undone`) : behind ? `${behind} behind` : p.done === p.total ? "All done" : "On track";
    return (
      <li key={p.id} className="rounded-2xl bg-[var(--ctl-fill)] p-3">
        <div className="flex items-center gap-3">
          <RankImg tier={p.tier} size={48} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-app-ink">{p.name}</p>
            <p className="text-[11px] text-app-ink-muted">
              {p.done}/{p.total} done · {p.tier ? tierById(p.tier).name : "unranked"}
              {!planOver(p, today) ? ` · ${daysLeft} day${daysLeft === 1 ? "" : "s"} left` : ""}
            </p>
          </div>
          <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold", behind && !planOver(p, today) ? "bg-amber-500/15 text-amber-700" : p.done === p.total ? "bg-emerald-500/15 text-emerald-700" : "bg-app-surface text-app-ink-muted")}>{status}</span>
        </div>
        <div className="mt-2 flex h-1.5 overflow-hidden rounded-full bg-app-surface">
          <div className="bg-emerald-500" style={{ width: `${(p.done / p.total) * 100}%` }} />
          <div className="bg-amber-400" style={{ width: `${(behind / p.total) * 100}%` }} />
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px]">
          {behind > 0 && !planOver(p, today) && (
            <button onClick={() => catchUp(p)} className="inline-flex items-center gap-1 rounded-full bg-app-accent px-3 py-1 font-semibold text-white">
              <RotateCcw className="h-3 w-3" /> Catch up
            </button>
          )}
          {p.todayOpen > 0 && <button onClick={() => onOpenDay(today)} className="inline-flex items-center gap-0.5 font-medium text-[var(--color-accent)]">{p.todayOpen} for today <ChevronRight className="h-3 w-3" /></button>}
          {p.ahead > 0 && <span className="text-app-ink-muted">{p.ahead} coming up</span>}
          <button onClick={() => {
            if (!window.confirm(`Remove the plan "${p.name}"? Its unfinished to-dos are deleted; finished ones stay.`)) return;
            const ids = Object.values(days).flatMap((d) => d.tasks.filter((t) => t.planId === p.id && !t.done).map((t) => t.id));
            removeTasksById(ids);
          }} className="ml-auto inline-flex items-center gap-1 text-app-ink-muted hover:text-red-600"><Trash2 className="h-3 w-3" /> Remove</button>
        </div>
      </li>
    );
  };

  return (
    <section className="vc-tile space-y-3 p-5">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-app-ink"><Trophy className="h-4 w-4 text-amber-500" /> Your plans</h2>
        <span className="text-[11px] text-app-ink-muted">Each plan earns its own rank</span>
      </div>
      <ul className="space-y-2">{live.map(row)}</ul>
      {!live.length && <p className="text-sm text-app-ink-muted">No plan running right now.</p>}
      {old.length > 0 && (
        <div>
          <button onClick={() => setShowOld((v) => !v)} className="text-xs font-medium text-app-ink-muted hover:text-app-ink">{showOld ? "Hide" : "Show"} finished plans ({old.length})</button>
          {showOld && <ul className="mt-2 space-y-2">{old.map(row)}</ul>}
        </div>
      )}
    </section>
  );
}


/* ---------------- the ladder, always visible ---------------- */
const STRIP = TIERS.filter((t) => t.id !== "challenger");

/** Today's wing badges in a row: earned ones lit, the rest greyed, so you can always see where you stand. */
export function RankStrip({ days, goalMin, compact }: { days: Record<string, FocusDay>; goalMin: number; compact?: boolean }) {
  const day = days[todayKey()];
  const r = dayRank(day, goalMin);
  const step = nextStep(day, goalMin);
  const cur = r.tier ? STRIP.findIndex((t) => t.id === r.tier) : -1;
  const t = r.tier ? tierById(r.tier) : null;
  const nextT = step ? tierById(step.tier) : null;
  const size = compact ? 34 : 40;
  return (
    <div className="rounded-2xl bg-[var(--ctl-fill)] px-3 py-2.5">
      <div className="flex items-end justify-between gap-0.5">
        {STRIP.map((x, i) => {
          const on = i <= cur;
          const here = i === cur;
          return (
            <div key={x.id} className={cn("flex flex-1 flex-col items-center gap-0.5 transition-transform", here && "-translate-y-0.5 scale-110")} title={`${x.name}${x.at <= 100 ? ` · ${x.at}% of today's work` : x.id === "grandmaster" ? " · everything done + focus goal" : ""}`}>
              <RankImg tier={x.id} size={size} className={cn(!on && "opacity-30 grayscale", here && "drop-shadow-[0_4px_10px_rgba(0,0,0,.3)]")} />
              <span className={cn("h-0.5 w-5 rounded-full", here ? "bg-app-accent" : on ? "bg-app-ink-muted/40" : "bg-transparent")} />
            </div>
          );
        })}
      </div>
      <p className="mt-1.5 text-center text-[11px] text-app-ink-muted">
        {!r.rankable ? (
          <>Add <b className="text-app-ink">{MIN_TASKS - r.total}</b> more to-do{MIN_TASKS - r.total === 1 ? "" : "s"} to get today ranked</>
        ) : (
          <>
            <b style={{ color: t ? ink(t.color) : undefined }} className="text-app-ink">{t ? t.name : "Unranked"}</b> · {r.done}/{r.total} done
            {nextT && step && step.tier !== "grandmaster" ? <> · <b className="text-app-ink">{step.tasks.length}</b> to-do{step.tasks.length === 1 ? "" : "s"} to {nextT.name}</> : null}
            {step?.tier === "grandmaster" ? <> · {step.needMin} focus min to Grand Archon</> : null}
          </>
        )}
      </p>
    </div>
  );
}
