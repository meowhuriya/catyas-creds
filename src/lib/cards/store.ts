/**
 * Finals flashcards, smart version.
 *
 * A card only appears once you have actually studied its question: the question is ticked in the
 * Finals Q-bank, its plan to-do is ticked, or the lesson that teaches it is marked done.
 * Then it follows FSRS spaced repetition (Again / Hard / Good / Easy).
 * New cards are capped per day so a big study day never turns into a 200-card night.
 */
import raw from "@/data/finals-cards.json";
import { StudyItem, readKey, todayKey, useStored, writeKey } from "@/lib/notes/study";
import { Rating, SrsState, review } from "@/lib/notes/srs";
import { LESSONS, LessonStore, missedItems } from "@/lib/lessons/store";
import { FINALS, finalsItemId, finalsNoteId } from "@/lib/focus/finals-plan";
import type { FocusDay } from "@/lib/focus/store";

/** [card id, question id, subject code, unit, question no., study date, front, back, kind, context] */
export type CardRow = [string, string, string, number, string, string, string, string, CardKind?, string?];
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
  context: string;
}
export interface CardState {
  srs: SrsState;
  conf: Rating;
  /** day the card was first rated (yyyy-mm-dd), for the daily new-card limit */
  first?: string;
  /** how many times it was rated Again */
  lapses?: number;
}
export type CardStore = Record<string, CardState>;

export const CARDS_KEY = "vc_cards_v1";
export const NEW_PER_DAY = 25;
export const CARDS: Card[] = (raw as unknown as { cards: CardRow[] }).cards
  .filter((r) => r[8] !== "steps")
  .map(([id, qid, subject, unit, qno, date, front, back, kind, context]) => ({ id, qid, subject, unit, qno, date, front, back, kind: kind ?? "fact", context: context ?? "" }));

const POS = new Map(CARDS.map((c, i) => [c.id, i]));
const QUESTION = new Map(FINALS.questions.map((q) => [q[0], q]));

export const SUBJECT_NAME: Record<string, string> = { MA101BS: "M&C", CH102BS: "Chemistry", EC104ES: "EDC", CS105ES: "PPS" };
export const SUBJECT_ORDER = ["MA101BS", "CH102BS", "EC104ES", "CS105ES"];
export const questionText = (qid: string) => { const q = QUESTION.get(qid); return q ? q[7] : ""; };

export function useCardStore(): CardStore {
  return useStored<CardStore>(CARDS_KEY, {});
}

export function rateCard(id: string, g: Rating, now = Date.now()): CardState {
  const all = { ...readKey<CardStore>(CARDS_KEY, {}) };
  const prev = all[id];
  const next: CardState = { srs: review(prev?.srs, g, now), conf: g, first: prev?.first ?? todayKey(), lapses: (prev?.lapses ?? 0) + (g === 1 ? 1 : 0) };
  all[id] = next;
  writeKey(CARDS_KEY, all);
  return next;
}
/** Put a card back exactly as it was (undo). */
export function restoreCard(id: string, prev: CardState | undefined) {
  const all = { ...readKey<CardStore>(CARDS_KEY, {}) };
  if (prev) all[id] = prev;
  else delete all[id];
  writeKey(CARDS_KEY, all);
}

export const isDue = (st: CardState | undefined, now = Date.now()) => !!st && Date.parse(st.srs.due) <= now;
export const isLearned = (st: CardState | undefined) => !!st && st.conf >= 3;
export const isWeak = (st: CardState | undefined) => !!st && (st.conf <= 2 || (st.srs.lapses ?? 0) >= 2);

/** Which questions you have really studied. */
export function useStudiedQids(ls: LessonStore): Set<string> {
  const topics = useStored<Record<string, StudyItem[]>>("vc_note_topics_v1", {});
  const days = useStored<Record<string, FocusDay>>("vc_focus_days_v1", {});
  const out = new Set<string>();
  const doneItems = new Set<string>();
  for (const items of Object.values(topics)) for (const it of items ?? []) if (it.done) doneItems.add(it.id);
  for (const d of Object.values(days)) for (const t of d?.tasks ?? []) if (t.done) for (const r of t.refs ?? []) doneItems.add(r.itemId);
  const readLesson = new Set<string>();
  for (const l of LESSONS) if (ls[l.id]?.read) for (const q of l.qbank) readLesson.add(`${l.subject}|${l.unit}|${q}`);
  for (const q of FINALS.questions) {
    const [id, subject, unit, , qno] = q;
    if (q[13] || doneItems.has(finalsItemId(id)) || readLesson.has(`${subject}|${unit}|${qno}`)) out.add(id);
  }
  void finalsNoteId;
  return out;
}

