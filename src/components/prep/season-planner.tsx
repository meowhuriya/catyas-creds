"use client";

import * as React from "react";
import Link from "next/link";
import { CalendarRange, Check, ChevronDown, Layers, Repeat, Target, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SEASON_PREFIX, SeasonExam, planSeason, seasonTasks } from "@/lib/focus/season";
import { addDays, applySeason, removeTasksById, useFocusDays, useFocusSettings } from "@/lib/focus/store";
import { estMinutes, questionEntries } from "@/lib/notes/questions";
import { repeatCounts } from "@/lib/notes/repeats";
import { getSubject } from "@/lib/notes/curriculum";
import { Exam, daysLeft, examSubjects, scopedTopics, todayKey, useExams, useNoteTopics } from "@/lib/notes/study";
import { useVault } from "@/lib/notes/use-vault";
import { VaultNote } from "@/lib/notes/vault-types";
import { cn } from "@/lib/utils";

const COLORS = ["#C93A55", "#3B82F6", "#10B981", "#F59E0B", "#8B5CF6", "#EC4899"];
const short = (k: string) => new Date(k + "T00:00:00").toLocaleDateString(undefined, { weekday: "short", day: "numeric" });

export function seasonExams(exams: Exam[], notes: VaultNote[], topics: Record<string, import("@/lib/notes/study").StudyItem[]>): SeasonExam[] {
  return exams
    .filter((e) => e.date && (daysLeft(e.date) ?? -1) >= 0)
    .map((e) => {
      const ns = e.noteIds.map((id) => notes.find((n) => n.id === id)).filter(Boolean) as VaultNote[];
      const subj = getSubject(examSubjects(e)[0]);
      return { id: e.id, name: e.name, date: e.date, subjectId: e.subjectId, code: subj?.code, entries: questionEntries(ns, scopedTopics(e, topics)) };
    })
    .filter((e) => e.entries.length > 0);
}

