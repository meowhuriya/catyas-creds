/**
 * Exam ranks use the same winged rank badges as your days and plans:
 * Iron → Bronze → Silver → Gold → Platinum → Diamond → Master → Grandmaster → Challenger,
 * set by how much of the exam you have mastered (questions + the exam's own to-dos). 100% = Challenger.
 */
import { Exam, StudyItem, progressOf, scopedTopics, sumProgress } from "@/lib/notes/study";
import { VaultNote } from "@/lib/notes/vault-types";
import { TIERS } from "@/lib/rewards/catalog";

export const EXAM_TIERS = TIERS; // iron … challenger (9)
export const MAX_STEP = EXAM_TIERS.length - 1; // 8 = Challenger
/** % ready where each tier starts: evenly spaced, Challenger only at 100%. */
export const STEP_AT = EXAM_TIERS.map((_, i) => (i === 0 ? 1 : i === MAX_STEP ? 100 : Math.round((i * 100) / MAX_STEP)));

export interface ExamRank {
  step: number; // -1 = unrated
  tier: (typeof EXAM_TIERS)[number] | null;
  name: string;
  /** % needed for the next tier (null at the top) */
  nextAt: number | null;
}

/** done = questions/to-dos ticked: a tiny exam can't jump ahead (1 → Iron Spark, 2 → Bronze Vanguard … 5+ → no limit). */
export function stepAt(pct: number, done?: number): number {
  let s = -1;
  STEP_AT.forEach((at, i) => {
    if (pct >= at) s = i;
  });
  if (done !== undefined && done < 5) s = Math.min(s, done - 1);
  return s;
}

export function rankOfStep(step: number): ExamRank {
  if (step < 0) return { step: -1, tier: null, name: "Unrated", nextAt: STEP_AT[0] };
  const i = Math.min(step, MAX_STEP);
  return { step: i, tier: EXAM_TIERS[i], name: EXAM_TIERS[i].name, nextAt: i >= MAX_STEP ? null : STEP_AT[i + 1] };
}

export const examRank = (pct: number) => rankOfStep(stepAt(pct));

/** Same readiness the exam card shows: mastered questions + done exam to-dos. */
export function examReadiness(exam: Exam, allNotes: VaultNote[], allTopics: Record<string, StudyItem[]>): number {
  return examProgress(exam, allNotes, allTopics).pct;
}
export function examProgress(exam: Exam, allNotes: VaultNote[], allTopics: Record<string, StudyItem[]>) {
  const topics = scopedTopics(exam, allTopics);
  const notes = exam.noteIds.map((id) => allNotes.find((n) => n.id === id)).filter(Boolean) as VaultNote[];
  return sumProgress([sumProgress(notes.map((n) => progressOf(topics[n.id]))), progressOf(exam.todos)]);
}
