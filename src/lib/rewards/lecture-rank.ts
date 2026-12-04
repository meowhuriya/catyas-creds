/**
 * Lecture ranks: questions from your Q-banks are linked to the lecture that covers them.
 *
 *   Tick questions of a lecture  → Iron (first one) … Bronze 20% · Silver 35% · Gold 50% · Platinum 65% · Diamond 80% · Master 100%
 *   Mark the lecture itself done → one rank up (up to Diamond while questions are left)
 *   Every question + lecture done → Grandmaster
 *   Every lecture of a unit at Grandmaster (and nothing left in the unit) → Challenger for the unit
 *
 * All nine winged badges (catalog TIERS) are used.
 */
import { readKey, useStored, writeKey } from "@/lib/notes/study";
import { TIERS, Tier } from "@/lib/rewards/catalog";
import { tokens } from "@/lib/notes/repeats";

export const LECTURES_KEY = "vc_lectures_v1";

export interface LectureStore {
  /** lessonId → question keys (`noteId:itemId`) covered in that lecture */
  links: Record<string, string[]>;
  /** lessonId → day it was marked done by hand */
  done: Record<string, string>;
}
const EMPTY: LectureStore = { links: {}, done: {} };

export function useLectureStore() {
  const s = useStored<LectureStore>(LECTURES_KEY, EMPTY);
  const store: LectureStore = { links: s.links ?? {}, done: s.done ?? {} };
  const update = (fn: (s: LectureStore) => LectureStore) => {
    const cur = readKey<LectureStore>(LECTURES_KEY, EMPTY);
    writeKey(LECTURES_KEY, fn({ links: cur.links ?? {}, done: cur.done ?? {} }));
  };
  return {
    ...store,
    /** Put questions under a lecture (taking them off any other lecture). lessonId "" = unlink. */
    link: (keys: string[], lessonId: string) =>
      update((s) => {
        const drop = new Set(keys);
        const links: Record<string, string[]> = {};
        for (const [id, ks] of Object.entries(s.links)) {
          const rest = ks.filter((k) => !drop.has(k));
          if (rest.length) links[id] = rest;
        }
        if (lessonId) links[lessonId] = [...(links[lessonId] ?? []), ...keys];
        return { ...s, links };
      }),
    linkMany: (pairs: [string, string][]) =>
      update((s) => {
        const links = { ...s.links };
        for (const [key, lessonId] of pairs) links[lessonId] = Array.from(new Set([...(links[lessonId] ?? []), key]));
        return { ...s, links };
      }),
    setDone: (lessonId: string, on: boolean) =>
      update((s) => {
        const done = { ...s.done };
        if (on) done[lessonId] = new Date().toISOString().slice(0, 10);
        else delete done[lessonId];
        return { ...s, done };
      }),
  };
}

