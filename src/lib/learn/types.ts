export type Check =
  | { kind: "mcq"; prompt: string; code?: string | null; options: string[]; correct: number; whys: string[]; hint?: string | null }
  | { kind: "num"; prompt: string; answer: number; tol?: number; unit?: string; why: string; hint?: string | null }
  | { kind: "out"; prompt: string; code: string; expected: string; why: string; hint?: string | null };
export interface Section { h: string; body: string; checks: Check[] }
export interface LLesson {
  id: string; n: number; unit: string; title: string; minutes: number; date: string; qs: string[]; needs: string[];
  sections: Section[]; solve: string; practice?: { q: string; a: string }[]; test?: string;
}
export interface RubricItem { id: string; k: string; t: string }
export interface LQuestion { id: string; unit: string; kind: "saq" | "laq"; marks: number; q: string; answer: string; rubric: RubricItem[]; progs: string[]; source: "practice" | "qbank" }
export interface LProgram { title: string; code: string; notes: Record<string, string>; output: string; input?: string }
export interface Frame { svg: string; cap: string }
export interface Course {
  key: string; code: string; name: string; short: string; units: Record<string, string>;
  lessons: LLesson[]; questions: Record<string, LQuestion>; programs: Record<string, LProgram>;
  figs: Record<string, string>; frames: Record<string, Frame[]>;
  tests?: Record<string, { minutes: number; title: string; items: Check[] }>;
}
