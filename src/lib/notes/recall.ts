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
  if (item.srs) return item.done || item.conf ? Date.parse(item.srs.due) : null; // rated questions follow their FSRS schedule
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

/**
 * Today's review queue: questions due again (oldest first), then ones you got wrong or never tried,
 * weakest first. `exam` mode (exam within 2 days) also pulls in everything rated Hard.
 */
export function reviewQueue<T extends { item: StudyItem; key: string }>(list: T[], opts: { limit?: number; newLimit?: number; examSoon?: boolean } = {}): T[] {
  const now = Date.now();
  const due = byRecallDue(list.filter((e) => isRecallDue(e.item, now)));
  const seen = new Set(due.map((e) => e.key));
  const shaky = opts.examSoon ? list.filter((e) => !seen.has(e.key) && e.item.conf === 2) : [];
  shaky.forEach((e) => seen.add(e.key));
  const weak = list.filter((e) => !seen.has(e.key) && !e.item.done && e.item.weak);
  weak.forEach((e) => seen.add(e.key));
  const fresh = list.filter((e) => !seen.has(e.key) && !e.item.done && !e.item.srs).slice(0, opts.newLimit ?? 15);
  return [...due, ...shaky, ...weak, ...fresh].slice(0, opts.limit ?? 40);
}

/** How many are due for review right now. */
export const dueCount = (list: { item: StudyItem }[]) => list.filter((e) => isRecallDue(e.item)).length;