const ROMAN: Record<string, number> = { i: 1, ii: 2, iii: 3, iv: 4, v: 5, vi: 6, vii: 7, viii: 8, ix: 9, x: 10 };
/** "Unit 2", "UNIT-II", "Module 3: …", "U4" → 2/2/3/4; undefined when the chapter names no unit. */
export function unitOfChapter(ch?: string): number | undefined {
  if (!ch) return undefined;
  const m = ch.match(/\b(?:unit|module|u)\s*[-–:.#]?\s*([ivx]{1,4}|\d{1,2})\b/i);
  if (!m) return undefined;
  const v = m[1].toLowerCase();
  return /^\d+$/.test(v) ? Number(v) : ROMAN[v];
}

/* ---------------- ranks ---------------- */
const STEPS: { tier: Tier; at: number }[] = [
  { tier: "iron", at: 1 },
  { tier: "bronze", at: 20 },
  { tier: "silver", at: 35 },
  { tier: "gold", at: 50 },
  { tier: "platinum", at: 65 },
  { tier: "diamond", at: 80 },
  { tier: "master", at: 100 },
];
const DIAMOND = 5;
/** You need this many questions ticked before a rank counts: one tiny question can't make a Mythic Master. */
export const MIN_FOR_TOP = 5;
const capOf = (mastered: number) => (mastered >= MIN_FOR_TOP ? STEPS.length - 1 : mastered - 1); // 1 → Iron, 2 → Bronze, 3 → Silver, 4 → Gold

export interface LectureRank {
  tier: Tier | null;
  total: number;
  mastered: number;
  pct: number;
  done: boolean;
  /** What gets you the next badge, in words. */
  next?: string;
  nextTier?: Tier;
}

function baseIndex(pct: number) {
  let i = -1;
  STEPS.forEach((s, k) => {
    if (pct >= s.at) i = k;
  });
  return i;
}

function tierOf(total: number, mastered: number, done: boolean): Tier | null {
  const pct = total ? Math.round((mastered / total) * 100) : 0;
  if (!total) return done ? "iron" : null;
  if (pct === 100 && mastered >= MIN_FOR_TOP) return done ? "grandmaster" : "master";
  let i = Math.min(baseIndex(pct), capOf(mastered));
  if (done) i = Math.min(i + 1, DIAMOND);
  return i >= 0 ? STEPS[i].tier : null;
}
const rankIx = (t: Tier | null) => (t ? TIERS.findIndex((x) => x.id === t) : -1);

export function lectureRank(total: number, mastered: number, done: boolean): LectureRank {
  const pct = total ? Math.round((mastered / total) * 100) : 0;
  const tier = tierOf(total, mastered, done);
  let next: string | undefined;
  let nextTier: Tier | undefined;
  if (!total) {
    next = done ? "Link the questions it covers to rank higher" : "Link its questions (or mark it done) to get ranked";
  } else if (tier !== "grandmaster") {
    const parts: string[] = [];
    // fewest extra ticks that move you up
    for (let n = 1; mastered + n <= total; n++) {
      const t = tierOf(total, mastered + n, done);
      if (rankIx(t) > rankIx(tier)) {
        parts.push(`tick ${n} more for ${tierName(t!)}`);
        nextTier = t!;
        break;
      }
    }
    if (!done) {
      const t = tierOf(total, mastered, true);
      if (rankIx(t) > rankIx(tier)) {
        parts.unshift(`mark the lecture done for ${tierName(t!)}`);
        nextTier = nextTier ?? t!;
      }
    }
    if (!parts.length && total < MIN_FOR_TOP) parts.push(`link more questions: ${tierName("master")} needs at least ${MIN_FOR_TOP} ticked`);
    if (parts.length) next = parts.join(", or ").replace(/^./, (c) => c.toUpperCase());
  }
  return { tier, total, mastered, pct, done, next, nextTier };
}

const tierName = (t: Tier) => TIERS.find((x) => x.id === t)!.name;

/* ---------------- auto-linking ---------------- */
/**
 * Suggests a lecture for each question by the words they share. Words that appear in every
 * lecture title ("calculus", "lecture", "engineering") count for nothing; rare ones ("rolle") count a lot.
 * Only a clear winner is suggested.
 */
export function suggestLinks(questions: { key: string; text: string }[], lectures: { id: string; text: string }[]): [string, string][] {
  if (!lectures.length) return [];
  const lt = lectures.map((l) => new Set(tokens(l.text).filter((w) => !/^\d+$/.test(w))));
  const df = new Map<string, number>();
  for (const s of lt) s.forEach((w) => df.set(w, (df.get(w) ?? 0) + 1));
  const idf = (w: string) => Math.log((lectures.length + 1) / ((df.get(w) ?? 0) + 0.5)) - Math.log((lectures.length + 1) / (lectures.length + 0.5));
  const out: [string, string][] = [];
  for (const q of questions) {
    const qt = tokens(q.text);
    const scores = lt.map((s) => qt.reduce((a, w) => a + (s.has(w) && w.length > 2 ? idf(w) : 0), 0));
    let best = -1;
    let second = 0;
    scores.forEach((v, i) => {
      if (best < 0 || v > scores[best]) {
        if (best >= 0) second = Math.max(second, scores[best]);
        best = i;
      } else second = Math.max(second, v);
    });
    if (best >= 0 && scores[best] > 0.4 && scores[best] > second * 1.3) out.push([q.key, lectures[best].id]);
  }
  return out;
}
