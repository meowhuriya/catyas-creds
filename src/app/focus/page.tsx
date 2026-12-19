"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowDown, ArrowUp, CalendarDays, ChevronDown, Clock, Flame, ListPlus, Loader2, Pencil, Plus, Scale, Sparkles, Timer, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { Bar } from "@/components/notes/exam-panel";
import { Drill } from "@/components/prep/drill";
import { QuestionPicker, PickResult } from "@/components/focus/question-picker";
import { PlansCard, TodayRankCard } from "@/components/focus/rank-card";
import { useAssignments } from "@/lib/assignments/store";
import { TimerCard } from "@/components/focus/timer-card";
import { ReviewSession } from "@/components/prep/review-session";
import { blocksToTasks, fallbackBlocks, planInput, PlanBlock } from "@/lib/focus/plan";
import { aiPost } from "@/lib/ai/client";
import { FocusTask, addDays, byTime, dateKey, dayLoad, fmtRange, fmtTime, makeTask, missedTasks, moveTaskToDay, moveTasks, parseTimedTodo, readSettings, spreadTasks, streak, taskMinutes, updateTaskOn, useFocusDay, useFocusDays, useFocusSettings, goalFor } from "@/lib/focus/store";
import { DayStrip, ExamCoverage, PlanReview, relDay } from "@/components/focus/planner";
import { useFocusTimer } from "@/lib/focus/timer";
import { questionTodos } from "@/lib/focus/question-todos";
import { getSubject } from "@/lib/notes/curriculum";
import { QEntry, questionEntries, refKey } from "@/lib/notes/questions";
import { Exam, daysLeft, scopedTopics, todayKey, useExams, useNoteTopics } from "@/lib/notes/study";
import { useVault } from "@/lib/notes/use-vault";
import { cn } from "@/lib/utils";
import { Sticker } from "@/components/brand/sticker";

