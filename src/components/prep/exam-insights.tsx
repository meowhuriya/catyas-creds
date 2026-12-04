"use client";

import * as React from "react";
import { Brain, Gauge, NotebookPen, Play, Repeat } from "lucide-react";
import { Button } from "@/components/ui/button";
import { QEntry } from "@/lib/notes/questions";
import { reviewQueue, isRecallDue } from "@/lib/notes/recall";
import { repeatCounts } from "@/lib/notes/repeats";
import { MISS_LABEL, MISS_TIP, MissWhy } from "@/lib/notes/srs";
import { examRank } from "@/lib/rewards/exam-rank";
import { ExamRankBadge } from "@/components/rewards/exam-rank-badge";
import { stepAt } from "@/lib/rewards/exam-rank";
import { cn } from "@/lib/utils";

const DAY = 86_400_000;

/** Mastered per day over the last 7 days. */
export function pacePerDay(entries: QEntry[]): number {
  const since = Date.now() - 7 * DAY;
  const n = entries.filter((e) => e.item.done && e.item.masteredAt && Date.parse(e.item.masteredAt) >= since).length;
  return Math.round((n / 7) * 10) / 10;
}

/**
 * The exam's daily tools: today's review, a forecast of where you'll be on exam day,
 * the mistake notebook, and the questions that repeat across your Q-banks.
 */
