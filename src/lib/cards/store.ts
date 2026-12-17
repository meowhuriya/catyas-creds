/**
 * Finals flashcards: small question/answer cards made from the finals question banks.
 * Each card unlocks on the day its question is studied in the finals plan, then follows
 * the same FSRS spaced repetition as the rest of the app (Again / Hard / Good / Easy).
 */
import raw from "@/data/finals-cards.json";
import { readKey, todayKey, useStored, writeKey } from "@/lib/notes/study";
import { Rating, SrsState, review } from "@/lib/notes/srs";
import { LESSONS, LessonStore, missedItems } from "@/lib/lessons/store";

/** [card id, question id, subject code, unit, question no., study date, front, back, "fact" | "steps", context for step cards] */
export type CardRow = [string, string, string, number, string, string, string, string, CardKind?, string?];
/** fact = one idea; steps = "what's the next step?" chain for a maths sum */
export type CardKind = "fact" | "steps" | "formula" | "missed";
export interface Card {
  id: string;
  qid: string;
  subject: string;
  unit: number;
  qno: string;
  date: string;
  front: string;
  back: string;
  kind: CardKind;
  /** for step cards: which sum this chain belongs to */
  context: string;
}
export interface CardState {
  srs: SrsState;
  conf: Rating;
}
export type CardStore = Record<string, CardState>;

export const CARDS_KEY = "vc_cards_v1";
export const CARDS: Card[] = (raw as unknown as { cards: CardRow[] }).cards.map(([id, qid, subject, unit, qno, date, front, back, kind, context]) => ({ id, qid, subject, unit, qno, date, front, back, kind: kind ?? "fact", context: context ?? "" }));

const POS = new Map(CARDS.map((c, i) => [c.id, i]));
const QPOS = new Map<string, number>();
CARDS.forEach((c, i) => { if (!QPOS.has(c.qid)) QPOS.set(c.qid, i); });

export const SUBJECT_NAME: Record<string, string> = {
  MA101BS: "M&C",
  CH102BS: "Chemistry",
  EC104ES: "EDC",
  CS105ES: "PPS",
};
export const SUBJECT_ORDER = ["MA101BS", "CH102BS", "EC104ES", "CS105ES"];

export function useCardStore(): CardStore {
  return useStored<CardStore>(CARDS_KEY, {});
}

export function rateCard(id: string, g: Rating, now = Date.now()): CardState {
  const all = { ...readKey<CardStore>(CARDS_KEY, {}) };
  const next = { srs: review(all[id]?.srs, g, now), conf: g };
  all[id] = next;
  writeKey(CARDS_KEY, all);
  return next;
}

export const isUnlocked = (c: Card, today = todayKey()) => c.date <= today;
export const isDue = (st: CardState | undefined, now = Date.now()) => !!st && Date.parse(st.srs.due) <= now;
export const isLearned = (st: CardState | undefined) => !!st && st.conf >= 3;

/** Tonight: due reviews first (oldest due first), then unseen cards from days already studied (oldest day first). */
export function tonightQueue(store: CardStore, now = Date.now(), today = todayKey(), extra: Card[] = []): Card[] {
  const ALL = extra.length ? [...CARDS, ...extra] : CARDS;
  const due = ALL.filter((c) => isDue(store[c.id], now)).sort((a, b) => store[a.id].srs.due.localeCompare(store[b.id].srs.due));
  // in study order: day, then the question's place in the plan, its fact cards before its step chain
  const big = 1e9;
  const fresh = ALL.filter((c) => !store[c.id] && isUnlocked(c, today)).sort(
    (a, b) => a.date.localeCompare(b.date) || (QPOS.get(a.qid) ?? big) - (QPOS.get(b.qid) ?? big) || (POS.get(a.id) ?? big) - (POS.get(b.id) ?? big)
  );
  return [...due, ...fresh];
}

export function subjectStats(store: CardStore, subject: string, now = Date.now(), today = todayKey()) {
  const cs = CARDS.filter((c) => c.subject === subject);
  return {
    total: cs.length,
    unlocked: cs.filter((c) => isUnlocked(c, today)).length,
    seen: cs.filter((c) => store[c.id]).length,
    learned: cs.filter((c) => isLearned(store[c.id])).length,
    due: cs.filter((c) => isDue(store[c.id], now) || (!store[c.id] && isUnlocked(c, today))).length,
  };
}

/**
 * Cards made from your lessons: every formula of a lesson you have opened ("why is this true?"),
 * and every practice question you got wrong (score below 5) until you get it right.
 */
export function lessonCards(ls: LessonStore): Card[] {
  const out: Card[] = [];
  for (const l of LESSONS) {
    const p = ls[l.id];
    if (!p?.opened || l.ready === false) continue;
    const day = p.opened.slice(0, 10);
    l.formulas.forEach(([f, why], i) =>
      out.push({ id: `lf-${l.id}-${i}`, qid: `lesson-${l.id}`, subject: l.subject, unit: l.unit, qno: l.id, date: day, front: `Why is this true?\n\n${f}`, back: why, kind: "formula", context: `${l.id} · ${l.title}` })
    );
  }
  for (const { lesson, p } of missedItems(ls)) {
    const a = ls[lesson.id]?.practice[p.id];
    out.push({
      id: `lm-${p.id}`, qid: `lesson-${lesson.id}`, subject: lesson.subject, unit: lesson.unit, qno: p.qno ?? lesson.id, date: (a?.at ?? "").slice(0, 10) || todayKey(),
      front: p.q, back: p.solution.map(([d]) => d).join("\n\n"), kind: "missed", context: `Missed in ${lesson.id} · ${lesson.title}`,
    });
  }
  return out;
}