export default function FocusPage() {
  const vault = useVault();
  const nt = useNoteTopics();
  const { exams } = useExams();
  const timer = useFocusTimer();
  // The list below shows whichever day you're planning; the timer always works on today.
  const [planDate, setPlanDate] = React.useState(todayKey());
  const isToday = planDate === todayKey();
  React.useEffect(() => {
    try {
      const d = new URLSearchParams(window.location.search).get("day");
      if (d && /^\d{4}-\d{2}-\d{2}$/.test(d)) setPlanDate(d);
    } catch {}
  }, []);
  const realToday = useFocusDay();
  const today = useFocusDay(planDate);
  const days = useFocusDays();
  const listRef = React.useRef<HTMLElement>(null);
  React.useEffect(() => setEditing(null), [planDate]);
  const openDay = (k: string) => {
    setPlanDate(k);
    listRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const [settings] = useFocusSettings();
  const toast = useToast();
  const { assignments } = useAssignments();

  const entries = React.useMemo(() => questionEntries(vault.notes, nt.topics), [vault.notes, nt.topics]);
  const byKey = React.useMemo(() => new Map(entries.map((e) => [e.key, e])), [entries]);
  const entriesOf = React.useCallback((t?: FocusTask) => (t?.refs ?? []).map((r) => byKey.get(refKey(r))).filter(Boolean) as QEntry[], [byKey]);

  const tasks = today.day.tasks;
  const active = realToday.day.tasks.find((t) => t.id === timer.taskId);
  const [picker, setPicker] = React.useState(false);
  const [review, setReview] = React.useState<{ title: string; q: QEntry[] } | null>(null);
  const [drill, setDrill] = React.useState<QEntry[] | null>(null);
  const [newTodo, setNewTodo] = React.useState("");
  const [newStart, setNewStart] = React.useState("");
  const [newEnd, setNewEnd] = React.useState("");
  const [editing, setEditing] = React.useState<{ id: string; title: string; start: string; end: string; day?: string } | null>(null);
  const [nowMin, setNowMin] = React.useState(() => new Date().getHours() * 60 + new Date().getMinutes());
  React.useEffect(() => {
    const t = setInterval(() => setNowMin(new Date().getHours() * 60 + new Date().getMinutes()), 30_000);
    return () => clearInterval(t);
  }, []);
  const mins = (hhmm?: string) => (hhmm ? Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5)) : -1);
  const addTodo = () => {
    const parsed = parseTimedTodo(newTodo);
    if (!parsed.title) return;
    const start = newStart || parsed.start;
    const end = newEnd || parsed.end;
    today.addTask({ title: parsed.title, kind: "custom", start: start || undefined, end: end && start ? end : undefined });
    setNewTodo("");
    setNewStart("");
    setNewEnd("");
  };
  const saveEdit = () => {
    if (!editing) return;
    const title = editing.title.trim();
    if (title) today.updateTask(editing.id, { title, start: editing.start || undefined, end: editing.start && editing.end ? editing.end : undefined });
    if (editing.day && editing.day !== planDate) {
      if (editing.id === timer.taskId) timer.setTask(undefined);
      // let the update land first, then move it
      const id = editing.id;
      const to = editing.day;
      setTimeout(() => moveTaskToDay(id, planDate, to), 0);
      toast.success("Moved", `To ${relDay(to)}.`);
    }
    setEditing(null);
  };
  const [planning, setPlanning] = React.useState(false);
  const [planMsg, setPlanMsg] = React.useState("");

  // A question block is done once every question in it is mastered.
  React.useEffect(() => {
    for (const t of tasks) {
      if (t.kind !== "questions" || t.done) continue;
      const es = entriesOf(t);
      if (es.length && es.every((e) => e.item.done)) today.updateTask(t.id, { done: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tasks, entriesOf]);

  // An assignment to-do ticks itself once the assignment is submitted.
  React.useEffect(() => {
    const sent = new Set(assignments.filter((a) => a.status === "submitted").map((a) => a.id));
    if (!sent.size) return;
    for (const [k, d] of Object.entries(days)) {
      if (k < addDays(todayKey(), -7)) continue;
      for (const t of d.tasks) if (t.assignmentId && !t.done && sent.has(t.assignmentId)) updateTaskOn(k, t.id, { done: true });
    }
  }, [assignments, days]);

  const yesterday = (() => {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return dateKey(d);
  })();
  void yesterday;
  // Unfinished to-dos from the past week (plans included) that aren't already on today's list.
  const missed = missedTasks(days, 7).filter(({ task }) => !realToday.day.tasks.some((x) => x.title === task.title && !x.done));
  const bringMissed = (how: "today" | "spread" | "drop") => {
    if (how === "drop") {
      // Leaves them on their old day (so that day's rank stays honest), just stops asking.
      const ids = [...seenMissed, ...missed.map((m) => m.task.id)].slice(-300);
      try { localStorage.setItem("vc_missed_seen_v1", JSON.stringify(ids)); } catch {}
      setSeenMissed(ids);
      return;
    }
    const moves =
      how === "today"
        ? missed.map(({ task, from }) => ({ id: task.id, from, to: todayKey() }))
        : spreadTasks(missed, days, { first: todayKey(), last: addDays(todayKey(), 6), goalMin: settings.goalMin });
    moveTasks(moves);
    const spread = new Set(moves.map((m) => m.to)).size;
    toast.success(how === "today" ? "Brought to today" : "Spread out", how === "today" ? `${moves.length} to-do${moves.length === 1 ? "" : "s"} added to today.` : `${moves.length} to-do${moves.length === 1 ? "" : "s"} over ${spread} day${spread === 1 ? "" : "s"}, filling each up to your daily goal first.`);
  };
  const [seenMissed, setSeenMissed] = React.useState<string[]>([]);
  React.useEffect(() => {
    try { setSeenMissed(JSON.parse(localStorage.getItem("vc_missed_seen_v1") || "[]")); } catch {}
  }, []);
  const missedShown = missed.filter((m) => !seenMissed.includes(m.task.id));

  // Too much on the day you're looking at? Move the least urgent unstarted to-dos to lighter days.
  const load = dayLoad(today.day);
  const overloaded = planDate >= todayKey() && load > goalFor(today.day, settings.goalMin) * 1.15 && tasks.filter((t) => !t.done).length > 1;
  const balance = () => {
    const movable = tasks
      .filter((t) => !t.done && !t.start && t.minutes === 0 && t.id !== timer.taskId && (!t.planEnd || t.planEnd > planDate))
      // move what can wait the longest: no plan / far plan end first, then the newest
      .sort((a, b) => (b.planEnd ?? "9999").localeCompare(a.planEnd ?? "9999") || b.createdAt.localeCompare(a.createdAt));
    let over = load - goalFor(today.day, settings.goalMin);
    const pick: { task: FocusTask; from: string }[] = [];
    for (const t of movable) {
      if (over <= 0) break;
      pick.push({ task: t, from: planDate });
      over -= taskMinutes(t);
    }
    if (!pick.length) {
      toast.info("Nothing to move", "Everything left has a time slot, is started, or is due today.");
      return;
    }
    const moves = spreadTasks(pick, days, { first: addDays(planDate, 1), last: addDays(planDate, 7), goalMin: settings.goalMin });
    moveTasks(moves);
    toast.success("Balanced", `Moved ${moves.length} to-do${moves.length === 1 ? "" : "s"} to lighter days.`);
  };

  // Questions already planned on any day from today on aren't planned twice.
  const plannedKeys = new Set(
    Object.entries(days)
      .filter(([k]) => k >= todayKey())
      .flatMap(([k, d]) => (k === planDate ? [] : d.tasks))
      .concat(tasks)
      .flatMap((t) => (t.done ? [] : (t.refs ?? []).map(refKey)))
  );

  const planDay = async () => {
    setPlanning(true);
    setPlanMsg("");
    // Only what matters right now: questions of your upcoming exams + unfinished assignments.
    const upcoming = exams.filter((x) => (daysLeft(x.date) ?? 0) >= 0);
    const examKeys = new Set<string>();
    for (const ex of upcoming) {
      const sc = scopedTopics(ex, nt.topics);
      for (const id of ex.noteIds) for (const it of sc[id] ?? []) examKeys.add(`${id}:${it.id}`);
    }
    const onList = new Set(
      Object.entries(days)
        .filter(([k]) => k >= todayKey())
        .flatMap(([k, d]) => d.tasks.filter((t) => t.assignmentId && !t.done && !(k === planDate && t.auto && !t.minutes)).map((t) => t.assignmentId!))
    );
    const pending = assignments
      .filter((a) => a.status !== "submitted" && !onList.has(a.id) && (!a.due || a.due <= addDays(planDate, 14)))
      .sort((a, b) => (a.due || "9999").localeCompare(b.due || "9999"))
      .slice(0, 4);
    const ASG_MIN = 40;
    const budget = Math.max(30, goalFor(today.day, readSettings().goalMin) - (isToday ? today.day.minutes : 0) - pending.length * ASG_MIN);
    const open = entries.filter((e) => examKeys.has(e.key) && !plannedKeys.has(e.key));
    const input = planInput(open, upcoming);
    if (!input.length && !pending.length) {
      setPlanning(false);
      setPlanMsg(
        upcoming.length
          ? "Nothing left to plan: every question of your upcoming exams is mastered or already planned, and no assignments are pending."
          : "No upcoming exams yet. Add one in Exams (with its questions) and I'll plan your days for it."
      );
      return;
    }
    // The AI splits the time when it can; otherwise this device does it (closer exams and weak questions first).
    let blocks: PlanBlock[] = [];
    let message = "";
    let aiNote = "";
    if (input.length) try {
      const r = await aiPost<{ blocks?: PlanBlock[]; message?: string }>("/api/ai/plan", {
        subjects: input,
        budgetMin: budget,
        exams: upcoming.map((x) => ({ name: x.name, daysLeft: daysLeft(x.date) })),
        assignments: pending.map((a) => ({ title: a.title, subject: getSubject(a.subjectId)?.code ?? "", daysLeft: a.due ? daysLeft(a.due) : null })),
      });
      if (r.blocks?.length) {
        blocks = r.blocks;
        message = r.message ?? "";
      }
    } catch (e) {
      aiNote = e instanceof Error ? e.message : "";
    }
    if (input.length && !blocks.length) {
      blocks = fallbackBlocks(input, budget);
      if (aiNote && !/sign in|key is missing|isn't switched on/i.test(aiNote)) message = `Planned on this device (${aiNote})`;
    }
    const fresh = blocksToTasks(blocks, open, plannedKeys);
    const asg = pending.map((a) =>
      makeTask({
        title: `${getSubject(a.subjectId)?.code ?? ""} · ${a.title}`.replace(/^ · /, ""),
        kind: "custom",
        subjectId: a.subjectId,
        assignmentId: a.id,
        auto: true,
        why: !a.due ? "Assignment, no due date" : a.due < planDate ? "Assignment overdue" : a.due === planDate ? "Assignment due today" : `Assignment due ${relDay(a.due)}`,
      })
    );
    today.replaceAuto([...asg, ...fresh]);
    const qCount = fresh.reduce((n, t) => n + (t.refs?.length ?? 0), 0);
    setPlanMsg(
      (message || (fresh.length ? `Planned ${qCount} exam question${qCount === 1 ? "" : "s"} for about ${budget} minutes.` : "No exam questions left to plan.")) +
        (asg.length ? ` Plus ${asg.length} unfinished assignment${asg.length === 1 ? "" : "s"}.` : "")
    );
    setPlanning(false);
  };

  const onPick = (r: PickResult, focusNow: boolean) => {
    // Every picked question becomes its own to-do, titled with the question itself.
    const fresh = questionTodos(r.entries, tasks);
    const ids = fresh.map((t) => today.addTask(t));
    if (focusNow && isToday && ids[0]) timer.setTask(ids[0]);
    if (!fresh.length) toast.info("Already on your list", "Those questions are already today's to-dos.");
    else toast.success(`${fresh.length} question${fresh.length === 1 ? "" : "s"} added`, fresh.length > 1 ? "Each one is its own to-do." : "It's on your list.");
    setPicker(false);
  };
  /** Ticking a one-question to-do also marks that question mastered (and back). */
  const tickTask = (t: FocusTask) => {
    const es = entriesOf(t);
    if (t.kind === "questions" && es.length === 1 && es[0].item.done === t.done) nt.toggle(es[0].noteId, es[0].itemId);
    today.updateTask(t.id, { done: !t.done });
  };

  const focusOn = (t: FocusTask) => {
    timer.setTask(t.id);
    window.scrollTo({ top: 0, behavior: "smooth" });
    if (timer.status === "idle" && timer.phase === "focus") toast.info("Ready", "Press play when you're set.");
  };

  const doneCount = tasks.filter((t) => t.done).length;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex items-center gap-4">
          <Sticker name="teacup" size={58} tilt={-6} className="hidden sm:block" />
          <div>
            <p className="text-[13px] font-medium text-app-ink-muted">{new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}</p>
            <h1 className="font-display text-[34px] font-semibold leading-tight tracking-[-0.025em] text-app-ink">Focus</h1>
          </div>
        </div>
        <HoursStrip todayMin={realToday.day.minutes} goal={goalFor(realToday.day, settings.goalMin)} pomos={realToday.day.pomos} streakDays={streak(days)} />
      </header>

      <ExamRadar exams={exams} entries={entries} todayTasks={realToday.day.tasks} entriesOf={entriesOf} />

      <div className="grid items-start gap-6 lg:grid-cols-[1.1fr_1fr]">
        <div className="lg:sticky lg:top-24">
        <TimerCard
          task={active}
          taskEntries={entriesOf(active)}
          onPickTask={() => setPicker(true)}
          onTest={(es) => setDrill(es)}
          onMarkDone={() => active && realToday.updateTask(active.id, { done: true })}
        />
        </div>

        {/* Today's to-do */}
        <section ref={listRef} className="vc-tile flex scroll-mt-24 flex-col p-5">
          <DayStrip selected={planDate} onSelect={setPlanDate} days={days} exams={exams} />
          <div className="mt-5 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-[17px] font-semibold text-app-ink">{relDay(planDate)}</h2>
              <p className="text-xs text-app-ink-muted">
                {tasks.length ? `${doneCount} of ${tasks.length} done` : planDate < todayKey() ? "Nothing was planned" : "Nothing planned yet"}
                {!isToday && planDate > todayKey() ? " · planning ahead" : ""}
              </p>
            </div>
            {planDate >= todayKey() && (
              <Button size="sm" variant="ghost" onClick={planDay} disabled={planning} title="Fills the day with questions from your upcoming exams and unfinished assignments">
                {planning ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />} {tasks.some((t) => t.auto) ? "Re-plan" : isToday ? "Plan my day" : "Fill this day"}
              </Button>
            )}
          </div>
          {tasks.length > 0 && <Bar pct={tasks.length ? Math.round((doneCount / tasks.length) * 100) : 0} className="mt-3" />}
          {planMsg && <p className="mt-2 text-[12px] text-app-ink-muted">{planMsg}</p>}

          {isToday && missedShown.length > 0 && (
            <div className="mt-3 space-y-2 rounded-control bg-[var(--accent-soft)] px-3 py-2.5 text-xs text-app-ink">
              <p>
                <b>{missedShown.length} to-do{missedShown.length === 1 ? "" : "s"} missed</b> this past week
                {(() => { const n = new Set(missedShown.map((m) => m.task.planName).filter(Boolean)); return n.size ? ` (from ${Array.from(n).slice(0, 2).join(", ")})` : ""; })()}.
              </p>
              <div className="flex flex-wrap gap-2">
                <button onClick={() => bringMissed("spread")} className="rounded-full bg-app-accent px-3 py-1 font-semibold text-white">Spread over this week</button>
                <button onClick={() => bringMissed("today")} className="rounded-full bg-app-surface px-3 py-1 font-semibold text-app-ink">All to today</button>
                <button onClick={() => bringMissed("drop")} className="px-1 text-app-ink-muted hover:text-app-ink">Let them go</button>
              </div>
            </div>
          )}

          {overloaded && (
            <div className="mt-3 flex flex-wrap items-center gap-2 rounded-control bg-amber-500/10 px-3 py-2 text-xs text-amber-900 dark:text-amber-200">
              <Scale className="h-3.5 w-3.5 shrink-0" />
              <span className="flex-1">About {(load / 60).toFixed(1)} h left on this day, your goal is {(goalFor(today.day, settings.goalMin) / 60).toFixed(1)} h. That usually means a lower rank.</span>
              <button onClick={balance} className="rounded-full bg-amber-500 px-3 py-1 font-semibold text-white">Balance</button>
            </div>
          )}

          {(() => {
            const renderRow = (t: FocusTask) => {
              const i = tasks.indexOf(t);
              const es = entriesOf(t);
              const m = es.filter((e) => e.item.done).length;
              const isActive = t.id === timer.taskId;
              const s0 = mins(t.start);
              const e0 = t.end ? mins(t.end) : s0 >= 0 ? s0 + 60 : -1;
              const isNow = isToday && s0 >= 0 && nowMin >= s0 && nowMin < e0 && !t.done;
              const isLate = !t.done && ((isToday && s0 >= 0 && nowMin >= e0) || planDate < todayKey());
              if (editing?.id === t.id)
                return (
                  <li key={t.id} className="space-y-2 rounded-control border border-app-accent bg-app-surface px-3 py-2.5">
                    <input autoFocus value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} onKeyDown={(e) => { if (e.key === "Enter") saveEdit(); if (e.key === "Escape") setEditing(null); }}
                      className="w-full rounded-control border border-app-border bg-app-surface px-2.5 py-1.5 text-sm outline-none focus:border-app-accent" />
                    <div className="flex flex-wrap items-center gap-2 text-xs text-app-ink-muted">
                      <Clock className="h-3.5 w-3.5" />
                      <input type="time" value={editing.start} onChange={(e) => setEditing({ ...editing, start: e.target.value })} aria-label="Start time" className="rounded-control border border-app-border bg-app-surface px-2 py-1 text-xs text-app-ink" />
                      to
                      <input type="time" value={editing.end} onChange={(e) => setEditing({ ...editing, end: e.target.value })} aria-label="End time" className="rounded-control border border-app-border bg-app-surface px-2 py-1 text-xs text-app-ink" />
                      {(editing.start || editing.end) && <button onClick={() => setEditing({ ...editing, start: "", end: "" })} className="hover:text-app-ink">No time</button>}
                      <CalendarDays className="ml-2 h-3.5 w-3.5" />
                      <input type="date" value={editing.day ?? planDate} onChange={(e) => e.target.value && setEditing({ ...editing, day: e.target.value })} aria-label="Day" className="rounded-control border border-app-border bg-app-surface px-2 py-1 text-xs text-app-ink" />
                      <span className="ml-auto flex gap-2">
                        <button onClick={() => setEditing(null)} className="rounded-full px-3 py-1 hover:text-app-ink">Cancel</button>
                        <button onClick={saveEdit} className="rounded-full bg-app-accent px-3 py-1 font-semibold text-white">Save</button>
                      </span>
                    </div>
                  </li>
                );
              return (
                <li key={t.id} className={cn("group/row rounded-xl px-3 py-2.5 transition-colors", isActive ? "bg-[var(--accent-soft)]" : isNow ? "bg-[var(--ctl-fill)]" : "hover:bg-[var(--ctl-fill)]")}>
                  <div className="flex items-start gap-3">
                    {t.start ? (
                      <span className={cn("w-[66px] shrink-0 whitespace-nowrap pt-px text-[12.5px] font-semibold tabular-nums", isNow ? "text-[var(--color-accent)]" : isLate ? "text-amber-600" : "text-app-ink-muted")}>{fmtTime(t.start)}{isNow && <span className="block text-[11px] font-semibold">now</span>}</span>
                    ) : (
                      <span className="w-[66px] shrink-0" />
                    )}
                    <input type="checkbox" checked={t.done} onChange={() => tickTask(t)} title={t.kind === "questions" && es.length === 1 ? "Mark this question mastered" : undefined} className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--accent)]" />
                    <div className="min-w-0 flex-1">
                      {t.assignmentId && <span className="mb-0.5 inline-flex items-center rounded-full bg-sky-500/10 px-2 py-0.5 text-[10px] font-semibold text-sky-700 dark:text-sky-300">Assignment</span>}
                      <p onDoubleClick={() => setEditing({ id: t.id, title: t.title, start: t.start ?? "", end: t.end ?? "", day: planDate })} title="Double-click to edit" className={cn("text-sm leading-snug", t.done ? "text-app-ink-muted line-through" : "text-app-ink")}>{t.title}</p>
                      {t.kind === "questions" && es.length > 1 && <QuestionPeek entries={es} onToggle={(e) => nt.toggle(e.noteId, e.itemId)} />}
                      <p className="mt-0.5 text-[12px] text-app-ink-muted">
                        {t.start ? `${fmtRange(t.start, t.end)} · ` : ""}
                        {t.kind === "questions"
                          ? es.length === 1
                            ? [getSubject(es[0].subjectId)?.code, es[0].chapter, es[0].item.marks ? `${es[0].item.marks}M` : "", es[0].item.done ? "mastered ✓" : "question"].filter(Boolean).join(" · ")
                            : `${m}/${es.length} mastered`
                          : t.title.startsWith("Quiz:") ? "Quiz" : t.title.startsWith("PYQ:") ? "Past paper" : t.title.startsWith("Lesson:") ? "Lesson" : t.title.startsWith("Revision:") ? "Revision" : "To-do"}
                        {t.minutes ? ` · ${t.minutes} min` : ""}
                        {t.pomos ? ` · ${t.pomos} 🍅` : ""}
                        {t.why ? ` · ${t.why}` : ""}
                      </p>
                    </div>
                    {!t.done && !isActive && isToday && (
                      <button onClick={() => focusOn(t)} className="shrink-0 rounded-full px-2.5 py-1 text-[12px] font-medium text-app-ink-muted opacity-70 hover:bg-app-surface hover:text-app-ink group-hover/row:opacity-100">
                        <Timer className="mr-1 inline h-3 w-3" />Focus
                      </button>
                    )}
                    {t.href && !t.done && (
                      <Link href={t.href} className="shrink-0 rounded-full border border-app-border px-2.5 py-1 text-[12px] font-medium text-app-ink hover:bg-app-surface">
                        {t.title.startsWith("Quiz:") ? "Start quiz" : "Open"}
                      </Link>
                    )}
                    {isActive && <span className="shrink-0 text-[11px] font-semibold text-[var(--color-accent)]">Now</span>}
                    {t.kind === "questions" && es.length > 0 && !t.done && (
                      <button onClick={() => setReview({ title: t.title, q: [...es].sort((a, b) => Number(a.item.done) - Number(b.item.done)) })} className="shrink-0 rounded-full border border-app-border px-2.5 py-1 text-[12px] font-medium text-app-ink hover:bg-app-surface">
                        Review
                      </button>
                    )}
                  </div>
                  <div className="mt-1 hidden justify-end gap-2 group-hover/row:flex focus-within:flex">
                    <button onClick={() => setEditing({ id: t.id, title: t.title, start: t.start ?? "", end: t.end ?? "", day: planDate })} aria-label="Edit" className="text-app-ink-muted hover:text-app-ink"><Pencil className="h-3.5 w-3.5" /></button>
                    {!t.start && (
                      <>
                        <button onClick={() => today.moveTask(t.id, -1)} disabled={i === 0} aria-label="Move up" className="text-app-ink-muted disabled:opacity-30"><ArrowUp className="h-3.5 w-3.5" /></button>
                        <button onClick={() => today.moveTask(t.id, 1)} disabled={i === tasks.length - 1} aria-label="Move down" className="text-app-ink-muted disabled:opacity-30"><ArrowDown className="h-3.5 w-3.5" /></button>
                      </>
                    )}
                    {!t.done && (
                      <button onClick={() => { if (isActive) timer.setTask(undefined); const next = dateKey(new Date(new Date(planDate + "T00:00:00").getTime() + 86_400_000)); moveTaskToDay(t.id, planDate, next); toast.success("Moved", `To ${relDay(next)}.`); }} title="Move to the next day" className="text-[11px] font-medium text-app-ink-muted hover:text-app-ink">→ Next day</button>
                    )}
                    <button onClick={() => { if (isActive) timer.setTask(undefined); today.removeTask(t.id); }} aria-label="Remove" className="text-app-ink-muted"><Trash2 className="h-3.5 w-3.5" /></button>
                  </div>
                </li>
              );
            };
            return <TaskGroups tasks={byTime(tasks)} renderRow={renderRow} activeId={timer.taskId} />;
          })()}

          <form onSubmit={(e) => { e.preventDefault(); addTodo(); }} className="mt-3 space-y-1.5">
            <div className="flex gap-1.5">
              <input value={newTodo} onChange={(e) => setNewTodo(e.target.value)} placeholder="Add a to-do, e.g. 9:00 am - 10:00 am Revise unit 2"
                className="min-w-0 flex-1 rounded-control border border-app-border bg-app-surface px-3 py-2 text-sm outline-none focus:border-app-accent" />
              <button type="submit" disabled={!newTodo.trim()} aria-label="Add to-do" className="rounded-control border border-app-border px-2.5 text-app-ink disabled:opacity-40"><Plus className="h-4 w-4" /></button>
              <button type="button" onClick={() => setPicker(true)} className="inline-flex items-center gap-1 rounded-control border border-app-border px-3 text-xs font-medium text-app-ink hover:border-app-accent">
                <ListPlus className="h-4 w-4" /> Questions
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-app-ink-muted">
              <Clock className="h-3.5 w-3.5" /> Time (optional)
              <input type="time" value={newStart} onChange={(e) => setNewStart(e.target.value)} aria-label="Start time" className="rounded-control border border-app-border bg-app-surface px-2 py-1 text-xs text-app-ink" />
              to
              <input type="time" value={newEnd} onChange={(e) => setNewEnd(e.target.value)} aria-label="End time" className="rounded-control border border-app-border bg-app-surface px-2 py-1 text-xs text-app-ink" />
              {newTodo && !newStart && parseTimedTodo(newTodo).start && (
                <span className="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 font-semibold text-[var(--color-accent)]">{fmtRange(parseTimedTodo(newTodo).start, parseTimedTodo(newTodo).end)}</span>
              )}
            </div>
          </form>
        </section>
      </div>

      <SectionTabs
        tabs={[
          { id: "exams", label: "Exam readiness", node: (
            <div className="grid gap-6 lg:grid-cols-2">
              <ExamCoverage exams={exams} notes={vault.notes} topics={nt.topics} days={days} />
              <PlanReview days={days} onOpenDay={openDay} />
            </div>
          ) },
          { id: "ranks", label: "Ranks & plans", node: (
            <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
              <TodayRankCard days={days} goalMin={settings.goalMin} onFocus={(t) => { setPlanDate(todayKey()); focusOn(t); }} onOpenDay={openDay} />
              <PlansCard days={days} goalMin={settings.goalMin} onOpenDay={openDay} onToast={(a, b) => toast.success(a, b)} />
            </div>
          ) },
          { id: "hours", label: "Study hours", node: <HoursChart days={days} goal={settings.goalMin} /> },
        ]}
      />

      {review && <ReviewSession title={review.title} queue={review.q} onClose={() => setReview(null)} />}
      {picker && <QuestionPicker entries={entries} initialSubject={active?.subjectId} onClose={() => setPicker(false)} onPick={onPick} />}
      {drill && (
        <Drill
          subjectTitle={getSubject(drill[0]?.subjectId ?? "")?.title ?? "Questions"}
          notes={vault.notes.filter((n) => drill.some((e) => e.noteId === n.id))}
          only={drill.map((e) => ({ noteId: e.noteId, itemId: e.itemId }))}
          onClose={() => setDrill(null)}
        />
      )}
    </div>
  );
}

