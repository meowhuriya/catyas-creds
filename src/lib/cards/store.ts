/**
 * Finals flashcards: small question/answer cards made from the finals question banks.
 * Each card unlocks on the day its question is studied in the finals plan, then follows
 * the same FSRS spaced repetition as the rest of the app (Again / Hard / Good / Easy).
 */
import raw from "@/data/finals-cards.json";
import { readKey, todayKey, useStored, writeKey } from "@/lib/notes/study";
import { Rating, SrsState, review } from "@/lib/notes/srs";

/** [card id, question id, subject code, unit, question no., study date, front, back] */
export type CardRow = [string, string, string, number, string, string, string, string];
export interface Card {
  id: string;
  qid: string;
  subject: string;
  unit: number;
  qno: string;
  date: string;
  front: string;
  back: string;
}
export interface CardState {
  srs: SrsState;
  conf: Rating;
}
export type CardStore = Record<string, CardState>;

export const CARDS_KEY = "vc_cards_v1";
export const CARDS: Card[] = (raw as unknown as { cards: CardRow[] }).cards.map(([id, qid, subject, unit, qno, date, front, back]) => ({ id, qid, subject, unit, qno, date, front, back }));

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
export function tonightQueue(store: CardStore, now = Date.now(), today = todayKey()): Card[] {
  const due = CARDS.filter((c) => isDue(store[c.id], now)).sort((a, b) => store[a.id].srs.due.localeCompare(store[b.id].srs.due));
  const fresh = CARDS.filter((c) => !store[c.id] && isUnlocked(c, today)).sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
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