export function ExamInsights({ entries, daysLeft, allEntries, onReview }: { entries: QEntry[]; daysLeft: number | null; allEntries: QEntry[]; onReview: (title: string, q: QEntry[]) => void }) {
  const repeats = React.useMemo(() => repeatCounts(allEntries), [allEntries]);
  const examSoon = daysLeft !== null && daysLeft <= 2;
  const queue = reviewQueue(entries, { examSoon, limit: 40 });
  const due = entries.filter((e) => isRecallDue(e.item)).length;
  const total = entries.length;
  const mastered = entries.filter((e) => e.item.done).length;
  const open = total - mastered;
  const pct = total ? Math.round((mastered / total) * 100) : 0;
  const pace = pacePerDay(entries);
  const studyDays = daysLeft === null ? null : Math.max(0, daysLeft - 1); // the day before is revision
  const needPerDay = studyDays ? Math.ceil(open / studyDays) : open;
  const forecastPct = studyDays === null ? null : Math.min(100, Math.round(((mastered + pace * Math.max(0, daysLeft ?? 0)) / Math.max(1, total)) * 100));
  const fr = forecastPct === null ? null : examRank(forecastPct);

  // mistake notebook
  const counts = new Map<MissWhy, number>();
  for (const e of entries) for (const m of e.item.misses ?? []) counts.set(m.why, (counts.get(m.why) ?? 0) + 1);
  const totalMiss = Array.from(counts.values()).reduce((a, b) => a + b, 0);
  const top = Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  const missed = entries.filter((e) => (e.item.misses?.length ?? 0) > 0 || (e.item.srs?.lapses ?? 0) > 0).sort((a, b) => (b.item.misses?.length ?? 0) - (a.item.misses?.length ?? 0));

  // repeated questions
  const rep = entries.filter((e) => (repeats.get(e.key) ?? 1) > 1).sort((a, b) => (repeats.get(b.key) ?? 1) - (repeats.get(a.key) ?? 1));
  const repOpen = rep.filter((e) => !e.item.done);

  if (!total) return null;
  return (
    <section className="grid gap-3 lg:grid-cols-3">
      {/* review */}
      <div className="vc-tile flex flex-col gap-3 p-4">
        <p className="flex items-center gap-1.5 text-xs font-semibold text-app-ink"><Brain className="h-4 w-4 text-[var(--color-accent)]" /> Today&apos;s review</p>
        <p className="font-display text-3xl text-app-ink">{queue.length}<span className="ml-1 text-sm text-app-ink-muted">questions</span></p>
        <p className="text-xs text-app-ink-muted">
          {due ? `${due} due again` : "Nothing due again yet"} · {entries.filter((e) => !e.item.done && e.item.weak).length} weak · new ones after
          {examSoon ? ". Exam is close: Hard ones are included too." : "."}
        </p>
        <Button onClick={() => onReview("Today's review", queue)} disabled={!queue.length} className="mt-auto">
          <Play className="h-4 w-4" /> Review now
        </Button>
      </div>

      {/* forecast */}
      <div className="vc-tile flex flex-col gap-2 p-4">
        <p className="flex items-center gap-1.5 text-xs font-semibold text-app-ink"><Gauge className="h-4 w-4 text-sky-500" /> Exam-day forecast</p>
        {fr && forecastPct !== null ? (
          <div className="flex items-center gap-3">
            <ExamRankBadge step={stepAt(forecastPct)} size={54} />
            <div>
              <p className="text-sm font-semibold text-app-ink">{fr.name} <span className="font-normal text-app-ink-muted">({forecastPct}%)</span></p>
              <p className="text-[11px] text-app-ink-muted">at your pace of {pace} mastered a day</p>
            </div>
          </div>
        ) : (
          <p className="text-sm text-app-ink-muted">Add the exam date to see a forecast.</p>
        )}
        <p className={cn("rounded-control px-2.5 py-1.5 text-xs", open === 0 ? "bg-emerald-500/10 text-emerald-800" : pace >= needPerDay ? "bg-emerald-500/10 text-emerald-800" : "bg-amber-500/10 text-amber-900 dark:text-amber-200")}>
          {open === 0
            ? "Everything mastered. Keep reviewing so it stays."
            : studyDays === 0
              ? `${open} left and the exam is ${daysLeft === 0 ? "today" : "tomorrow"}: review the most repeated and weakest ones.`
              : `${needPerDay} a day reaches Celestial Challenger (${open} left, ${studyDays} study day${studyDays === 1 ? "" : "s"} + revision day).`}
        </p>
        <p className="text-[11px] text-app-ink-muted">Now {pct}% · {mastered}/{total} mastered</p>
      </div>

      {/* mistakes + repeats */}
      <div className="vc-tile flex flex-col gap-2 p-4">
        <p className="flex items-center gap-1.5 text-xs font-semibold text-app-ink"><NotebookPen className="h-4 w-4 text-amber-500" /> Mistake notebook</p>
        {totalMiss ? (
          <>
            <div className="space-y-1">
              {top.slice(0, 3).map(([why, n]) => (
                <div key={why} className="flex items-center gap-2 text-xs">
                  <span className="w-32 shrink-0 truncate text-app-ink">{MISS_LABEL[why]}</span>
                  <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--ctl-fill)]"><span className="block h-full rounded-full bg-amber-500" style={{ width: `${(n / totalMiss) * 100}%` }} /></span>
                  <span className="w-8 shrink-0 text-right tabular-nums text-app-ink-muted">{Math.round((n / totalMiss) * 100)}%</span>
                </div>
              ))}
            </div>
            <p className="text-[11px] text-app-ink">💡 {MISS_TIP[top[0][0]]}</p>
            <Button size="sm" variant="outline" onClick={() => onReview("Questions you got wrong", missed.slice(0, 25))}>Redo the {Math.min(25, missed.length)} I got wrong</Button>
          </>
        ) : (
          <p className="text-xs text-app-ink-muted">When you rate a question Again or Hard, say why. Patterns show up here (e.g. &quot;most marks lost to silly mistakes&quot;) with a fix for each.</p>
        )}
        {rep.length > 0 && (
          <div className="mt-auto border-t border-app-border pt-2">
            <p className="flex items-center gap-1.5 text-xs text-app-ink"><Repeat className="h-3.5 w-3.5 text-rose-500" /> <b>{rep.length}</b> repeat across your Q-banks/papers · {repOpen.length} not mastered</p>
            {repOpen.length > 0 && <button onClick={() => onReview("Repeated questions", repOpen.slice(0, 30))} className="mt-1 text-xs font-semibold text-[var(--color-accent)]">Review repeated ones first →</button>}
          </div>
        )}
      </div>
    </section>
  );
}
