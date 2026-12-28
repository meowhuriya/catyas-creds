/**
 * Lessons: foundations + one lesson per method, each with an explanation, a worked example,
 * a graded practice ladder (warm-up → build → 2-mark → long questions) and a quick check.
 * Progress lives in vc_lessons_v1 (synced). Exam/2-mark rungs also update the Finals Q-bank item,
 * so lesson practice counts toward unit ranks.
 */
import rawMc from "@/data/lessons-mc.json";
import rawCh from "@/data/lessons-ch.json";
import rawEdc from "@/data/lessons-edc.json";
import { StudyItem, readKey, useStored, writeKey } from "@/lib/notes/study";
import { FINALS, finalsItemId, finalsNoteId } from "@/lib/focus/finals-plan";
import { tickTasksWhere } from "@/lib/focus/store";

export type Step = [string, string]; // [what to do, why]
export type Rung = "warm" | "build" | "saq" | "exam";
export interface Practice {
  id: string;
  rung: Rung;
  qno?: string;
  type: "mcq" | "num" | "self";
  q: string;
  options?: string[];
  answer?: number | number[];
  labels?: string[];
  tol?: number;
  hint?: string;
  solution: Step[];
}
export interface QuickCheck { q: string; options: string[]; answer: number; why: string; whys?: string[] }
export interface Lesson {
  id: string;
  /** foundation lesson folded into another lesson */
  mergedInto?: string;
  merged?: string[];
  subject: string;
  unit: number;
  kind: "foundation" | "lesson";
  title: string;
  promise: string;
  minutes: number;
  qbank: string[];
  outcomes: string[];
  terms: [string, string][];
  sections: { h: string; body: string; stage?: LessonStage; checks?: { kind: "type" | "reveal" | "mcq"; prompt: string; answer: string; hint: string; options?: string[]; whys?: string[]; correct?: number }[] }[];
  example: { q: string; steps: Step[]; answer: string };
  mistakes: string[];
  practice: Practice[];
  quick: QuickCheck[];
  formulas: [string, string][];
  syllabus: string;
  /** plain-language rules + solving sequence (read first) */
  recipe?: { like5: string; rules: [string, string][]; steps: [string, string][]; write: string };
  date?: string; // planned day (yyyy-mm-dd)
  budget?: number; // planned minutes, including writing its answers
  slots?: { date: string; start: string; end: string }[]; // planned time slots
  start?: string; // planned time (HH:MM)
  /** false while the lesson is still being written (only its plan is shown) */
  ready?: boolean;
  /** EDC course (v2): place in the learning order, lessons to finish first, and what a foundation serves */
  order?: number;
  prereqs?: string[];
  supports?: string[];
  why?: string;
}
export type LessonStage = "foundation" | "concept" | "technical" | "visual" | "apps";
export interface Attempt { score: number; tries: number; at: string; given?: string }
export interface LessonProgress {
  opened?: string;
  read?: boolean;
  practice: Record<string, Attempt>;
  quick: Record<string, number>; // index -> chosen option
  /** "Test your knowledge" checks after each section: key `${section}-${item}` */
  sec?: Record<string, "got" | "miss">;
  /** self-marked full-answer recalls per exam question: score out of 10 */
  recall?: Record<string, { at: string; score: number }[]>;
  /** seconds actually spent in the lesson (lesson timer) */
  spent?: number;
}
export type LessonStore = Record<string, LessonProgress>;

export const LESSONS_KEY = "vc_lessons_v1";
type LessonFile = { subject: string; name: string; exam: string; units: Record<string, string>; lessons: Lesson[] };
/* PPS now lives in its own course at /pps; the old PPS lessons are no longer listed here. */
const FILES = [rawMc, rawCh, rawEdc] as unknown as LessonFile[];
export const LESSON_SUBJECTS = FILES.map((f) => ({ code: f.subject, name: f.name, exam: f.exam }));
export const LESSONS: Lesson[] = FILES.flatMap((f) => f.lessons.map((l) => ({ ...l, subject: l.subject ?? f.subject })));
/** Unit names per subject: UNIT_NAMES[subject][unit] */
export const UNIT_NAMES: Record<string, Record<number, string>> = Object.fromEntries(
  FILES.map((f) => [f.subject, Object.fromEntries(Object.entries(f.units).map(([k, v]) => [Number(k), v]))])
);
export const lessonById = (id: string) => LESSONS.find((l) => l.id === id);

export function useLessonStore(): LessonStore {
  return useStored<LessonStore>(LESSONS_KEY, {});
}
const blank = (): LessonProgress => ({ practice: {}, quick: {} });

