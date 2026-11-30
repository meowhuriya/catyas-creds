/**
 * Exam ranks: a 22-step ladder from Iron 1 to Radiant, set by how much of the exam you have mastered
 * (questions ticked off + the exam's own to-dos). 100% = Radiant.
 */
import { Exam, StudyItem, progressOf, scopedTopics, sumProgress } from "@/lib/notes/study";
import { VaultNote } from "@/lib/notes/vault-types";

export type ExamTierId = "iron" | "bronze" | "silver" | "gold" | "platinum" | "diamond" | "immortal" | "radiant";
export const EXAM_TIERS: { id: ExamTierId; name: string; color: string; light: string; dark: string }[] = [
  { id: "iron", name: "Iron", color: "#8A9099", light: "#C9CED6", dark: "#4A4F57" },
  { id: "bronze", name: "Bronze", color: "#B47A45", light: "#E6B98A", dark: "#6B4423" },
  { id: "silver", name: "Silver", color: "#B8C2CE", light: "#F1F5F9", dark: "#6B7785" },
  { id: "gold", name: "Gold", color: "#E9B949", light: "#FFE7A3", dark: "#9A6B12" },
  { id: "platinum", name: "Platinum", color: "#38B6C4", light: "#A7F0F7", dark: "#16707B" },
  { id: "diamond", name: "Diamond", color: "#A879F2", light: "#E2CCFF", dark: "#5B32A6" },
  { id: "immortal", name: "Immortal", color: "#D9435F", light: "#FFA3B3", dark: "#7D1530" },
  { id: "radiant", name: "Radiant", color: "#FFD66B", light: "#FFFBE6", dark: "#C98A12" },
];
export const MAX_STEP = 21; // 0 = Iron 1 … 20 = Immortal 3, 21 = Radiant

export interface ExamRank {
  step: number; // -1 = unrated
  tier: (typeof EXAM_TIERS)[number] | null;
  div: number; // 1-3 (0 for Radiant / unrated)
  name: string; // "Gold 2"
  /** % needed for the next step (null at Radiant) */
  nextAt: number | null;
}

export function stepAt(pct: number): number {
  if (pct >= 100) return MAX_STEP;
  if (pct <= 0) return -1;
  return Math.min(MAX_STEP - 1, Math.floor((pct * MAX_STEP) / 100));
}

export function rankOfStep(step: number): ExamRank {
  if (step < 0) return { step: -1, tier: null, div: 0, name: "Unrated", nextAt: 1 };
  if (step >= MAX_STEP) return { step: MAX_STEP, tier: EXAM_TIERS[7], div: 0, name: "Radiant", nextAt: null };
  const tier = EXAM_TIERS[Math.floor(step / 3)];
  const div = (step % 3) + 1;
  return { step, tier, div, name: `${tier.name} ${div}`, nextAt: step + 1 >= MAX_STEP ? 100 : Math.ceil(((step + 1) * 100) / MAX_STEP) };
}

export const examRank = (pct: number) => rankOfStep(stepAt(pct));

/** Same readiness the exam card shows: mastered questions + done exam to-dos. */
export function examReadiness(exam: Exam, allNotes: VaultNote[], allTopics: Record<string, StudyItem[]>): number {
  const topics = scopedTopics(exam, allTopics);
  const notes = exam.noteIds.map((id) => allNotes.find((n) => n.id === id)).filter(Boolean) as VaultNote[];
  return sumProgress([sumProgress(notes.map((n) => progressOf(topics[n.id]))), progressOf(exam.todos)]).pct;
}
