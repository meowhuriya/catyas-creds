import { StudyItem } from "@/lib/notes/study";

const DAY = 86_400_000;

/**
 * Spaced recall for questions you already know: each good answer pushes the next check further away
 * (2 → 4 → 7 → 14 → 30 days). A question ticked by hand (never answered) comes back after 3 days.
 */
export function recallGapDays(item: StudyItem): number | null {
  if (!item.done) return null; // still being learnt: it's in the normal "open" pile
  if (item.lastScore === undefined || !item.attempts) return 3;
  const steps = [2, 4, 7, 14, 30];
  const n = Math.min(steps.length - 1, Math.max(0, item.attempts - 1) + (item.lastScore >= 9 ? 1 : 0));
  return steps[n];
}

/** When this question should be recalled next (ms), or null if it isn't a recall question. */
export function recallDueAt(item: StudyItem): number | null {
  const gap = recallGapDays(item);
  if (gap === null) return null;
  const last = item.lastAt ? Date.parse(item.lastAt) : NaN;
  return Number.isFinite(last) ? last + gap * DAY : 0;
}

/** Due for recall by `now` + `aheadDays`. */
export function isRecallDue(item: StudyItem, now = Date.now(), aheadDays = 0): boolean {
  const at = recallDueAt(item);
  return at !== null && at <= now + aheadDays * DAY;
}

/** Oldest-due first. */
export function byRecallDue<T extends { item: StudyItem }>(list: T[]): T[] {
  return [...list].sort((a, b) => (recallDueAt(a.item) ?? 0) - (recallDueAt(b.item) ?? 0));
}
