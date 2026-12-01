/**
 * Exam-season planner: plans every upcoming exam together (e.g. a mid next week and finals right after),
 * on this device, no AI.
 *
 * - Each question is learnt once, for the earliest exam that has it; later exams that share it get it as revision.
 * - The day before each exam is a revision day (shaky, weak and most-repeated questions, plus recall).
 * - Learning is spread evenly over the days before an exam, highest-value questions first:
 *   repeated across Q-banks > weak > big marks > never tried.
 * - Something learnt today gets a short recall two days later (spaced recall).
 * - Each day stays within the minutes you set, after what you already planned that day.
 * - What can't fit is reported, lowest value first, so you know exactly what you're skipping.
 */
import { QEntry, estMinutes } from "@/lib/notes/questions";
import { FocusDay, FocusTask, addDays, makeTask, taskMinutes } from "@/lib/focus/store";

export interface SeasonExam {
  id: string;
  name: string;
  date: string; // yyyy-mm-dd
  subjectId: string;
  code?: string;
  entries: QEntry[];
}
export type BlockKind = "learn" | "recall" | "revise";
export interface SeasonBlock {
  examId: string;
  chapter: string;
  kind: BlockKind;
  entries: QEntry[];
  minutes: number;
}
export interface SeasonDay {
  date: string;
  cap: number; // minutes available for this plan
  used: number;
  blocks: SeasonBlock[];
  examToday?: string[];
}
export interface SeasonExamSummary {
  id: string;
  name: string;
  date: string;
  total: number;
  mastered: number;
  toLearn: number;
  planned: number;
  dropped: QEntry[];
  sharedWithEarlier: number;
  studyDays: number;
  perDay: number;
}
export interface SeasonPlan {
  days: SeasonDay[];
  exams: SeasonExamSummary[];
}

export const SEASON_PREFIX = "season:";
const recallMin = (e: QEntry) => Math.max(2, Math.round(estMinutes(e.item) / 2));

export function value(e: QEntry, repeats: Map<string, number>): number {
  const rep = repeats.get(e.key) ?? 1;
  return (rep - 1) * 4 + (e.item.weak || e.item.conf === 1 ? 3 : 0) + (e.item.conf === 2 ? 2 : 0) + ((e.item.marks ?? 0) >= 5 ? 1.5 : 0) + (!e.item.attempts && !e.item.srs ? 0.5 : 0);
}