function HoursStrip({ todayMin, goal, pomos, streakDays }: { todayMin: number; goal: number; pomos: number; streakDays: number }) {
  const pct = Math.min(100, Math.round((todayMin / goal) * 100));
  return (
    <div className="flex items-center gap-5 rounded-2xl border border-app-border bg-app-surface px-4 py-2.5">
      <div className="min-w-[140px]">
        <div className="flex items-baseline justify-between text-xs text-app-ink-muted">
          <span><b className="font-display text-lg text-app-ink">{(todayMin / 60).toFixed(1)}</b> / {(goal / 60).toFixed(goal % 60 ? 1 : 0)} h today</span>
        </div>
        <Bar pct={pct} className="mt-1 h-1.5" />
      </div>
      <div className="text-center">
        <p className="font-display text-lg leading-none text-app-ink">{pomos}</p>
        <p className="text-[11px] text-app-ink-muted">sessions</p>
      </div>
      <div className="text-center">
        <p className="flex items-center gap-1 font-display text-lg leading-none text-app-ink"><Flame className="h-4 w-4 text-amber-500" />{streakDays}</p>
        <p className="text-[11px] text-app-ink-muted">day streak</p>
      </div>
    </div>
  );
}

function HoursChart({ days, goal }: { days: Record<string, { minutes: number; bySubject?: Record<string, number> }>; goal: number }) {
  const list = Array.from({ length: 14 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (13 - i));
    const k = dateKey(d);
    return { k, d, min: days[k]?.minutes ?? 0 };
  });
  const max = Math.max(goal, ...list.map((x) => x.min), 60);
  const week = list.slice(-7).reduce((a, x) => a + x.min, 0);
  const todaySubjects = Object.entries(days[todayKey()]?.bySubject ?? {}).sort((a, b) => b[1] - a[1]);
  return (
    <section className="vc-tile grid gap-6 p-5 md:grid-cols-[1fr_240px]">
      <div>
        <div className="flex items-baseline justify-between">
          <h2 className="text-sm font-semibold text-app-ink">Study hours</h2>
          <span className="text-xs text-app-ink-muted">{(week / 60).toFixed(1)} h this week</span>
        </div>
        <div className="relative mt-4 flex h-40 items-end gap-1.5">
          <div className="pointer-events-none absolute inset-x-0 border-t border-dashed border-app-border" style={{ bottom: `${(goal / max) * 100}%` }}>
            <span className="absolute -top-4 right-0 text-[10px] text-app-ink-muted">goal</span>
          </div>
          {list.map((x, i) => (
            <div key={x.k} className="group/bar flex h-full flex-1 flex-col justify-end">
              <div
                title={`${x.d.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })}: ${(x.min / 60).toFixed(1)} h`}
                className={cn("w-full rounded-t-md transition-colors", i === 13 ? "bg-app-accent" : x.min >= goal ? "bg-[rgb(var(--accent-rgb)/0.55)]" : "bg-[rgb(var(--accent-rgb)/0.25)]")}
                style={{ height: `${Math.max(2, (x.min / max) * 100)}%` }}
              />
            </div>
          ))}
        </div>
        <div className="mt-1.5 flex gap-1.5">
          {list.map((x, i) => (
            <span key={x.k} className={cn("flex-1 text-center text-[10px]", i === 13 ? "font-semibold text-app-ink" : "text-app-ink-muted")}>
              {x.d.toLocaleDateString(undefined, { weekday: "narrow" })}
            </span>
          ))}
        </div>
      </div>
      <div className="space-y-2">
        <p className="text-sm font-semibold text-app-ink">Today by subject</p>
        {todaySubjects.length === 0 ? (
          <p className="text-xs text-app-ink-muted">Pick a question block or subject before you start the timer and your time is counted here.</p>
        ) : (
          todaySubjects.map(([id, min]) => (
            <div key={id} className="flex justify-between text-xs">
              <span className="truncate text-app-ink">{getSubject(id)?.title ?? id}</span>
              <span className="shrink-0 text-app-ink-muted">{min} min</span>
            </div>
          ))
        )}
      </div>
    </section>
  );
}


