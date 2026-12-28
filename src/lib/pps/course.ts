import raw from "@/data/pps-course.json";

export type Check =
  | { kind: "mcq"; prompt: string; code?: string | null; options: string[]; correct: number; whys: string[]; hint?: string | null }
  | { kind: "out"; prompt: string; code: string; expected: string; why: string; hint?: string | null };
export interface Section { h: string; body: string; checks: Check[] }
export interface PLesson {
  id: string; n: number; unit: number; title: string; minutes: number; qs: string[]; needs: string[];
  foundation_for?: string[]; sections: Section[]; solve: string;
}
export interface RubricItem { id: string; k: string; t: string }
export interface PQuestion {
  id: string; unit: number; unitName: string; kind: "saq" | "laq"; no: string; marks: number; q: string; answer: string;
  rubric: RubricItem[]; progs: string[];
}
export interface TraceFrame { fn: string; v: [string, string, number][] }
export interface TraceStep { l: number; fr: TraceFrame[]; k: string; c?: [string, number]; r?: string; end?: boolean }
export interface PProgram { title: string; code: string; input: string[]; notes: Record<string, string>; trace: TraceStep[] }
export interface PlanDay { date: string; label: string; items: { kind: "lesson" | "rewrite" | "mock" | "cheat"; ref: string; minutes: number; note?: string }[] }

interface Raw { subject: string; name: string; exam: string; units: Record<string, string>; lessons: PLesson[]; questions: Record<string, PQuestion>; programs: Record<string, PProgram>; plan?: PlanDay[] }
const D = raw as unknown as Raw;

export const PPS = D;
export const LESSONS: PLesson[] = D.lessons;
export const QUESTIONS: Record<string, PQuestion> = D.questions;
export const PROGRAMS: Record<string, PProgram> = D.programs;
export const PLAN: PlanDay[] = D.plan ?? [];
export const ALL_QIDS = Object.keys(D.questions).sort(qSort);
export const ROMAN = ["", "I", "II", "III", "IV", "V"];

export function qSort(a: string, b: string) {
  const qa = D.questions[a], qb = D.questions[b];
  return qa.unit - qb.unit || (qa.kind === qb.kind ? Number(qa.no) - Number(qb.no) : qa.kind === "saq" ? -1 : 1);
}
export function qLabel(id: string) {
  const q = D.questions[id]; if (!q) return id;
  return `Unit ${ROMAN[q.unit]} · ${q.kind === "saq" ? "SAQ" : "Q"}${q.no}`;
}
export function lessonFor(qid: string) { return LESSONS.find((l) => l.qs.includes(qid)); }
export function lessonById(id: string) { return LESSONS.find((l) => l.id === id); }
export const UNIT_NAME = (u: number) => D.units[String(u)] ?? "";
