/**
 * Turns "what's left to master" across every subject into a day's question blocks.
 * The AI decides the split when it's switched on; this file also has an on-device fallback.
 * Two kinds of block: "learn" (questions not mastered yet) and "review" (spaced recall of ones you know).
 */
import { getSubject } from "@/lib/notes/curriculum";
import { QEntry, estMinutes, smartOpen } from "@/lib/notes/questions";
import { Exam, daysLeft } from "@/lib/notes/study";
import { FocusTask, makeTask } from "@/lib/focus/store";
import { byRecallDue, isRecallDue } from "@/lib/notes/recall";

export interface PlanChapter {
  name: string; // "" = no chapter
  open: number;
  weak: number;
  untried: number;
  due: number; // known questions due for recall
  avgMin: number;
}
export interface PlanSubject {
  id: string;
  code: string;
  title: string;
  exam?: string;
  daysLeft: number | null;
  chapters: PlanChapter[];
}
export interface PlanBlock {
  subjectId: string;
  chapter: string;
  count: number;
  kind?: "learn" | "review";
  why?: string;
}

export function planInput(entries: QEntry[], exams: Exam[]): PlanSubject[] {
  const bySubject = new Map<string, QEntry[]>();
  for (const e of entries) if (!e.item.done || isRecallDue(e.item)) bySubject.set(e.subjectId, [...(bySubject.get(e.subjectId) ?? []), e]);
  const out: PlanSubject[] = [];
  for (const [id, list] of bySubject) {
    const s = getSubject(id);
    const exam = exams
      .filter((x) => (x.subjectIds ?? [x.subjectId]).includes(id) && (daysLeft(x.date) ?? 1) >= 0)
      .sort((a, b) => (a.date || "9").localeCompare(b.date || "9"))[0];
    const chapters = new Map<string, QEntry[]>();
    for (const e of list) chapters.set(e.chapter, [...(chapters.get(e.chapter) ?? []), e]);
    out.push({
      id,
      code: s?.code ?? id,
      title: s?.title ?? id,
      exam: exam?.name,
      daysLeft: exam ? daysLeft(exam.date) : null,
      chapters: Array.from(chapters, ([name, l]) => {
        const open = l.filter((e) => !e.item.done);
        return {
          name,
          open: open.length,
          weak: open.filter((e) => e.item.weak).length,
          untried: open.filter((e) => !e.item.attempts).length,
          due: l.filter((e) => e.item.done).length,
          avgMin: Math.round(l.reduce((a, e) => a + estMinutes(e.item), 0) / l.length),
        };
      }),
    });
  }
  return out;
}

/** On-device split: more time to subjects with sooner exams and more weak / open questions, plus one short recall block. */
export function fallbackBlocks(subjects: PlanSubject[], budgetMin: number): PlanBlock[] {
  const urgency = (s: PlanSubject) => {
    const open = s.chapters.reduce((a, c) => a + c.open + c.weak, 0);
    const days = s.daysLeft === null ? 30 : Math.max(1, s.daysLeft);
    return open / days;
  };
  const blocks: PlanBlock[] = [];
  // a short recall block first (about a sixth of the day) when known questions are due again
  const dueCh = subjects
    .flatMap((s) => s.chapters.filter((c) => c.due > 0).map((c) => ({ s, c })))
    .sort((a, b) => (a.s.daysLeft ?? 99) - (b.s.daysLeft ?? 99) || b.c.due - a.c.due)[0];
  let budget = budgetMin;
  if (dueCh) {
    const count = Math.max(1, Math.min(dueCh.c.due, Math.floor(budgetMin / 6 / Math.max(2, dueCh.c.avgMin / 2))));
    blocks.push({ subjectId: dueCh.s.id, chapter: dueCh.c.name, count, kind: "review", why: "Recall: due again" });
    budget -= count * Math.max(2, dueCh.c.avgMin / 2);
  }
  const ranked = [...subjects].filter((s) => s.chapters.some((c) => c.open > 0)).sort((a, b) => urgency(b) - urgency(a));
  const total = ranked.reduce((a, s) => a + urgency(s), 0) || 1;
  for (const s of ranked) {
    let share = (budget * urgency(s)) / total;
    if (share < 8 && blocks.some((b) => b.kind !== "review")) continue;
    const chapters = [...s.chapters].filter((c) => c.open > 0).sort((a, b) => b.weak - a.weak || b.open - a.open);
    for (const c of chapters) {
      if (share < c.avgMin * 0.6 || blocks.length >= 6) break;
      const count = Math.max(1, Math.min(c.open, Math.floor(share / c.avgMin)));
      blocks.push({ subjectId: s.id, chapter: c.name, count, kind: "learn", why: s.daysLeft !== null ? `${s.exam} in ${s.daysLeft}d` : undefined });
      share -= count * c.avgMin;
    }
  }
  return blocks;
}

/** Picks the actual questions for each block (weak first; recall = oldest due first), skipping ones already planned. */
export function blocksToTasks(blocks: PlanBlock[], entries: QEntry[], already: Set<string>): FocusTask[] {
  const used = new Set(already);
  const tasks: FocusTask[] = [];
  for (const b of blocks) {
    const inChapter = entries.filter((e) => e.subjectId === b.subjectId && e.chapter === (b.chapter ?? "") && !used.has(e.key));
    const review = b.kind === "review";
    const pool = review ? byRecallDue(inChapter.filter((e) => isRecallDue(e.item))) : smartOpen(inChapter);
    const pick = pool.slice(0, Math.max(1, Math.round(b.count)));
    if (!pick.length) continue;
    pick.forEach((e) => used.add(e.key));
    const s = getSubject(b.subjectId);
    tasks.push(
      makeTask({
        title: `${review ? "Recall · " : ""}${s?.code ?? b.subjectId} · ${b.chapter || "Mixed questions"}`,
        kind: "questions",
        subjectId: b.subjectId,
        chapter: b.chapter || undefined,
        refs: pick.map((e) => ({ noteId: e.noteId, itemId: e.itemId })),
        auto: true,
        why: b.why,
      })
    );
  }
  return tasks;
}
