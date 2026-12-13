/**
 * Ranks for following your plans, using the same rank badges as courses.
 *
 * A day: share of the day's planned work you finished (big to-dos count for more than tiny ones).
 *   Iron 10% → Bronze 25% → Silver 40% → Gold 55% → Platinum 70% → Diamond 85% → Master 100%.
 *   Grandmaster: everything done AND your daily focus goal reached.
 *   A day needs at least 3 to-dos to be ranked, so one tiny to-do can't make a Master day.
 * A plan (e.g. an AI exam plan): share of its to-dos finished.
 *   Master: all done. Grandmaster: all done, each on or before its day.
 * A week: 7 days in a row at Gold or better → Challenger.
 */
import { TIERS, Tier } from "@/lib/rewards/catalog";
import { FocusDay, FocusTask, addDays, goalFor, taskMinutes } from "@/lib/focus/store";

export const MIN_TASKS = 3;
const LADDER = TIERS.filter((t) => t.at <= 100); // iron … master

export interface DayRank {
  tier: Tier | null;
  pct: number; // 0-100, weighted by size
  done: number;
  total: number;
  rankable: boolean; // enough to-dos to be ranked
  goalMet: boolean;
}

export function tierAt(pct: number): Tier | null {
  let best: Tier | null = null;
  for (const t of LADDER) if (pct >= t.at) best = t.id;
  return best;
}

export function dayRank(day: FocusDay | undefined, goalMin: number): DayRank {
  goalMin = goalFor(day, goalMin);
  const tasks = day?.tasks ?? [];
  const total = tasks.length;
  const done = tasks.filter((t) => t.done).length;
  const w = tasks.reduce((a, t) => a + taskMinutes(t), 0);
  const wd = tasks.filter((t) => t.done).reduce((a, t) => a + taskMinutes(t), 0);
  const pct = w ? Math.round((wd / w) * 100) : 0;
  const goalMet = (day?.minutes ?? 0) >= goalMin && goalMin > 0;
  const rankable = total >= MIN_TASKS;
  let tier = rankable ? tierAt(pct) : null;
  if (tier === "master" && goalMet) tier = "grandmaster";
  return { tier, pct, done, total, rankable, goalMet };
}

/**
 * The quickest way up: the fewest (then smallest) unfinished to-dos that reach the next tier.
 * null when there is nothing above to reach.
 */
export function nextStep(day: FocusDay | undefined, goalMin: number): { tier: Tier; tasks: FocusTask[]; needMin?: number } | null {
  goalMin = goalFor(day, goalMin);
  const tasks = day?.tasks ?? [];
  const r = dayRank(day, goalMin);
  if (!r.rankable) return null;
  const w = tasks.reduce((a, t) => a + taskMinutes(t), 0);
  let have = tasks.filter((t) => t.done).reduce((a, t) => a + taskMinutes(t), 0);
  const cur = r.tier ? TIERS.findIndex((t) => t.id === r.tier) : -1;
  if (r.tier === "grandmaster") return null;
  if (r.tier === "master") return { tier: "grandmaster", tasks: [], needMin: Math.max(0, goalMin - (day?.minutes ?? 0)) };
  const target = LADDER.find((t, i) => i > cur && t.at > r.pct);
  if (!target) return null;
  const need = (target.at / 100) * w;
  // biggest first gets there in the fewest to-dos; then swap in smaller ones where they still suffice
  const open = tasks.filter((t) => !t.done).sort((a, b) => taskMinutes(b) - taskMinutes(a));
  const pick: FocusTask[] = [];
  for (const t of open) {
    if (have >= need) break;
    pick.push(t);
    have += taskMinutes(t);
  }
  if (have < need) return null;
  // try to replace the last pick with the smallest to-do that is still enough
  const last = pick[pick.length - 1];
  if (last) {
    const without = have - taskMinutes(last);
    const smaller = open.filter((t) => !pick.includes(t) && without + taskMinutes(t) >= need).sort((a, b) => taskMinutes(a) - taskMinutes(b))[0];
    if (smaller && taskMinutes(smaller) < taskMinutes(last)) pick[pick.length - 1] = smaller;
  }
  return { tier: target.id, tasks: pick };
}

/* ---------------- plans ---------------- */
export interface PlanSummary {
  id: string;
  name: string;
  end?: string;
  first: string;
  last: string;
  total: number;
  done: number;
  onTime: number; // done on or before its day
  missed: { task: FocusTask; from: string }[]; // past days, not done
  todayOpen: number;
  ahead: number; // future to-dos not done
  pct: number;
  tier: Tier | null;
  subjectId?: string;
}

export function planSummaries(days: Record<string, FocusDay>, today: string): PlanSummary[] {
  const map = new Map<string, PlanSummary>();
  for (const [k, d] of Object.entries(days)) {
    for (const t of d.tasks) {
      if (!t.planId) continue;
      const p =
        map.get(t.planId) ??
        ({ id: t.planId, name: t.planName ?? "Plan", end: t.planEnd, first: k, last: k, total: 0, done: 0, onTime: 0, missed: [], todayOpen: 0, ahead: 0, pct: 0, tier: null, subjectId: t.subjectId } as PlanSummary);
      p.total++;
      if (k < p.first) p.first = k;
      if (k > p.last) p.last = k;
      if (t.done) {
        p.done++;
        if (!t.doneOn || t.doneOn <= k) p.onTime++;
      } else if (k < today) p.missed.push({ task: t, from: k });
      else if (k === today) p.todayOpen++;
      else p.ahead++;
      map.set(t.planId, p);
    }
  }
  return Array.from(map.values())
    .map((p) => {
      const pct = p.total ? Math.round((p.done / p.total) * 100) : 0;
      let tier = tierAt(pct);
      if (tier === "master" && p.onTime === p.total) tier = "grandmaster";
      return { ...p, pct, tier };
    })
    .sort((a, b) => (a.end ?? a.last).localeCompare(b.end ?? b.last));
}

/** Is the plan over (its last day has passed)? */
export const planOver = (p: PlanSummary, today: string) => (p.end ?? p.last) < today;

/* ---------------- weeks ---------------- */
const GOLD = TIERS.findIndex((t) => t.id === "gold");
export function goldStreak(days: Record<string, FocusDay>, today: string, goalMin: number): number {
  let n = 0;
  // today counts once it's ranked; otherwise start from yesterday
  let k = today;
  const r0 = dayRank(days[k], goalMin);
  if (!(r0.tier && TIERS.findIndex((t) => t.id === r0.tier) >= GOLD)) k = addDays(today, -1);
  for (;;) {
    const r = dayRank(days[k], goalMin);
    if (!(r.tier && TIERS.findIndex((t) => t.id === r.tier) >= GOLD)) break;
    n++;
    k = addDays(k, -1);
  }
  return n;
}