/** Cards made from your lessons: formula "why" cards for lessons marked done, and practice questions you missed. */
export function lessonCards(ls: LessonStore): Card[] {
  const out: Card[] = [];
  for (const l of LESSONS) {
    const p = ls[l.id];
    if (!p?.read || l.ready === false) continue;
    const day = (p.opened ?? "").slice(0, 10) || todayKey();
    l.formulas.forEach(([f, why], i) =>
      out.push({ id: `lf-${l.id}-${i}`, qid: `lesson-${l.id}`, subject: l.subject, unit: l.unit, qno: l.id, date: day, front: `Why is this true?\n\n${f}`, back: why, kind: "formula", context: l.title })
    );
  }
  for (const { lesson, p } of missedItems(ls)) {
    const a = ls[lesson.id]?.practice[p.id];
    out.push({
      id: `lm-${p.id}`, qid: `lesson-${lesson.id}`, subject: lesson.subject, unit: lesson.unit, qno: p.qno ?? lesson.id, date: (a?.at ?? "").slice(0, 10) || todayKey(),
      front: p.q, back: p.solution.map(([d]) => d).join("\n\n"), kind: "missed", context: `You missed this in ${lesson.title}`,
    });
  }
  return out;
}

/** Every card you can see right now: question cards you've studied, plus lesson cards. */
export function availableCards(studied: Set<string>, extra: Card[]): Card[] {
  return [...CARDS.filter((c) => studied.has(c.qid)), ...extra];
}

export function newToday(store: CardStore, today = todayKey()) {
  return Object.values(store).filter((s) => s.first === today).length;
}

/** Today's review: everything due (most overdue first), then new cards in study order, up to the daily cap. */
export function todayQueue(pool: Card[], store: CardStore, now = Date.now(), today = todayKey()): Card[] {
  const due = pool.filter((c) => isDue(store[c.id], now)).sort((a, b) => store[a.id].srs.due.localeCompare(store[b.id].srs.due));
  const room = Math.max(0, NEW_PER_DAY - newToday(store, today));
  const fresh = pool
    .filter((c) => !store[c.id])
    .sort((a, b) => (a.kind === "missed" ? -1 : 0) - (b.kind === "missed" ? -1 : 0) || a.date.localeCompare(b.date) || (POS.get(a.id) ?? 1e9) - (POS.get(b.id) ?? 1e9))
    .slice(0, room);
  return [...due, ...fresh];
}

/** Weakest first: Again/Hard and lapsed cards, then missed lesson questions. */
export function weakQueue(pool: Card[], store: CardStore): Card[] {
  return pool
    .filter((c) => isWeak(store[c.id]) || c.kind === "missed")
    .sort((a, b) => (store[a.id]?.conf ?? 0) - (store[b.id]?.conf ?? 0) || (store[b.id]?.srs.lapses ?? 0) - (store[a.id]?.srs.lapses ?? 0));
}

/** Exam mode: every studied card of one subject, the ones you know least first. */
export function examQueue(pool: Card[], store: CardStore, subject: string): Card[] {
  const score = (c: Card) => (store[c.id] ? store[c.id].conf : 0);
  return pool.filter((c) => c.subject === subject).sort((a, b) => score(a) - score(b) || Math.random() - 0.5);
}

export function subjectStats(store: CardStore, studied: Set<string>, subject: string, now = Date.now()) {
  const cs = CARDS.filter((c) => c.subject === subject);
  const open = cs.filter((c) => studied.has(c.qid));
  return {
    total: cs.length,
    open: open.length,
    learned: cs.filter((c) => isLearned(store[c.id])).length,
    due: open.filter((c) => isDue(store[c.id], now)).length,
    fresh: open.filter((c) => !store[c.id]).length,
    weak: cs.filter((c) => isWeak(store[c.id])).length,
  };
}