export function markOpened(id: string) {
  const all = { ...readKey<LessonStore>(LESSONS_KEY, {}) };
  if (all[id]?.opened) return;
  all[id] = { ...(all[id] ?? blank()), opened: new Date().toISOString() };
  writeKey(LESSONS_KEY, all);
}
export function markRead(id: string, read = true) {
  const all = { ...readKey<LessonStore>(LESSONS_KEY, {}) };
  all[id] = { ...(all[id] ?? blank()), read, opened: all[id]?.opened ?? new Date().toISOString() };
  writeKey(LESSONS_KEY, all);
  const l = LESSONS.find((x) => x.id === id);
  // marking a lesson done ticks its to-do when it has no questions left to do (basics lessons)
  if (read && l) tickTasksWhere((t) => t.planId !== undefined && !t.refs?.length && isLessonTask(l, t.title));
}
/** Add seconds to a lesson's measured study time. */
export function addLessonTime(id: string, sec: number) {
  if (!(sec > 0)) return;
  const all = { ...readKey<LessonStore>(LESSONS_KEY, {}) };
  const p = all[id] ?? blank();
  all[id] = { ...p, spent: Math.round((p.spent ?? 0) + sec) };
  writeKey(LESSONS_KEY, all);
}
/** Set a lesson's measured time (used to reset it). */
export function setLessonTime(id: string, sec: number) {
  const all = { ...readKey<LessonStore>(LESSONS_KEY, {}) };
  all[id] = { ...(all[id] ?? blank()), spent: Math.max(0, Math.round(sec)) };
  writeKey(LESSONS_KEY, all);
}
export function markSectionCheck(id: string, key: string, mark: "got" | "miss") {
  const all = { ...readKey<LessonStore>(LESSONS_KEY, {}) };
  const p = all[id] ?? blank();
  all[id] = { ...p, sec: { ...(p.sec ?? {}), [key]: mark } };
  writeKey(LESSONS_KEY, all);
}
export function clearSectionChecks(id: string) {
  const all = { ...readKey<LessonStore>(LESSONS_KEY, {}) };
  const p = all[id] ?? blank();
  all[id] = { ...p, sec: {} };
  writeKey(LESSONS_KEY, all);
}
export function answerQuick(id: string, i: number, choice: number) {
  const all = { ...readKey<LessonStore>(LESSONS_KEY, {}) };
  const p = all[id] ?? blank();
  all[id] = { ...p, quick: { ...p.quick, [i]: choice } };
  writeKey(LESSONS_KEY, all);
}

/** Keeps every self-checked full answer, so recall and readiness can be tracked over days. */
export function recordRecall(lessonId: string, qid: string, score: number) {
  const all = { ...readKey<LessonStore>(LESSONS_KEY, {}) };
  const p = all[lessonId] ?? blank();
  const prev = p.recall?.[qid] ?? [];
  all[lessonId] = { ...p, recall: { ...(p.recall ?? {}), [qid]: [...prev, { at: new Date().toISOString(), score }].slice(-20) } };
  writeKey(LESSONS_KEY, all);
}