/** The questions inside a multi-question to-do, right in the list: tick them off without opening anything. */
function QuestionPeek({ entries, onToggle }: { entries: QEntry[]; onToggle: (e: QEntry) => void }) {
  const [open, setOpen] = React.useState(false);
  const sorted = [...entries].sort((a, b) => Number(a.item.done) - Number(b.item.done));
  const shown = open ? sorted : sorted.slice(0, 3);
  return (
    <ul className="mt-1 space-y-0.5 border-l-2 border-app-border pl-2">
      {shown.map((e) => (
        <li key={e.key} className="flex items-start gap-1.5">
          <input type="checkbox" checked={e.item.done} onChange={() => onToggle(e)} title="Mastered" className="mt-[3px] h-3 w-3 shrink-0 accent-[var(--accent)]" />
          <span className={cn("line-clamp-2 text-xs leading-snug", e.item.done ? "text-app-ink-muted line-through" : "text-app-ink")}>{e.item.text}</span>
        </li>
      ))}
      {sorted.length > 3 && (
        <li>
          <button onClick={() => setOpen((v) => !v)} className="text-[11px] font-medium text-[var(--color-accent)]">{open ? "Show less" : `+${sorted.length - 3} more`}</button>
        </li>
      )}
    </ul>
  );
}


/* ---------------- Exam radar: what each upcoming exam needs today ---------------- */
function ExamRadar({ exams, entries, todayTasks, entriesOf }: { exams: Exam[]; entries: QEntry[]; todayTasks: FocusTask[]; entriesOf: (t?: FocusTask) => QEntry[] }) {
  const upcoming = exams
    .filter((x) => (daysLeft(x.date) ?? -1) >= 0)
    .sort((a, b) => (a.date || "9").localeCompare(b.date || "9"))
    .slice(0, 4);
  if (!upcoming.length) return null;
  return (
    <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {upcoming.map((x) => {
        const subs = x.subjectIds ?? [x.subjectId];
        const mine = entries.filter((e) => x.noteIds.includes(e.noteId));
        const total = mine.length;
        const done = mine.filter((e) => e.item.done).length;
        const pct = total ? Math.round((done / total) * 100) : 0;
        const left = daysLeft(x.date) ?? 0;
        const perDay = left > 1 ? Math.ceil((total - done) / (left - 1)) : total - done;
        const todays = todayTasks.filter((t) => t.subjectId && subs.includes(t.subjectId));
        const qToday = todays.reduce((n, t) => n + Math.max(1, entriesOf(t).length), 0);
        const qDone = todays.filter((t) => t.done).reduce((n, t) => n + Math.max(1, entriesOf(t).length), 0);
        const urgent = left <= 3;
        return (
          <div key={x.id} className="vc-tile relative overflow-hidden p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="line-clamp-2 text-[15px] font-semibold leading-snug text-app-ink" title={x.name}>{subs.map((id) => getSubject(id)?.title ?? id).join(" · ")}</p>
                <p className="mt-0.5 text-[12px] text-app-ink-muted">{new Date((x.date || "") + "T00:00:00").toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })}</p>
              </div>
              <span className={cn("shrink-0 rounded-full px-2.5 py-1 text-[12px] font-semibold tabular-nums", urgent ? "bg-red-500/10 text-red-600 dark:text-red-400" : "bg-[var(--ctl-fill)] text-app-ink")}>
                {left === 0 ? "Today" : left === 1 ? "Tomorrow" : `${left} days`}
              </span>
            </div>
            <div className="mt-4 flex items-end justify-between gap-2">
              <p className="font-display text-[28px] font-semibold leading-none tabular-nums text-app-ink">{pct}%<span className="ml-1.5 text-[12px] font-medium text-app-ink-muted">ready</span></p>
              <p className="text-right text-[12px] text-app-ink-muted">
                {qToday ? <>today <b className="text-app-ink">{qDone}/{qToday}</b></> : total - done > 0 ? <>~{perDay} a day</> : "All mastered"}
              </p>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--wash)]">
              <div className="h-full rounded-full bg-app-accent transition-[width] duration-700 ease-out" style={{ width: `${pct}%` }} />
            </div>
          </div>
        );
      })}
    </section>
  );
}

