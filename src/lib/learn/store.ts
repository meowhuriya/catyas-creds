"use client";

import { readKey, useStored, writeKey } from "@/lib/notes/study";
import type { Course } from "@/lib/learn/types";

/** Everything the semester-2 lessons save, in one synced key, per subject. */
export const LEARN_KEY = "vc_learn_v1";

export interface Attempt { date: string; at: number; score: number; got: string[]; missed: string[] }
export interface LessonState { checks: Record<string, { ok: boolean; tries: number }>; secDone: Record<string, boolean>; seconds: number; doneAt?: number; practice?: Record<string, boolean> }
export interface TestRun { date: string; at: number; score: number; pct: number; total: number; wrong: number[] }
export interface CourseState { lessons: Record<string, LessonState>; attempts: Record<string, Attempt[]>; tests?: Record<string, TestRun[]> }
export type LearnState = Record<string, CourseState>;
const EMPTY_C: CourseState = { lessons: {}, attempts: {} };

export function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
export function readLearn(): LearnState { return readKey<LearnState>(LEARN_KEY, {}) ?? {}; }
export function useLearn(): LearnState { return useStored<LearnState>(LEARN_KEY, {}) ?? {}; }
export const cs = (s: LearnState, course: string): CourseState => ({ ...EMPTY_C, ...(s[course] ?? {}) });
export function updateCourse(course: string, fn: (c: CourseState) => CourseState) {
  const s = readLearn(); writeKey(LEARN_KEY, { ...s, [course]: fn(cs(s, course)) });
}
export function lessonState(c: CourseState, id: string): LessonState { return c.lessons[id] ?? { checks: {}, secDone: {}, seconds: 0 }; }
export function setLesson(course: string, id: string, fn: (l: LessonState) => LessonState) {
  updateCourse(course, (c) => ({ ...c, lessons: { ...c.lessons, [id]: fn(lessonState(c, id)) } }));
}
export function recordCheck(course: string, lessonId: string, key: string, ok: boolean) {
  setLesson(course, lessonId, (l) => {
    const prev = l.checks[key]; if (prev?.ok) return l;
    return { ...l, checks: { ...l.checks, [key]: { ok, tries: (prev?.tries ?? 0) + 1 } } };
  });
}
export function recordAttempt(c: Course, qid: string, got: string[]) {
  const q = c.questions[qid]; if (!q) return 0;
  const all = q.rubric.map((r) => r.id); const g = all.filter((x) => got.includes(x));
  const score = Math.round(((10 * g.length) / Math.max(1, all.length)) * 10) / 10;
  const a: Attempt = { date: today(), at: Date.now(), score, got: g, missed: all.filter((x) => !g.includes(x)) };
  updateCourse(c.key, (s) => ({ ...s, attempts: { ...s.attempts, [qid]: [...(s.attempts[qid] ?? []), a] } }));
  return score;
}
export function repeatMisses(c: CourseState, qid: string): string[] {
  const n: Record<string, number> = {};
  for (const a of c.attempts[qid] ?? []) for (const m of a.missed) n[m] = (n[m] ?? 0) + 1;
  return Object.keys(n).filter((k) => n[k] >= 2);
}
/** Mastered = 9/10 or better on two different days. */
export function mastery(c: CourseState, qid: string): "new" | "learning" | "weak" | "mastered" {
  const at = c.attempts[qid] ?? []; if (!at.length) return "new";
  if (new Set(at.filter((a) => a.score >= 9).map((a) => a.date)).size >= 2) return "mastered";
  const last = at[at.length - 1];
  if (last.score < 7 || at.filter((a) => a.score < 9).length >= 2) return "weak";
  return "learning";
}
export function fixList(c: CourseState): string[] {
  return Object.keys(c.attempts).filter((q) => {
    const at = c.attempts[q]; if (!at?.length || mastery(c, q) === "mastered") return false;
    return at[at.length - 1].score < 9 || repeatMisses(c, q).length > 0;
  });
}

export function recordTest(course: string, unit: string, run: TestRun) {
  updateCourse(course, (c) => ({ ...c, tests: { ...(c.tests ?? {}), [unit]: [...(c.tests?.[unit] ?? []), run] } }));
}