/** Plans every upcoming exam together and puts the plan in your daily to-dos. */
export function SeasonPlanner() {
  const { notes, ready } = useVault();
  const { topics } = useNoteTopics();
  const { exams } = useExams();
  const days = useFocusDays();
  const [settings] = useFocusSettings();
  const [perDay, setPerDay] = React.useState<number | null>(null);
  const minutes = perDay ?? settings.goalMin;
  const [skip, setSkip] = React.useState<string[]>([]);
  const [added, setAdded] = React.useState<string[] | null>(null);
  const [openDay, setOpenDay] = React.useState<string | null>(null);
  const [showDropped, setShowDropped] = React.useState(false);
  const today = todayKey();

  const all = React.useMemo(() => seasonExams(exams, notes, topics), [exams, notes, topics]);
  const repeats = React.useMemo(() => repeatCounts(questionEntries(notes, topics)), [notes, topics]);
  const chosen = all.filter((e) => !skip.includes(e.id));
  const plan = React.useMemo(() => planSeason(chosen, days, { today, minutesPerDay: minutes, repeats }), [chosen, days, today, minutes, repeats]);
  const color = (id: string) => COLORS[Math.max(0, all.findIndex((e) => e.id === id)) % COLORS.length];
  const hasSeason = Object.entries(days).some(([k, d]) => k >= today && d.tasks.some((t) => (t.planId ?? "").startsWith(SEASON_PREFIX) && !t.done));
  const repeated = new Set(chosen.flatMap((e) => e.entries.filter((x) => (repeats.get(x.key) ?? 1) > 1).map((x) => x.key))).size;

  if (!ready) return null;
  if (!all.length)
    return (
      <section className="vc-tile space-y-1 p-5">
        <h2 className="flex items-center gap-2 font-display text-lg text-app-ink"><CalendarRange className="h-4 w-4" /> Exam season plan</h2>
        <p className="text-sm text-app-ink-muted">Add your exams with their dates and Q-banks, and this plans all of them together: learning spread over the days left, spaced recall, and a revision day before each exam.</p>
      </section>
    );

  const max = Math.max(minutes, ...plan.days.map((d) => d.used), 30);
  const dropped = plan.exams.reduce((a, e) => a + e.dropped.length, 0);
  const extraPerDay = (() => {
    if (!dropped) return 0;
    const mins = plan.exams.reduce((a, e) => a + e.dropped.reduce((x, q) => x + estMinutes(q.item), 0), 0);
    const studyDays = Math.max(1, plan.days.filter((d) => !d.examToday).length);
    return Math.ceil(mins / studyDays / 5) * 5;
  })();

  const apply = () => {
    const ids = applySeason(seasonTasks(plan, chosen), SEASON_PREFIX, today);
    setAdded(ids);
  };

  return (
    <section className="vc-tile space-y-4 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 font-display text-xl text-app-ink"><CalendarRange className="h-5 w-5 text-[var(--color-accent)]" /> Exam season plan</h2>
          <p className="max-w-2xl text-xs text-app-ink-muted">
            All your exams in one plan. Each question is learnt once (for the first exam that has it), the most repeated and weakest first, with spaced recall and a revision day before every exam. Runs on your device, no AI.
          </p>
        </div>
        <label className="flex shrink-0 items-center gap-2 text-xs text-app-ink-muted">
          Minutes a day
          <input inputMode="numeric" value={minutes} onChange={(e) => setPerDay(Math.max(15, Math.min(720, Number(e.target.value.replace(/\D/g, "")) || 0)))} className="w-16 rounded-control border border-app-border bg-app-surface px-2 py-1 text-xs text-app-ink" />
        </label>
      </div>

      {/* exams in this plan */}
      <div className="grid gap-2 sm:grid-cols-2">
        {all.map((e) => {
          const s = plan.exams.find((x) => x.id === e.id);
          const on = !skip.includes(e.id);
          return (
            <button key={e.id} onClick={() => setSkip((x) => (on ? [...x, e.id] : x.filter((y) => y !== e.id)))} className={cn("flex items-start gap-3 rounded-2xl border p-3 text-left transition-colors", on ? "border-app-border bg-app-surface" : "border-dashed border-app-border opacity-50")}>
              <span className="mt-1 h-3 w-3 shrink-0 rounded-full" style={{ background: color(e.id) }} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-app-ink">{e.name}</span>
                <span className="block text-[11px] text-app-ink-muted">
                  {new Date(e.date + "T00:00:00").toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })} · {daysLeft(e.date) === 0 ? "today" : `${daysLeft(e.date)} day${daysLeft(e.date) === 1 ? "" : "s"} left`}
                </span>
                {on && s && (
                  <span className="mt-1 block text-[11px] text-app-ink">
                    {s.mastered}/{s.total} mastered · <b>{s.toLearn}</b> to learn{s.toLearn ? ` (~${s.perDay}/day)` : ""}
                    {s.sharedWithEarlier ? ` · ${s.sharedWithEarlier} shared with an earlier exam` : ""}
                    {s.dropped.length ? <span className="font-semibold text-amber-700"> · {s.dropped.length} won&apos;t fit</span> : s.toLearn ? <span className="font-semibold text-emerald-700"> · all fit</span> : null}
                  </span>
                )}
                {!on && <span className="block text-[11px] text-app-ink-muted">Left out of the plan. Tap to include.</span>}
              </span>
            </button>
          );
        })}
      </div>

      {repeated > 0 && (
        <p className="flex items-center gap-1.5 text-xs text-app-ink">
          <Repeat className="h-3.5 w-3.5 text-rose-500" /> <b>{repeated}</b> questions appear in more than one Q-bank or paper. They&apos;re planned first.
        </p>
      )}
      {dropped > 0 && (
        <div className="rounded-control bg-amber-500/10 px-3 py-2 text-xs text-amber-900 dark:text-amber-200">
          <p>
            <b>{dropped} question{dropped === 1 ? "" : "s"} won&apos;t fit</b> in {minutes} min a day (the least valuable ones were left out).
            {extraPerDay > 0 && <> About <b>{extraPerDay} more minutes a day</b> fits everything.</>}{" "}
            <button onClick={() => setPerDay(minutes + extraPerDay)} className="font-semibold underline">Use {minutes + extraPerDay} min</button>
            {" · "}
            <button onClick={() => setShowDropped((v) => !v)} className="font-semibold underline">{showDropped ? "Hide" : "See"} them</button>
          </p>
          {showDropped && (
            <ul className="mt-2 max-h-40 list-disc space-y-0.5 overflow-y-auto pl-5">
              {plan.exams.flatMap((e) => e.dropped.map((q) => <li key={e.id + q.key}>{e.name}: {q.item.text}</li>))}
            </ul>
          )}
        </div>
      )}

      {/* the days */}
      <div className="overflow-x-auto pb-1">
        <div className="flex min-w-full gap-1.5">
          {plan.days.map((d) => {
            const byExam = new Map<string, number>();
            d.blocks.forEach((b) => byExam.set(b.examId, (byExam.get(b.examId) ?? 0) + b.minutes));
            const exam = d.examToday?.map((id) => all.find((e) => e.id === id)?.name).join(", ");
            const q = d.blocks.reduce((a, b) => a + b.entries.length, 0);
            return (
              <button key={d.date} onClick={() => setOpenDay(openDay === d.date ? null : d.date)} className={cn("flex min-w-[64px] flex-1 flex-col items-center gap-1 rounded-xl p-1.5 text-center hover:bg-[var(--ctl-fill)]", openDay === d.date && "bg-[var(--ctl-fill)]", d.date === today && "ring-1 ring-app-accent")}>
                <span className="text-[10px] font-semibold uppercase text-app-ink-muted">{d.date === today ? "Today" : short(d.date)}</span>
                <span className="relative flex h-24 w-7 flex-col-reverse overflow-hidden rounded-md bg-[var(--ctl-fill)]">
                  {Array.from(byExam).map(([id, m]) => <span key={id} style={{ height: `${(m / max) * 100}%`, background: color(id) }} />)}
                  <span className="absolute inset-x-0 border-t border-dashed border-app-ink-muted/50" style={{ bottom: `${(minutes / max) * 100}%` }} />
                </span>
                <span className="text-[10px] tabular-nums text-app-ink-muted">{q ? `${q}q · ${Math.round(d.used / 6) / 10}h` : "–"}</span>
                {exam && <span className="flex items-center gap-0.5 text-[10px] font-bold text-red-600"><Target className="h-3 w-3" />Exam</span>}
              </button>
            );
          })}
        </div>
      </div>

      {openDay && (() => {
        const d = plan.days.find((x) => x.date === openDay);
        if (!d) return null;
        return (
          <div className="space-y-1.5 rounded-2xl bg-[var(--ctl-fill)] p-3">
            <p className="text-xs font-semibold text-app-ink">
              {new Date(d.date + "T00:00:00").toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}
              {d.examToday ? ` · ${d.examToday.map((id) => all.find((e) => e.id === id)?.name).join(", ")} today` : ""}
            </p>
            {d.blocks.length === 0 && <p className="text-xs text-app-ink-muted">Nothing planned{d.examToday ? ": exam day." : "."}</p>}
            {d.blocks.map((b, i) => (
              <div key={i} className="flex items-center gap-2 text-xs">
                <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: color(b.examId) }} />
                <span className={cn("rounded-full px-1.5 py-0.5 text-[10px] font-semibold uppercase", b.kind === "learn" ? "bg-app-surface text-app-ink" : b.kind === "recall" ? "bg-violet-500/10 text-violet-700" : "bg-amber-500/15 text-amber-700")}>{b.kind}</span>
                <span className="min-w-0 flex-1 truncate text-app-ink">{b.chapter || "Mixed"}</span>
                <span className="shrink-0 tabular-nums text-app-ink-muted">{b.entries.length}q · {b.minutes}m</span>
              </div>
            ))}
          </div>
        );
      })()}

      <div className="flex flex-wrap items-center gap-2 text-[11px] text-app-ink-muted">
        <span className="inline-flex items-center gap-1"><Layers className="h-3 w-3" /> learn = new questions</span>
        <span>· recall = 2 days later</span>
        <span>· revise = the day before the exam</span>
        <span>· dashed line = your minutes a day</span>
      </div>

      {added ? (
        <div className="flex flex-wrap items-center gap-2 rounded-control bg-emerald-500/10 px-3 py-2 text-sm text-emerald-800 dark:text-emerald-200">
          <Check className="h-4 w-4" />
          <span className="flex-1">Added {added.length} to-dos across your days. Each exam is now a plan in Focus with its own rank.</span>
          <Link href="/focus" className="text-xs font-semibold underline">Open Focus</Link>
          <button onClick={() => { removeTasksById(added); setAdded(null); }} className="inline-flex items-center gap-1 text-xs"><Undo2 className="h-3.5 w-3.5" /> Undo</button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={apply} disabled={!plan.days.some((d) => d.blocks.length)}>
            <Check className="h-4 w-4" /> {hasSeason ? "Re-plan (keeps what you've done)" : "Put it in my to-dos"}
          </Button>
          <span className="text-[11px] text-app-ink-muted">Re-plan any time after a missed day: finished and started to-dos stay, the rest is rebuilt from {short(today)} to {plan.days.length ? short(addDays(plan.days[plan.days.length - 1].date, 0)) : "the last exam"}.</span>
        </div>
      )}
      <details className="text-xs text-app-ink-muted">
        <summary className="flex cursor-pointer list-none items-center gap-1 font-medium text-app-ink">How it decides <ChevronDown className="h-3 w-3" /></summary>
        <p className="mt-1">Value of a question = asked in several Q-banks/papers (biggest), rated Again or weak, rated Hard, 5+ marks, never tried. Learning is spread evenly over the days before each exam, earliest exam first; the later exam fills the time that&apos;s left and the days after. The revision day goes through the whole exam, most valuable first. The plan respects to-dos you already have on each day.</p>
      </details>
    </section>
  );
}