export function planSeason(
  exams: SeasonExam[],
  focusDays: Record<string, FocusDay>,
  opts: { today: string; minutesPerDay: number; repeats: Map<string, number> }
): SeasonPlan {
  const list = exams.filter((e) => e.date && e.date >= opts.today).sort((a, b) => a.date.localeCompare(b.date));
  if (!list.length) return { days: [], exams: [] };
  const last = list[list.length - 1].date;

  // capacity per day: your minutes minus what other (non-season) to-dos already take
  const days: SeasonDay[] = [];
  for (let k = opts.today; k <= last && days.length < 60; k = addDays(k, 1)) {
    const other = (focusDays[k]?.tasks ?? []).filter((t) => !t.done && !(t.planId ?? "").startsWith(SEASON_PREFIX)).reduce((a, t) => a + taskMinutes(t), 0);
    const examToday = list.filter((e) => e.date === k).map((e) => e.id);
    // on an exam day, only a short warm-up (and study for the next exam later in the day, at half capacity)
    const cap = Math.max(0, opts.minutesPerDay - other) * (examToday.length ? 0.5 : 1);
    days.push({ date: k, cap: Math.round(cap), used: 0, blocks: [], examToday: examToday.length ? examToday : undefined });
  }
  const dayOf = new Map(days.map((d) => [d.date, d]));
  const push = (d: SeasonDay, examId: string, kind: BlockKind, e: QEntry, min: number) => {
    let b = d.blocks.find((x) => x.examId === examId && x.kind === kind && x.chapter === e.chapter);
    if (!b) d.blocks.push((b = { examId, chapter: e.chapter, kind, entries: [], minutes: 0 }));
    if (b.entries.some((x) => x.key === e.key)) return;
    b.entries.push(e);
    b.minutes += min;
    d.used += min;
  };

  const owner = new Map<string, string>(); // question key → first exam that has it
  for (const ex of list) for (const e of ex.entries) if (!owner.has(e.key)) owner.set(e.key, ex.id);
  const learnedOn = new Map<string, string>(); // key → day it is learnt

  const summaries: SeasonExamSummary[] = [];
  for (const ex of list) {
    const revDay = addDays(ex.date, -1) >= opts.today ? addDays(ex.date, -1) : null;
    const lastLearn = addDays(ex.date, -2) >= opts.today ? addDays(ex.date, -2) : revDay ?? opts.today;
    const window = days.filter((d) => d.date >= opts.today && d.date <= lastLearn && !d.examToday?.includes(ex.id));

    // 2) learning: this exam's own open questions, best first, spread evenly
    const toLearn = ex.entries
      .filter((e) => owner.get(e.key) === ex.id && !e.item.done && !learnedOn.has(e.key))
      .sort((a, b) => value(b, opts.repeats) - value(a, opts.repeats));
    // Even spread: each day takes (what's left) / (days left), never past its free time.
    // Highest-value questions land on the earliest days.
    const dropped: QEntry[] = [];
    let qi = 0;
    for (let di = 0; di < window.length && qi < toLearn.length; di++) {
      const d = window[di];
      const leftMin = toLearn.slice(qi).reduce((x, e) => x + estMinutes(e.item), 0);
      const quota = Math.min(Math.max(0, d.cap - d.used), Math.ceil(leftMin / (window.length - di)));
      let got = 0;
      while (qi < toLearn.length) {
        const e = toLearn[qi];
        const m = estMinutes(e.item);
        if (d.used + m > d.cap || (got > 0 && got + m > quota + m * 0.5)) break;
        push(d, ex.id, "learn", e, m);
        learnedOn.set(e.key, d.date);
        got += m;
        qi++;
      }
    }
    // whatever is left: squeeze into any free time in the window, else it's dropped
    for (; qi < toLearn.length; qi++) {
      const e = toLearn[qi];
      const m = estMinutes(e.item);
      const d = window.find((x) => x.used + m <= x.cap);
      if (d) {
        push(d, ex.id, "learn", e, m);
        learnedOn.set(e.key, d.date);
      } else dropped.push(e);
    }

    // 3) spaced recall: two days after learning, if before this exam's revision day
    for (const [key, day] of learnedOn) {
      if (owner.get(key) !== ex.id) continue;
      const rk = addDays(day, 2);
      if (!revDay || rk >= revDay) continue;
      const d = dayOf.get(rk);
      const e = ex.entries.find((x) => x.key === key)!;
      if (d && d.used + recallMin(e) <= d.cap * 1.1) push(d, ex.id, "recall", e, recallMin(e));
    }

    // 4) revision day: the whole exam, most valuable first (shaky, weak, repeated, big marks), as much as fits
    if (revDay) {
      const rd = dayOf.get(revDay)!;
      const pool = ex.entries
        .filter((e) => !dropped.includes(e))
        .sort((a, b) => value(b, opts.repeats) - value(a, opts.repeats) || estMinutes(b.item) - estMinutes(a.item));
      for (const e of pool) {
        const m = recallMin(e);
        if (rd.used + m > rd.cap) continue;
        push(rd, ex.id, "revise", e, m);
      }
    }

    const planned = toLearn.length - dropped.length;
    summaries.push({
      id: ex.id,
      name: ex.name,
      date: ex.date,
      total: ex.entries.length,
      mastered: ex.entries.filter((e) => e.item.done).length,
      toLearn: toLearn.length,
      planned,
      dropped,
      sharedWithEarlier: ex.entries.filter((e) => owner.get(e.key) !== ex.id).length,
      studyDays: window.length,
      perDay: window.length ? Math.ceil(toLearn.length / window.length) : toLearn.length,
    });
  }

  // learning blocks before recall/revise within a day; order blocks by exam date
  const order = new Map(list.map((e, i) => [e.id, i]));
  const kindOrder: Record<BlockKind, number> = { revise: 0, recall: 1, learn: 2 };
  for (const d of days) d.blocks.sort((a, b) => (order.get(a.examId)! - order.get(b.examId)!) || kindOrder[a.kind] - kindOrder[b.kind]);
  return { days, exams: summaries };
}

/** Turns the plan into Focus to-dos: one per day × exam × kind × chapter, tagged as that exam's plan. */
export function seasonTasks(plan: SeasonPlan, exams: SeasonExam[]): { date: string; task: FocusTask }[] {
  const byId = new Map(exams.map((e) => [e.id, e]));
  const out: { date: string; task: FocusTask }[] = [];
  for (const d of plan.days) {
    for (const b of d.blocks) {
      const ex = byId.get(b.examId);
      if (!ex || !b.entries.length) continue;
      const verb = b.kind === "learn" ? "" : b.kind === "recall" ? "Recall · " : "Revise · ";
      out.push({
        date: d.date,
        task: makeTask({
          title: `${verb}${ex.code ? ex.code + " · " : ""}${b.chapter || "Mixed questions"}`,
          kind: "questions",
          subjectId: b.entries[0].subjectId,
          chapter: b.chapter || undefined,
          refs: b.entries.map((e) => ({ noteId: e.noteId, itemId: e.itemId })),
          planId: SEASON_PREFIX + ex.id,
          planName: ex.name,
          planEnd: addDays(ex.date, -1),
          why: b.kind === "learn" ? `${ex.name} · ${b.entries.length} new` : b.kind === "recall" ? "Spaced recall" : `Day before ${ex.name}`,
        }),
      });
    }
  }
  return out;
}
