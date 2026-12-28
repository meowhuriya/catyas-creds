"use client";

import { readKey, useStored, writeKey } from "@/lib/notes/study";
import { QUESTIONS } from "@/lib/pps/course";

/** Everything PPS saves, in one synced key. */
export const PPS_KEY = "vc_pps_v1";

export interface Attempt { date: string; at: number; score: number; got: string[]; missed: string[]; from: "lesson" | "fix" | "mock" }
export interface LessonState { checks: Record<string, { ok: boolean; tries: number }>; secDone: Record<string, boolean>; seconds: number; doneAt?: number }
export interface MockRun { id: string; startedAt: number; endsAt: number; order: string[]; marks: Record<string, { score: number; missed: string[] }>; finishedAt?: number }
export interface PpsState { lessons: Record<string, LessonState>; attempts: Record<string, Attempt[]>; mocks: MockRun[]; tester?: string }

const EMPTY: PpsState = { lessons: {}, attempts: {}, mocks: [] };

export function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
export function readPps(): PpsState { const s = readKey<PpsState>(PPS_KEY, EMPTY); return { ...EMPTY, ...s }; }
export function usePps(): PpsState { const s = useStored<PpsState>(PPS_KEY, EMPTY); return { ...EMPTY, ...s }; }
export function updatePps(fn: (s: PpsState) => PpsState) { writeKey(PPS_KEY, fn(readPps())); }

export function lessonState(s: PpsState, id: string): LessonState {
  return s.lessons[id] ?? { checks: {}, secDone: {}, seconds: 0 };
}
export function setLesson(id: string, fn: (l: LessonState) => LessonState) {
  updatePps((s) => ({ ...s, lessons: { ...s.lessons, [id]: fn(lessonState(s, id)) } }));
}
export function recordCheck(lessonId: string, key: string, ok: boolean) {
  setLesson(lessonId, (l) => {
    const prev = l.checks[key];
    if (prev?.ok) return l;
    return { ...l, checks: { ...l.checks, [key]: { ok, tries: (prev?.tries ?? 0) + 1 } } };
  });
}
export function recordAttempt(qid: string, got: string[], from: Attempt["from"]) {
  const q = QUESTIONS[qid]; if (!q) return 0;
  const all = q.rubric.map((r) => r.id);
  const g = all.filter((x) => got.includes(x));
  const score = Math.round((10 * g.length) / Math.max(1, all.length) * 10) / 10;
  const a: Attempt = { date: today(), at: Date.now(), score, got: g, missed: all.filter((x) => !g.includes(x)), from };
  updatePps((s) => ({ ...s, attempts: { ...s.attempts, [qid]: [...(s.attempts[qid] ?? []), a] } }));
  return score;
}

/** Mastered = 9/10 or better on two different days. */
export function mastery(s: PpsState, qid: string): "new" | "learning" | "weak" | "mastered" {
  const at = s.attempts[qid] ?? [];
  if (!at.length) return "new";
  const goodDays = new Set(at.filter((a) => a.score >= 9).map((a) => a.date));
  if (goodDays.size >= 2) return "mastered";
  const last = at[at.length - 1];
  if (last.score < 7 || weakCount(s, qid) >= 2) return "weak";
  return "learning";
}
/** How many attempts scored under 9. */
export function weakCount(s: PpsState, qid: string) { return (s.attempts[qid] ?? []).filter((a) => a.score < 9).length; }

/** Mark items missed in 2+ attempts: the "keeps going wrong" list. */
export function repeatMisses(s: PpsState, qid: string): string[] {
  const c: Record<string, number> = {};
  for (const a of s.attempts[qid] ?? []) for (const m of a.missed) c[m] = (c[m] ?? 0) + 1;
  return Object.keys(c).filter((k) => c[k] >= 2);
}
export function lastMissed(s: PpsState, qid: string): string[] {
  const at = s.attempts[qid] ?? []; return at.length ? at[at.length - 1].missed : [];
}
/** Questions for the Fix list: last score under 9, or the same item missed twice. */
export function fixList(s: PpsState): string[] {
  return Object.keys(s.attempts).filter((q) => {
    const at = s.attempts[q]; if (!at?.length) return false;
    if (mastery(s, q) === "mastered") return false;
    return at[at.length - 1].score < 9 || repeatMisses(s, q).length > 0;
  });
}