/* ---------------- Today's list, grouped by subject, groups fold smoothly ---------------- */
function TaskGroups({ tasks, renderRow, activeId }: { tasks: FocusTask[]; renderRow: (t: FocusTask) => React.ReactNode; activeId?: string }) {
  const groups = React.useMemo(() => {
    const map = new Map<string, { key: string; label: string; sub: string; tasks: FocusTask[] }>();
    for (const t of tasks) {
      const key = t.start ? "~time" : t.subjectId ?? "~other";
      if (!map.has(key)) {
        const s = t.subjectId ? getSubject(t.subjectId) : undefined;
        map.set(key, { key, label: key === "~time" ? "Scheduled" : s ? s.code : "Other to-dos", sub: key === "~time" ? "" : s?.title ?? "", tasks: [] });
      }
      map.get(key)!.tasks.push(t);
    }
    const list = Array.from(map.values());
    for (const g of list) g.tasks.sort((a, b) => Number(a.done) - Number(b.done));
    // unfinished groups first, scheduled on top
    return list.sort((a, b) => (a.key === "~time" ? -1 : b.key === "~time" ? 1 : 0) || Number(a.tasks.every((t) => t.done)) - Number(b.tasks.every((t) => t.done)));
  }, [tasks]);
  const [open, setOpen] = React.useState<Record<string, boolean>>({});
  if (!tasks.length) return <div className="mt-3 flex-1" />;
  const single = groups.length === 1;
  return (
    <div className="mt-3 flex-1 space-y-2">
      {groups.map((g, gi) => {
        const done = g.tasks.filter((t) => t.done).length;
        const hasActive = g.tasks.some((t) => t.id === activeId);
        const isOpen = open[g.key] ?? (single || hasActive || gi === 0);
        return (
          <div key={g.key} className={cn(!single && "rounded-xl border border-app-border transition-colors hover:border-[var(--hair-strong)]")}>
            {!single && (
              <button onClick={() => setOpen((o) => ({ ...o, [g.key]: !isOpen }))} className="flex w-full items-center gap-3 px-3 py-2.5 text-left">
                <span className="min-w-0 flex-1">
                  <span className="text-sm font-semibold text-app-ink">{g.label}</span>
                  {g.sub && <span className="ml-2 text-xs text-app-ink-muted">{g.sub}</span>}
                </span>
                <span className="text-xs tabular-nums text-app-ink-muted">{done}/{g.tasks.length}</span>
                <span className="h-1 w-14 overflow-hidden rounded-full bg-[var(--wash)]"><span className="block h-full rounded-full bg-app-accent transition-[width] duration-500" style={{ width: `${(done / g.tasks.length) * 100}%` }} /></span>
                <ChevronDown className={cn("h-4 w-4 text-app-ink-muted transition-transform duration-300", isOpen && "rotate-180")} />
              </button>
            )}
            <div className="grid transition-[grid-template-rows] duration-300 ease-out" style={{ gridTemplateRows: isOpen ? "1fr" : "0fr" }}>
              <ul className={cn("min-h-0 space-y-0.5 overflow-hidden", !single && "px-1", isOpen && !single && "pb-2")}>{g.tasks.map((t) => <React.Fragment key={t.id}>{renderRow(t)}</React.Fragment>)}</ul>
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* ---------------- Tabs with a sliding underline (remembers your tab) ---------------- */
function SectionTabs({ tabs }: { tabs: { id: string; label: string; node: React.ReactNode }[] }) {
  const [tab, setTab] = React.useState(tabs[0].id);
  React.useEffect(() => {
    try {
      const v = localStorage.getItem("vc_focus_tab");
      if (v && tabs.some((t) => t.id === v)) setTab(v);
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const pick = (id: string) => {
    setTab(id);
    try {
      localStorage.setItem("vc_focus_tab", id);
    } catch {}
  };
  const idx = Math.max(0, tabs.findIndex((t) => t.id === tab));
  return (
    <section className="space-y-4">
      <div role="tablist" className="relative grid rounded-full border border-app-border bg-app-surface p-1" style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}>
        <span aria-hidden className="absolute bottom-1 top-1 rounded-full bg-app-accent transition-transform duration-[420ms] ease-[cubic-bezier(.22,1,.36,1)]" style={{ left: 4, width: `calc((100% - 8px) / ${tabs.length})`, transform: `translateX(${idx * 100}%)` }} />
        {tabs.map((t) => (
          <button key={t.id} role="tab" aria-selected={t.id === tab} onClick={() => pick(t.id)} className={cn("relative z-10 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors duration-300 sm:text-sm", t.id === tab ? "text-white" : "text-app-ink-muted hover:text-app-ink")}>
            {t.label}
          </button>
        ))}
      </div>
      <div key={tab} className="vc-tab-in">{tabs[idx].node}</div>
    </section>
  );
}
