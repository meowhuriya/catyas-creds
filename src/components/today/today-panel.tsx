"use client";

import * as React from "react";
import Link from "next/link";
import { Brain, CalendarRange, Clock, Play } from "lucide-react";
import { ReviewSession } from "@/components/prep/review-session";
import { ExamRankChip } from "@/components/rewards/exam-rank-badge";
import { QEntry, questionEntries, refKey } from "@/lib/notes/questions";
import { reviewQueue, isRecallDue } from "@/lib/notes/recall";
import { repeatCounts } from "@/lib/notes/repeats";
import { byTime, fmtRange, useFocusDay } from "@/lib/focus/store";
import { examProgress } from "@/lib/rewards/exam-rank";
import { daysLeft, scopedTopics, useExams, useNoteTopics } from "@/lib/notes/study";
import { useVault } from "@/lib/notes/use-vault";
import { VaultNote } from "@/lib/notes/vault-types";
import { cn } from "@/lib/utils";

/** The top of Home: what to do right now. Today's to-dos, today's review, and the next exam at a glance. */
export function TodayPanel() {
  const { notes } = useVault();
  const nt = useNoteTopics();
  const { exams } = useExams();
  const today = useFocusDay();
  const [review, setReview] = React.useState<{ title: string; q: QEntry[] } | null>(null);

  const entries = React.useMemo(() => questionEntries(notes, nt.topics), [notes, nt.topics]);
  const byKey = React.useMemo(() => new Map(entries.map((e) => [e.key, e])), [entries]);
  const repeats = React.useMemo(() => repeatCounts(entries), [entries]);
  const upcoming = exams.filter((e) => e.date && (daysLeft(e.date) ?? -1) >= 0).sort((a, b) => a.date.localeCompare(b.date));
  const next = upcoming[0];
  const examSoon = next ? (daysLeft(next.date) ?? 9) <= 2 : false;

  // today's review: questions of upcoming exams first (or everything if no exam is set)
  const examKeys = new Set(
    upcoming.flatMap((ex) => {
      const ns = ex.noteIds.map((id) => notes.find((n) => n.id === id)).filter(Boolean) as VaultNote[];
      return questionEntries(ns, scopedTopics(ex, nt.topics)).map((e) => e.key);
    })
  );
  const pool = examKeys.size ? entries.filter((e) => examKeys.has(e.key)) : entries;
  const queue = reviewQueue(pool, { examSoon, limit: 30 });
  const due = pool.filter((e) => isRecallDue(e.item)).length;

  const tasks = byTime(today.day.tasks);
  const open = tasks.filter((t) => !t.done);
  const prog = next ? examProgress(next, notes, nt.topics) : { pct: 0, done: 0 };
  const pct = prog.pct;
  const nextLeft = next ? daysLeft(next.date) : null;
  const nextEntries = next ? entries.filter((e) => next.noteIds.includes(e.noteId)) : [];
  const nextOpen = nextEntries.filter((e) => !e.item.done).length;
  const perDay = nextLeft ? Math.ceil(nextOpen / Math.max(1, nextLeft - 1)) : nextOpen;

  return (
    <section className="grid gap-3 lg:grid-cols-[1.4fr_1fr]">
      {/* do this now */}
      <div className="vc-tile flex flex-col p-4">
        <div className="mb-2 flex items-baseline justify-between">
          <h2 className="text-sm font-semibold text-app-ink">Today</h2>
          <Link href="/focus" className="text-xs font-medium text-[var(--color-accent)]">Open Focus →</Link>
        </div>
        {tasks.length === 0 ? (
          <div className="flex flex-1 flex-col items-start justify-center gap-2 py-4 text-sm text-app-ink-muted">
            Nothing planned for today.
            <span className="flex flex-wrap gap-2">
              <Link href="/prep" className="inline-flex items-center gap-1 rounded-full bg-app-accent px-3 py-1.5 text-xs font-semibold text-white"><CalendarRange className="h-3.5 w-3.5" /> Plan my exams</Link>
              <Link href="/focus" className="rounded-full border border-app-border px-3 py-1.5 text-xs font-medium text-app-ink">Plan my day</Link>
            </span>
          </div>
        ) : (
          <ul className="space-y-1">
            {tasks.slice(0, 7).map((t) => {
              const es = (t.refs ?? []).map((r) => byKey.get(refKey(r))).filter(Boolean) as QEntry[];
              return (
                <li key={t.id} className="flex items-center gap-2.5 rounded-control px-1.5 py-1 hover:bg-[var(--ctl-fill)]">
                  <input type="checkbox" checked={t.done} onChange={() => today.updateTask(t.id, { done: !t.done })} className="h-4 w-4 shrink-0 accent-[var(--accent)]" />
                  <span className="min-w-0 flex-1">
                    <span className={cn("block truncate text-sm", t.done ? "text-app-ink-muted line-through" : "text-app-ink")}>{t.title}</span>
                    <span className="block truncate text-[11px] text-app-ink-muted">
                      {t.start ? <><Clock className="mr-0.5 inline h-3 w-3" />{fmtRange(t.start, t.end)} · </> : null}
                      {t.kind === "questions" ? `${es.filter((e) => e.item.done).length}/${es.length} mastered` : t.why ?? "To-do"}
                    </span>
                  </span>
                  {t.kind === "questions" && es.length > 0 && !t.done && (
                    <button onClick={() => setReview({ title: t.title, q: [...es].sort((a, b) => Number(a.item.done) - Number(b.item.done)) })} className="shrink-0 rounded-full bg-app-accent px-2.5 py-0.5 text-[11px] font-semibold text-white">Review</button>
                  )}
                </li>
              );
            })}
            {tasks.length > 7 && <li className="px-1.5 text-[11px] text-app-ink-muted">+{tasks.length - 7} more in Focus · {open.length} left today</li>}
          </ul>
        )}
      </div>

      <div className="grid gap-3">
        {/* review */}
        <div className="vc-tile flex items-center gap-3 p-4">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--accent-soft)]"><Brain className="h-5 w-5 text-[var(--color-accent)]" /></span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-app-ink">{queue.length ? `${queue.length} to review` : "Review is clear"}</p>
            <p className="truncate text-[11px] text-app-ink-muted">{due ? `${due} due again` : "Nothing due again"}{examKeys.size ? " · from your upcoming exams" : ""}</p>
          </div>
          <button disabled={!queue.length} onClick={() => setReview({ title: "Today's review", q: queue })} className="inline-flex shrink-0 items-center gap-1 rounded-full bg-app-accent px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-40"><Play className="h-3.5 w-3.5" /> Start</button>
        </div>
        {/* next exam */}
        {next && (
          <Link href={`/prep/${encodeURIComponent(next.id)}`} className="vc-tile flex items-center gap-3 p-4 hover:border-app-accent">
            <div className="text-center">
              <p className="font-display text-3xl leading-none text-app-ink">{nextLeft === 0 ? "!" : nextLeft}</p>
              <p className="text-[10px] uppercase tracking-wide text-app-ink-muted">{nextLeft === 0 ? "today" : nextLeft === 1 ? "day" : "days"}</p>
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-app-ink">{next.name}</p>
              <p className="truncate text-[11px] text-app-ink-muted">{nextOpen ? `${nextOpen} to learn · ~${perDay}/day for Celestial Challenger` : "All mastered: keep reviewing"}</p>
              {upcoming[1] && <p className="truncate text-[11px] text-app-ink-muted">Then {upcoming[1].name} in {daysLeft(upcoming[1].date)} days</p>}
            </div>
            <ExamRankChip pct={pct} done={prog.done} size={40} showNext={false} />
          </Link>
        )}
      </div>
      {review && <ReviewSession title={review.title} queue={review.q} repeats={repeats} onClose={() => setReview(null)} />}
    </section>
  );
}
