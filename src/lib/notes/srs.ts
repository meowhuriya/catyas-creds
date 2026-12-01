/**
 * Spaced repetition with the FSRS-4.5 model (the scheduler newer Anki uses), default weights,
 * aiming for 90% recall. You rate each question: 1 Again · 2 Hard · 3 Good · 4 Easy.
 * Pure functions: no storage here.
 */
export type Rating = 1 | 2 | 3 | 4;
export const RATING_LABEL: Record<Rating, string> = { 1: "Again", 2: "Hard", 3: "Good", 4: "Easy" };
export const RATING_HINT: Record<Rating, string> = {
  1: "Didn't know it",
  2: "Got part of it",
  3: "Knew it",
  4: "Knew it cold",
};

export interface SrsState {
  s: number; // stability (days until recall drops to 90%)
  d: number; // difficulty 1-10
  reps: number;
  lapses: number;
  last: string; // ISO time of the last review
  due: string; // ISO time it is due again
}

const W = [0.4, 0.6, 2.4, 5.8, 4.93, 0.94, 0.86, 0.01, 1.49, 0.14, 0.94, 2.18, 0.05, 0.34, 1.26, 0.29, 2.61];
const DAY = 86_400_000;
const clampD = (d: number) => Math.min(10, Math.max(1, d));
const d0 = (g: Rating) => clampD(W[4] - (g - 3) * W[5]);

/** Chance you still remember it after t days. */
export const retrievability = (tDays: number, s: number) => Math.pow(1 + tDays / (9 * s), -1);

export function review(prev: SrsState | undefined, g: Rating, now = Date.now()): SrsState {
  let s: number;
  let d: number;
  if (!prev) {
    s = W[g - 1];
    d = d0(g);
  } else {
    const t = Math.max(0, (now - Date.parse(prev.last)) / DAY);
    const r = retrievability(t, prev.s);
    const dn = clampD(prev.d - W[6] * (g - 3));
    d = clampD(W[7] * d0(3) + (1 - W[7]) * dn);
    if (g === 1) {
      s = W[11] * Math.pow(prev.d, -W[12]) * (Math.pow(prev.s + 1, W[13]) - 1) * Math.exp(W[14] * (1 - r));
      s = Math.min(s, prev.s);
    } else {
      const hard = g === 2 ? W[15] : 1;
      const easy = g === 4 ? W[16] : 1;
      s = prev.s * (Math.exp(W[8]) * (11 - prev.d) * Math.pow(prev.s, -W[9]) * (Math.exp(W[10] * (1 - r)) - 1) * hard * easy + 1);
    }
  }
  s = Math.max(0.1, Math.min(s, 365));
  // Again: see it again later today (in ~1 hour). Otherwise the interval in whole days (90% recall ⇒ interval ≈ stability).
  const dueMs = g === 1 ? now + 60 * 60_000 : now + Math.max(1, Math.round(s)) * DAY;
  return {
    s: Number(s.toFixed(3)),
    d: Number(d.toFixed(3)),
    reps: (prev?.reps ?? 0) + 1,
    lapses: (prev?.lapses ?? 0) + (g === 1 && prev ? 1 : 0),
    last: new Date(now).toISOString(),
    due: new Date(dueMs).toISOString(),
  };
}

/** Days until it is due, from a given state (for "next: in 4 days" hints). */
export function intervalDays(st: SrsState, now = Date.now()) {
  return Math.max(0, Math.round((Date.parse(st.due) - now) / DAY));
}

/** What each button would schedule, for showing under the buttons. */
export function preview(prev: SrsState | undefined, now = Date.now()): Record<Rating, string> {
  const out = {} as Record<Rating, string>;
  for (const g of [1, 2, 3, 4] as Rating[]) {
    const st = review(prev, g, now);
    const days = (Date.parse(st.due) - now) / DAY;
    out[g] = days < 1 ? "<1h" : `${Math.round(days)}d`;
  }
  return out;
}

/** Mistake reasons for the mistake notebook. */
export type MissWhy = "concept" | "silly" | "formula" | "time" | "misread";
export const MISS_LABEL: Record<MissWhy, string> = {
  concept: "Didn't understand it",
  silly: "Silly mistake",
  formula: "Forgot steps / formula",
  time: "Too slow",
  misread: "Misread the question",
};
export const MISS_TIP: Record<MissWhy, string> = {
  concept: "Re-learn the idea from your notes before testing again; write a 3-line summary in your own words.",
  silly: "Slow down on the last step: re-read your answer once for symbols, units, spelling and 'and' vs '&'.",
  formula: "Make a one-page formula / steps sheet for this unit and recall it from memory each morning.",
  time: "Practise with the timer on: aim for about 1.5 minutes per mark.",
  misread: "Underline the command word (explain, derive, list, compare) and every number before you start.",
};