/** Parses "2", "-0.5", "3/4", "1.5e0" into a number. */
export function parseNum(s: string): number | null {
  const t = s.trim().replace(/−/g, "-").replace(/\s+/g, "");
  if (!t) return null;
  if (/^-?\d+(\.\d+)?\/-?\d+(\.\d+)?$/.test(t)) {
    const [a, b] = t.split("/").map(Number);
    return b === 0 ? null : a / b;
  }
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

/** Score 0–10 for a numeric answer: share of fields within tolerance. */
export function gradeNum(p: Practice, given: string[]): { score: number; right: boolean[] } {
  const ans = (Array.isArray(p.answer) ? p.answer : [p.answer ?? 0]) as number[];
  const tol = p.tol ?? 0.01;
  const right = ans.map((a, i) => {
    const g = parseNum(given[i] ?? "");
    return g !== null && Math.abs(g - a) <= tol * Math.max(1, Math.abs(a));
  });
  return { score: Math.round((right.filter(Boolean).length / ans.length) * 10), right };
}

/** Records a graded attempt; question-bank rungs also update the Finals Q-bank item. */
export function recordAttempt(lessonId: string, p: Practice, score: number, given?: string) {
  const all = { ...readKey<LessonStore>(LESSONS_KEY, {}) };
  const lp = all[lessonId] ?? blank();
  const prev = lp.practice[p.id];
  all[lessonId] = { ...lp, practice: { ...lp.practice, [p.id]: { score, tries: (prev?.tries ?? 0) + 1, at: new Date().toISOString(), given } } };
  writeKey(LESSONS_KEY, all);
  const l = lessonById(lessonId);
  if (p.qno && l) syncQbank(l.subject, l.unit, p.qno, score);
}

function syncQbank(subject: string, unit: number, qno: string, score: number) {
  const q = FINALS.questions.find((x) => x[1] === subject && x[2] === unit && x[4] === qno);
  if (!q) return;
  const nid = finalsNoteId(subject);
  const iid = finalsItemId(q[0]);
  const topics = { ...readKey<Record<string, StudyItem[]>>("vc_note_topics_v1", {}) };
  const items = topics[nid];
  if (!items) return;
  topics[nid] = items.map((it) =>
    it.id !== iid
      ? it
      : {
          ...it,
          attempts: (it.attempts ?? 0) + 1,
          lastScore: score,
          lastAt: new Date().toISOString(),
          done: it.done || score >= 7,
          weak: score < 5 ? true : score >= 7 ? false : it.weak,
          masteredAt: score >= 7 ? it.masteredAt ?? new Date().toISOString() : it.masteredAt,
        }
  );
  writeKey("vc_note_topics_v1", topics);
  // Got it right in a lesson: a to-do that is only this question counts as done too.
  // (Lesson to-dos with several questions tick themselves once all of them are done.)
  if (score >= 7) tickTasksWhere((t) => t.refs?.length === 1 && t.refs[0].itemId === iid);
}

const ROMAN = ["", "I", "II", "III", "IV", "V"];
/** The plan's to-do for a lesson ("Lesson: L1 · …", "Lesson: Foundations II: …", "Lesson: Chemistry foundations I: …"). */
function isLessonTask(l: Lesson, title: string) {
  if (title.startsWith(`${l.id} · `)) return true;
  if (!title.startsWith("Lesson: ")) return false;
  if (l.kind !== "foundation") return title.startsWith(`Lesson: ${l.id} · `);
  const pre = ({ MA101BS: "Foundations", CH102BS: "Chemistry foundations", EC104ES: "EDC foundations", CS105ES: "PPS foundations" } as Record<string, string>)[l.subject] ?? "Foundations";
  return title.startsWith(`Lesson: ${pre} ${ROMAN[l.unit]}:`);
}

/** Teacher-marked important question? */
export function isImportant(subject: string, unit: number, qno?: string): boolean {
  if (!qno) return false;
  return FINALS.questions.some((q) => q[1] === subject && q[2] === unit && q[4] === qno && q[14] === true);
}

export const RUNG_LABEL: Record<Rung, string> = { warm: "Warm-up", build: "Build", saq: "2-mark question", exam: "Long question" };

/** Lesson score: average of the best attempt on each practice item tried (0–100), and how many were tried. */
export function lessonScore(l: Lesson, p?: LessonProgress) {
  const tried = l.practice.filter((x) => p?.practice[x.id]);
  const avg = tried.length ? tried.reduce((a, x) => a + p!.practice[x.id].score, 0) / tried.length : 0;
  const quickRight = l.quick.filter((q, i) => p?.quick[i] === q.answer).length;
  return { pct: Math.round(avg * 10), tried: tried.length, total: l.practice.length, quickRight, quickTotal: l.quick.length };
}
export type Mastery = "new" | "started" | "shaky" | "good" | "mastered";
export function mastery(l: Lesson, p?: LessonProgress): Mastery {
  const s = lessonScore(l, p);
  if (!p?.opened && !s.tried) return "new";
  if (s.tried < Math.ceil(s.total / 2)) return "started";
  if (s.pct >= 85 && s.tried === s.total) return "mastered";
  if (s.pct >= 65) return "good";
  return "shaky";
}
export const MASTERY_LABEL: Record<Mastery, string> = { new: "Not started", started: "In progress", shaky: "Needs work", good: "Good", mastered: "Mastered" };

/** Practice items you got wrong (score < 5) and haven't fixed since: they become flashcards. */
export function missedItems(store: LessonStore): { lesson: Lesson; p: Practice }[] {
  const out: { lesson: Lesson; p: Practice }[] = [];
  for (const l of LESSONS) for (const p of l.practice ?? []) {
    const a = store[l.id]?.practice[p.id];
    if (a && a.score < 5) out.push({ lesson: l, p });
  }
  return out;
}

/** A unit test: auto-graded items (mcq/num) from every lesson of the unit, shuffled, max n. */
/** A unit quiz: every important question-bank question of the unit (short answers first), then up to `n` quick auto-graded checks. */
export function unitTest(subject: string, unit: number, n = 6): { lesson: Lesson; p: Practice }[] {
  const ls = LESSONS.filter((l) => l.subject === subject && l.unit === unit && l.ready !== false);
  const bank = ls.flatMap((l) => l.practice.filter((p) => p.rung === "saq" || p.rung === "exam").map((p) => ({ lesson: l, p })));
  bank.sort((a, b) => Number(a.p.rung === "exam") - Number(b.p.rung === "exam"));
  const pool = ls.flatMap((l) => l.practice.filter((p) => p.type !== "self" && p.rung !== "saq" && p.rung !== "exam").map((p) => ({ lesson: l, p })));
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return [...bank, ...pool.slice(0, n)];
}

/** The next lesson to do: the earliest planned one that isn't mastered/read, else the first unread. */
export function nextLesson(store: LessonStore): Lesson | undefined {
  const pending = LESSONS.filter((l) => l.ready !== false && !store[l.id]?.read);
  return pending.sort((a, b) => (a.date ?? "9").localeCompare(b.date ?? "9") || (a.start ?? "99").localeCompare(b.start ?? "99"))[0];
}
