"use client";

import * as React from "react";
import { CalendarPlus, Wand2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { SUBJECTS, getSubject } from "@/lib/notes/curriculum";
import { KIND_LABEL, AssignmentKind, makeParts, useAssignments } from "@/lib/assignments/store";
import { parseCapture } from "@/lib/assignments/capture";
import { downloadIcs } from "@/lib/calendar/ics";
import { useExams } from "@/lib/notes/study";

/** Paste the teacher's message; it becomes an assignment (title, course, due date, parts). Fix anything before adding. */
export function QuickCapture({ preferSubjects }: { preferSubjects: string[] }) {
  const store = useAssignments();
  const { exams } = useExams();
  const toast = useToast();
  const [text, setText] = React.useState("");
  const [over, setOver] = React.useState<{ title?: string; due?: string; subjectId?: string; kind?: AssignmentKind }>({});
  const draft = React.useMemo(() => parseCapture(text, preferSubjects), [text, preferSubjects]);
  const d = { ...draft, ...Object.fromEntries(Object.entries(over).filter(([, v]) => v !== undefined)) } as typeof draft;

  const add = () => {
    if (!d.subjectId) return toast.info("Pick the course", "I couldn't tell which course this is for.");
    store.save({ subjectId: d.subjectId, title: d.title, kind: d.kind, due: d.due, parts: makeParts(d.parts), notes: text.length > 200 ? text.slice(0, 2000) : undefined });
    toast.success("Assignment added", `${d.title}${d.due ? ` · due ${new Date(d.due + "T00:00:00").toLocaleDateString(undefined, { day: "numeric", month: "short" })}` : ""}`);
    setText("");
    setOver({});
  };

  return (
    <section className="vc-tile space-y-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-app-ink"><Wand2 className="h-4 w-4 text-[var(--color-accent)]" /> Quick add</h2>
        <button onClick={() => downloadIcs(exams, store.assignments)} className="inline-flex items-center gap-1 text-xs font-medium text-app-ink-muted hover:text-app-ink" title="A calendar file with every exam and deadline (opens in Google / Apple Calendar), with reminders">
          <CalendarPlus className="h-3.5 w-3.5" /> Add deadlines to my calendar
        </button>
      </div>
      <textarea value={text} onChange={(e) => { setText(e.target.value); setOver({}); }} rows={text ? 3 : 2} placeholder={"Paste the message from your teacher or class group, e.g.\nPPS assignment: answer Q1-Q5 of unit 3, submit by Friday"}
        className="w-full resize-y rounded-control border border-app-border bg-app-surface px-3 py-2 text-sm outline-none focus:border-app-accent" />
      {text.trim() && (
        <div className="flex flex-wrap items-end gap-2 text-xs">
          <label className="min-w-[200px] flex-1 space-y-1 text-app-ink-muted">Title
            <input value={d.title} onChange={(e) => setOver({ ...over, title: e.target.value })} className="w-full rounded-control border border-app-border bg-app-surface px-2 py-1.5 text-sm text-app-ink" />
          </label>
          <label className="space-y-1 text-app-ink-muted">Course
            <select value={d.subjectId ?? ""} onChange={(e) => setOver({ ...over, subjectId: e.target.value || undefined })} className="block max-w-[200px] rounded-control border border-app-border bg-app-surface px-2 py-1.5 text-sm text-app-ink">
              <option value="">Pick…</option>
              {[...SUBJECTS].sort((a, b) => Number(preferSubjects.includes(b.id)) - Number(preferSubjects.includes(a.id))).map((s) => <option key={s.id} value={s.id}>{s.code} · {s.title}</option>)}
            </select>
          </label>
          <label className="space-y-1 text-app-ink-muted">Due
            <input type="date" value={d.due} onChange={(e) => setOver({ ...over, due: e.target.value })} className="block rounded-control border border-app-border bg-app-surface px-2 py-1.5 text-sm text-app-ink" />
          </label>
          <label className="space-y-1 text-app-ink-muted">Kind
            <select value={d.kind} onChange={(e) => setOver({ ...over, kind: e.target.value as AssignmentKind })} className="block rounded-control border border-app-border bg-app-surface px-2 py-1.5 text-sm text-app-ink">
              {(Object.keys(KIND_LABEL) as AssignmentKind[]).map((k) => <option key={k} value={k}>{KIND_LABEL[k]}</option>)}
            </select>
          </label>
          <Button onClick={add}>Add</Button>
          {d.parts.length > 0 && <p className="w-full text-[11px] text-app-ink-muted">{d.parts.length} numbered part{d.parts.length === 1 ? "" : "s"} found: they become the checklist.{d.subjectId ? ` Course: ${getSubject(d.subjectId)?.title}.` : ""}</p>}
        </div>
      )}
    </section>
  );
}
