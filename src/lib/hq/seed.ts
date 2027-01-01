import raw from "@/data/hq-sem2.json";

export type Area = "academics" | "labs" | "coding" | "cs50" | "build" | "opensource" | "research" | "project" | "career" | "rest" | "exam" | "note" | "review" | "other";
export interface Block { id: string; slot: string; text: string; area: Area; subject?: string; minutes: number; problems?: number[] }
export interface Day { date: string; dow: string; blocks: Block[] }
export interface Week { n: number; start: string; end: string; type: string; summary: string; hours: number | null; days: Day[] }
export interface Unit { key: string; title: string; topics: string; exam: "mid1" | "mid2" }
export interface Subject { key: string; code: string; name: string; short: string; day: string; credits: number; kind: "theory" | "drawing"; color: string; test: string; units: Unit[] }
export interface Exam { key: string; name: string; start: string; end: string; modeDays: number; covers: string }
export interface Deadline { id: string; title: string; date: string; area: Area; note?: string }
export interface Lab { key: string; code: string; name: string; short: string; required: number | null; ready: string; items: string[]; note?: string }
export interface Problem { n: number; lc: number; title: string; level: "Easy" | "Medium" | "Hard"; topic: string; planned: string; test: number | null; url: string }
export interface Opportunity { name: string; opens: string | null; closes: string | null; who: string; checks: string; pay: string; note?: string }
export interface Grading {
  theory: { mids: number; assignments: number; viva: number; final: number; note: string };
  drawing: { sheets: number; mids: number; final: number; note: string };
  grades: [string, number, number][]; gradesSource: string; cbt: string;
  attendance: { min: number; safe: number }; targets: { mid1: number; mid2: number; sgpa: number };
}
export interface Seed {
  version: number; semester: { name: string; start: string; end: string; bedtime: string; language: string };
  subjects: Subject[]; exams: Exam[]; deadlines: Deadline[]; viva: Record<string, string>; labs: Lab[]; labProject: string; grading: Grading;
  opportunities: Opportunity[]; projectQuestions: string[]; projectIdeas: string[]; skills: { name: string; test: string; by: string }[];
  weeks: Week[]; problems: Problem[]; rules: string[];
  transfer: Transfer;
}
export interface College { name: string; priority: number; last: string; aid: string; note: string; sat: string }
export interface Transfer {
  goal: string; steps: [string, string][]; gate: { date: string; checks: string[] }; rules: string[]; colleges: College[];
  timeline: [string, string | null, string][]; messages: [string, string][];
  essay: { question: string; find: string[]; order: string[] }; papers: [string, string][]; aid: [string, string][];
  aidRule: string; finalCheck: string[]; finalColleges: string[];
}

export const SEED = raw as unknown as Seed;
export const SUBJECTS = SEED.subjects;
export const LABS = SEED.labs;
export const PROBLEMS = SEED.problems;
export const subjectByKey = (k?: string) => SUBJECTS.find((s) => s.key === k);

export const AREA_LABEL: Record<string, string> = {
  academics: "College", labs: "Labs", coding: "Coding", cs50: "CS50", build: "Build", opensource: "Open source", research: "Research",
  project: "Project", career: "Career", rest: "Rest", exam: "Exam", note: "Note", review: "Review", other: "Other",
};
/** Areas that stop during exam mode (planner rule 1). */
export const PAUSED_IN_EXAM: Area[] = ["coding", "cs50", "build", "opensource", "research", "project", "career"];
export const SUBJECT_LABEL = (k?: string) => (k === "backlog" ? "Backlog" : k === "internal" ? "Internals" : subjectByKey(k)?.short ?? "");

export const DAYS_FULL: Record<string, string> = { Mon: "Mondays", Tue: "Tuesdays", Wed: "Wednesdays", Thu: "Thursdays", Fri: "Fridays", Sat: "Saturdays", Sun: "Sundays" };
