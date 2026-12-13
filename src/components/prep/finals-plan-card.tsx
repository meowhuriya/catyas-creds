"use client";

import * as React from "react";
import Link from "next/link";
import { CalendarHeart, Check, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { FINALS, FinalsImportResult, clearFinalsTodos, finalsCounts, finalsDay, finalsLoaded, finalsOutdated, importFinalsPlan } from "@/lib/focus/finals-plan";
import { daysLeft, todayKey, useExams } from "@/lib/notes/study";
import { useVault } from "@/lib/notes/use-vault";

const SHORT: Record<string, string> = { MA101BS: "M&C", CH102BS: "Chemistry", CS105ES: "PPS", EN103HS: "English", EC104ES: "EDC" };
const nice = (k: string) => new Date(k + "T00:00:00").toLocaleDateString(undefined, { day: "numeric", month: "short", weekday: "short" });

/** One-press loader for the Finals Plan 2026–27: exams, Q-banks and every day's to-dos. */
export function FinalsPlanCard() {
  const { notes, ready, saveNote, removeNote } = useVault();
  const { exams } = useExams();
  const toast = useToast();
  const [busy, setBusy] = React.useState(false);
  const [last, setLast] = React.useState<FinalsImportResult | null>(null);
  const loaded = finalsLoaded(exams);
  const outdated = finalsOutdated(exams);
  const counts = React.useMemo(() => finalsCounts(), []);
  const lastExam = FINALS.subjects.map((s) => s.exam).sort().at(-1)!;
  const today = finalsDay(todayKey());

  if ((daysLeft(lastExam) ?? 0) < 0) return null;

  const load = async () => {
    setBusy(true);
    try {
      const r = await importFinalsPlan(saveNote, notes);
      for (const id of r.emptyNotes) await removeNote(id);
      setLast(r);
      toast.success(outdated ? "Plan updated to the timed version" : "Finals plan loaded", `${r.todos} timed to-dos across ${r.days} days${r.othersRemoved ? `, ${r.othersRemoved} other to-dos cleared` : ""}${r.doublesMerged + r.todosRemoved + r.examsMerged ? `; cleaned ${r.doublesMerged + r.todosRemoved + r.examsMerged} doubles` : ""}. Open Focus to start today's list.`);
    } catch (e) {
      toast.error("Couldn't load the plan", e instanceof Error ? e.message : "Try again");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="vc-tile space-y-4 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 flex h-9 w-9 items-center justify-center rounded-full bg-[var(--accent-soft)] text-[var(--color-accent)]">
            <CalendarHeart className="h-5 w-5" />
          </span>
          <div>
            <h2 className="font-display text-lg font-semibold text-app-ink">{FINALS.name}</h2>
            <p className="text-sm text-app-ink-muted">
              {FINALS.questions.length} questions, each with its own day and time slot, plus lab prep and revision blocks, from {nice(FINALS.days[0].date)} to {nice(lastExam)}.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {loaded && (
            <Button variant="ghost" size="sm" disabled={busy} onClick={() => toast.info("Plan to-dos cleared", `${clearFinalsTodos()} unticked to-dos removed. Questions and exams stay.`)}>
              Clear to-dos
            </Button>
          )}
          <Button size="sm" onClick={load} disabled={!ready || busy}>
            {loaded ? <RefreshCw className="h-4 w-4" /> : <Check className="h-4 w-4" />}
            {busy ? "Loading…" : outdated ? "Update to timed plan" : loaded ? "Reload plan" : "Load into Valeria"}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {[...FINALS.subjects]
          .sort((a, b) => a.exam.localeCompare(b.exam))
          .map((s) => {
            const c = counts.get(s.code);
            const left = daysLeft(s.exam);
            return (
              <div key={s.code} className="rounded-2xl bg-[var(--ctl-fill)] px-3 py-2.5">
                <p className="text-sm font-semibold text-app-ink">{SHORT[s.code] ?? s.name}</p>
                <p className="text-xs text-app-ink-muted">{nice(s.exam)}{left !== null && left >= 0 ? ` · ${left === 0 ? "today" : `${left}d`}` : ""}</p>
                <p className="mt-1 text-xs text-app-ink-muted">{s.planned ? `${c?.short ?? 0} short · ${c?.long ?? 0} long` : "You plan this one"}</p>
              </div>
            );
          })}
      </div>

      {today && (
        <div className="rounded-2xl border border-[var(--accent-soft)] px-4 py-3 text-sm">
          <p className="font-semibold text-app-ink">Today: {today.title}</p>
          {today.tip && <p className="mt-0.5 text-app-ink-muted">{today.tip}</p>}
          {loaded && (
            <Link href="/focus" className="mt-1 inline-block font-semibold text-[var(--color-accent)]">
              Open today&apos;s list in Focus →
            </Link>
          )}
        </div>
      )}

      {last && (
        <p className="text-xs text-app-ink-muted">
          {last.questionsAdded} questions added{last.questionsKept ? `, ${last.questionsKept} kept with your progress` : ""} · {last.examsCreated} exams made
          {last.examsLinked ? `, ${last.examsLinked} linked to exams you already had` : ""} · {last.todos} to-dos on {last.days} days.
          {last.doublesMerged || last.todosRemoved || last.examsMerged ? ` Cleaned up: ${last.doublesMerged} doubled questions merged (ticks kept), ${last.todosRemoved} repeated to-dos removed, ${last.examsMerged} extra exams merged.` : " No doubles found."}
          {last.othersRemoved ? ` From today on, only the plan is on your days (${last.othersRemoved} other to-dos removed). Each day's goal is set to that day's planned hours.` : ""}
        </p>
      )}
      {outdated && !last && (
        <p className="rounded-xl bg-[var(--accent-soft)] px-3 py-2 text-xs text-app-ink">
          New version: restarted 13 Dec at 11 am with yesterday's Q6 onwards moved in. Press <b>Update to timed plan</b>: from today on, your days will hold only the finals plan (your other unticked to-dos are cleared), and each day's goal becomes exactly the hours planned that day. Ticked questions keep their progress; M&C Q1–Q5 are marked done.
        </p>
      )}
      {!loaded && (
        <p className="text-xs text-app-ink-muted">
          Adds a Finals Q-bank to each subject (questions sorted into Units 1–5, so they show up under each unit), the 5 exams, and every question at its planned time in Focus and the Planner. Safe to press again: ticked questions keep their progress.
        </p>
      )}
    </section>
  );
}
