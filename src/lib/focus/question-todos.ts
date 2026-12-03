import { FocusTask, makeTask } from "@/lib/focus/store";
import { QEntry, refKey } from "@/lib/notes/questions";

/**
 * One to-do per question: the to-do's title is the question itself,
 * so the list shows exactly what to study. Questions already open on the list are skipped.
 */
export function questionTodos(entries: QEntry[], existing: FocusTask[]): FocusTask[] {
  const have = new Set(existing.filter((t) => !t.done).flatMap((t) => (t.refs ?? []).map(refKey)));
  const out: FocusTask[] = [];
  for (const e of entries) {
    if (have.has(e.key)) continue;
    have.add(e.key);
    out.push(
      makeTask({
        title: e.item.text.replace(/\s+/g, " ").trim(),
        kind: "questions",
        subjectId: e.subjectId,
        chapter: e.chapter || undefined,
        refs: [{ noteId: e.noteId, itemId: e.itemId }],
      })
    );
  }
  return out;
}
