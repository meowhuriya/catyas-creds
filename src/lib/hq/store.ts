"use client";

import { readKey, useStored, writeKey } from "@/lib/notes/study";
import type { Area } from "@/lib/hq/seed";

/** Everything Semester 2 HQ saves lives in this one synced key. */
export const HQ_KEY = "vc_hq_v1";

export type TaskStatus = "done" | "skipped" | "moved" | "dropped";
export interface TaskState { status?: TaskStatus; minutes?: number; at?: number; movedTo?: string; note?: string }
export interface CustomTask { id: string; date: string; text: string; area: Area; subject?: string; minutes: number; createdAt: number; carriedFrom?: string }
export interface Session { id: string; taskId?: string; label: string; area: Area; start: number; end: number; minutes: number; date: string }
export interface Running { taskId?: string; label: string; area: Area; start: number; pausedMs: number; pausedAt?: number }
export interface UnitState { class?: string; explain?: boolean; practice?: number; t1?: number; t2?: number; mid?: number; may?: number; final?: number }
export interface Mistake { id: string; subject: string; unit?: string; q: string; wrong: string; idea: string; date: string; fixed?: boolean }
export interface Marks { mid1?: number; mid2?: number; cbt?: number; asg1?: number; asg2?: number; viva?: number; sheets?: number; final?: number }
export interface ProblemMistake { misunderstood?: string; why?: string; insight?: string; recognise?: string }
export interface ProblemState {
  status?: "attempted" | "solved"; date?: string; minutes?: number; attempts?: number; alone?: boolean; redo?: boolean;
  approach?: string; notes?: string; mistake?: ProblemMistake; revisit?: string;
}
export interface LabItem { done?: boolean; written?: boolean; signed?: boolean; understood?: boolean }
export interface WeekCheck { sleep?: number; best?: string; dropped?: string }
export interface HqSettings { bedtime: string; pass: number; finalMin?: number; totalMin?: number; examDates: Record<string, { start: string; end: string }>; labDates: Record<string, string> }

export interface PullRequest { id: string; repo: string; title: string; url?: string; status: "idea" | "working" | "sent" | "changes" | "merged" | "closed"; review?: string; date?: string }
export interface Paper { id: string; title: string; url?: string; problem?: string; method?: string; data?: string; result?: string; doubt?: string; date?: string }
export interface ResearchQ { id: string; q: string; why?: string; data?: string; check?: string; status: "idea" | "shortlist" | "chosen" | "dropped" }
export interface ProjectLog { id: string; date: string; kind: "decision" | "progress" | "problem"; text: string; why?: string }
export interface Growth {
  prs: PullRequest[]; papers: Paper[]; questions: ResearchQ[];
  ideaScores: Record<string, number[]>; extraIdeas: string[]; mainProject?: string;
  milestones: Record<string, boolean>; projectLog: ProjectLog[];
  skills: Record<string, { passed?: string; note?: string; tries?: number }>;
  opps: Record<string, { status?: "watching" | "applying" | "sent" | "result"; note?: string }>;
  wins: { id: string; date: string; text: string; proof?: string }[];
  cs50: Record<string, { lecture?: boolean; problems?: boolean; note?: string }>;
}
export interface TransferState {
  colleges: Record<string, { emailed?: string; reply?: string; accepted?: "yes" | "no" | "unclear"; aid?: "yes" | "no" | "unclear"; notes?: string }>;
  gate: Record<number, boolean>; timeline: Record<number, boolean>; papers: Record<string, boolean>;
  essay: Record<number, string>; final: Record<string, Record<string, boolean>>; decision?: "go" | "no-go";
}

export interface HqState {
  tasks: Record<string, TaskState>;
  edits: Record<string, { text?: string; date?: string; minutes?: number }>;
  custom: CustomTask[];
  sessions: Session[];
  running?: Running;
  reflections: Record<string, string>;
  minimum: Record<string, boolean>;
  examMode: "auto" | "on" | "off";
  units: Record<string, UnitState>;
  mistakes: Mistake[];
  marks: Record<string, Marks>;
  labGrades: Record<string, string>;
  attendance: Record<string, { held?: number; attended?: number }>;
  problems: Record<string, ProblemState>;
  labs: Record<string, Record<string, LabItem>>;
  deadlinesDone: Record<string, boolean>;
  assignments: Record<string, { a1?: boolean; a2?: boolean; viva?: boolean; vivaIdea?: string }>;
  weekChecks: Record<string, WeekCheck>;
  settings: HqSettings;
  growth: Growth;
  transfer: TransferState;
}

export const EMPTY_HQ: HqState = {
  tasks: {}, edits: {}, custom: [], sessions: [], reflections: {}, minimum: {}, examMode: "auto", units: {}, mistakes: [], marks: {},
  labGrades: {}, attendance: {}, problems: {}, labs: {}, deadlinesDone: {}, assignments: {}, weekChecks: {},
  settings: { bedtime: "22:30", pass: 70, examDates: {}, labDates: {} },
  growth: { prs: [], papers: [], questions: [], ideaScores: {}, extraIdeas: [], milestones: {}, projectLog: [], skills: {}, opps: {}, wins: [], cs50: {} },
  transfer: { colleges: {}, gate: {}, timeline: {}, papers: {}, essay: {}, final: {} },
};

function fill(s: Partial<HqState> | null | undefined): HqState {
  const x = { ...EMPTY_HQ, ...(s ?? {}) } as HqState;
  x.settings = { ...EMPTY_HQ.settings, ...(s?.settings ?? {}) };
  x.growth = { ...EMPTY_HQ.growth, ...(s?.growth ?? {}) };
  x.transfer = { ...EMPTY_HQ.transfer, ...(s?.transfer ?? {}) };
  return x;
}
export function readHq(): HqState { return fill(readKey<Partial<HqState>>(HQ_KEY, EMPTY_HQ)); }
export function useHq(): HqState { return fill(useStored<Partial<HqState>>(HQ_KEY, EMPTY_HQ)); }
export function updateHq(fn: (s: HqState) => HqState) { writeKey(HQ_KEY, fn(readHq())); }

export const uid = (p: string) => `${p}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

export function setTask(id: string, patch: TaskState | null) {
  updateHq((s) => {
    const t = { ...s.tasks };
    if (patch === null) delete t[id]; else t[id] = { ...t[id], ...patch, at: Date.now() };
    return { ...s, tasks: t };
  });
}
export function patch<K extends keyof HqState>(key: K, fn: (v: HqState[K]) => HqState[K]) {
  updateHq((s) => ({ ...s, [key]: fn(s[key]) }));
}
