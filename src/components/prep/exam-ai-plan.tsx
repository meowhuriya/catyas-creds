"use client";

import * as React from "react";
import Link from "next/link";
import { CalendarDays, Check, Loader2, RotateCcw, Sparkles, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { aiPost } from "@/lib/ai/client";
import { getSubject } from "@/lib/notes/curriculum";
import { QEntry, estMinutes, refKey, smartOpen } from "@/lib/notes/questions";
import { byRecallDue } from "@/lib/notes/recall";
import { Exam, daysLeft, examSubjects, todayKey } from "@/lib/notes/study";
import { addDays, addTaskToDay, removeTasksById, slotMinutes, useFocusDays, useFocusSettings } from "@/lib/focus/store";
import { cn } from "@/lib/utils";

type Block = { chapter: string; kind: "learn" | "review"; count: number };
type PlanDay = { date: string; blocks: Block[]; note?: string };
type Plan = { days: PlanDay[]; summary: string; warning: string };

const dayLabel = (k: string) => new Date(k + "T00:00:00").toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });

/**
 * "Plan until the exam": the AI spreads this exam's questions over the days left (weak first, spaced recall,
 * last day for revision). You see the plan first; "Add to Focus" puts real questions on each day.
 */
export function ExamAiPlan({ exam, questions }: { exam: Exam; questions: QEntry[] }) {
  const days = useFocusDays();
  const [settings] = useFocusSettings();
  const [perDay, setPerDay] = React.useState<number>(settings.goalMin || 120);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState("");
  const [plan, setPlan] = React.useState<Plan | null>(null);
  const [added, setAdded] = React.useState<{ ids: string[]; days: number; questions: number } | null>(null);

  const left = daysLeft(exam.date);
  const subjectTitle = examSubjects(exam).map((id) => getSubject(id)?.title ?? id).join(", ");
  const chapters = React.useMemo(() => {
    const m = new Map<string, QEntry[]>();
    for (const e of questions) m.set(e.chapter, [...(m.get(e.chapter) ?? []), e]);
    return Array.from(m, ([name, l]) => {
      const open = l.filter((e) => !e.item.done);
      return {
        name,
        open: open.length,
        weak: open.filter((e) => e.item.weak).length,
        untried: open.filter((e) => !e.item.attempts).length,
        known: l.length - open.length,
        avgMin: Math.round(l.reduce((a, e) => a + estMinutes(e.item), 0) / Math.max(1, l.length)),
      };
    });
  }, [questions]);

  /** Study days from today to the day before the exam, with the minutes other plans leave free. */
  const studyDays = () => {
    const out: { date: string; label: string; freeMin: number }[] = [];
    const end = exam.date && left !== null ? Math.min(left, 35) : 14;
    for (let i = 0; i < end; i++) {
      const k = addDays(todayKey(), i);
      const d = days[k];
      const load = (d?.tasks ?? []).filter((t) => !t.done).reduce((a, t) => a + (slotMinutes(t) || (t.refs?.length ?? 0) * 6 || 20), 0);
      const used = i === 0 ? (d?.minutes ?? 0) : 0;
      out.push({ date: k, label: i === 0 ? "today" : dayLabel(k), freeMin: Math.max(0, perDay - load - used) });
    }
    return out;
  };

  const make = async () => {
    setBusy(true);
    setError("");
    setPlan(null);
    setAdded(null);
    try {
      const r = await aiPost<Plan>("/api/ai/exam-plan", { exam: { name: exam.name, subject: subjectTitle }, days: studyDays(), chapters });
      if (!r.days?.length) throw new Error("The AI didn't plan any days. Try again, or raise the minutes per day.");
      setPlan(r);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't make the plan.");
    } finally {
      setBusy(false);
    }
  };

  /** Turns the plan into real to-dos: new questions weakest first; recall uses what was learnt earlier in the plan, then known ones. */
  const apply = () => {
    if (!plan) return;
    const planned = new Set(
      Object.entries(days)
        .filter(([k]) => k >= todayKey())
        .flatMap(([, d]) => d.tasks.filter((t) => !t.done).flatMap((t) => (t.refs ?? []).map(refKey)))
    );
    const learnt = new Map<string, QEntry[]>();
    const ids: string[] = [];
    let count = 0;
    const subjectOf = (es: QEntry[]) => es[0]?.subjectId ?? exam.subjectId;
    const planId = `plan-${Date.now().toString(36)}`;
    const planName = `${exam.name} plan`;
    const planEnd = exam.date ? addDays(exam.date, -1) : plan.days[plan.days.length - 1]?.date;
    for (const day of plan.days) {
      const today = new Set<string>();
      for (const b of day.blocks) {
        const inCh = questions.filter((e) => e.chapter === b.chapter);
        let pick: QEntry[];
        if (b.kind === "learn") {
          pick = smartOpen(inCh.filter((e) => !planned.has(e.key))).slice(0, b.count);
          pick.forEach((e) => planned.add(e.key));
          learnt.set(b.chapter, [...(learnt.get(b.chapter) ?? []), ...pick]);
        } else {
          const earlier = (learnt.get(b.chapter) ?? []).filter((e) => !today.has(e.key));
          const known = byRecallDue(inCh.filter((e) => e.item.done && !today.has(e.key) && !earlier.includes(e)));
          pick = [...earlier, ...known].slice(0, b.count);
        }
        if (!pick.length) continue;
        pick.forEach((e) => today.add(e.key));
        const s = getSubject(subjectOf(pick));
        ids.push(
          addTaskToDay(day.date, {
            title: `${b.kind === "review" ? "Recall · " : ""}${s?.code ?? exam.name} · ${b.chapter || "Mixed questions"}`,
            kind: "questions",
            subjectId: subjectOf(pick),
            chapter: b.chapter || undefined,
            refs: pick.map((e) => ({ noteId: e.noteId, itemId: e.itemId })),
            why: `AI plan · ${exam.name}`,
            planId,
            planName,
            planEnd,
          })
        );
        count += pick.length;
      }
    }
    setAdded({ ids, days: new Set(plan.days.map((d) => d.date)).size, questions: count });
    setPlan(null);
  };

  const totals = plan
    ? plan.days.reduce((a, d) => {
        for (const b of d.blocks) a[b.kind] += b.count;
        return a;
      }, { learn: 0, review: 0 })
    : null;
  const openTotal = chapters.reduce((a, c) => a + c.open, 0);

  if (left !== null && left <= 0)
    return null;

  return (
    <section id="ai-plan" className="vc-tile space-y-3 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 font-display text-lg text-app-ink"><Sparkles className="h-4 w-4 text-[var(--color-accent)]" /> Plan until the exam with AI</h2>
          <p className="text-xs text-app-ink-muted">
            Spreads the {openTotal} questions you haven&apos;t mastered over {left !== null ? `the ${left} day${left === 1 ? "" : "s"} left` : "the next two weeks"}: weak ones first, spaced recall of what you learnt, last day for revision. It works around what you already planned.
          </p>
        </div>
        <label className="flex shrink-0 items-center gap-2 text-xs text-app-ink-muted">
          Minutes a day
          <input inputMode="numeric" value={perDay} onChange={(e) => setPerDay(Math.max(0, Math.min(720, Number(e.target.value.replace(/\D/g, "")) || 0)))} className="w-16 rounded-control border border-app-border bg-app-surface px-2 py-1 text-xs text-app-ink" />
        </label>
      </div>

      {!plan && !added && (
        <Button onClick={make} disabled={busy || chapters.length === 0}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />} {busy ? "Planning…" : "Make my plan"}
        </Button>
      )}
      {error && <p className="rounded-control bg-amber-500/10 px-3 py-2 text-xs text-amber-800">{error}</p>}

      {plan && (
        <div className="space-y-3">
          {plan.summary && <p className="text-sm text-app-ink">{plan.summary}</p>}
          {plan.warning && <p className="rounded-control bg-amber-500/10 px-3 py-2 text-xs text-amber-800">{plan.warning}</p>}
          {totals && <p className="text-xs text-app-ink-muted">{totals.learn} new questions and {totals.review} recalls over {plan.days.length} days.</p>}
          <ol className="max-h-[360px] space-y-1.5 overflow-y-auto pr-1">
            {plan.days.map((d) => (
              <li key={d.date} className="rounded-control border border-app-border px-3 py-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-xs font-semibold text-app-ink"><CalendarDays className="h-3.5 w-3.5 text-app-ink-muted" /> {d.date === todayKey() ? "Today" : dayLabel(d.date)}</span>
                  {d.note && <span className="truncate text-[11px] text-app-ink-muted">{d.note}</span>}
                </div>
                <div className="mt-1 flex flex-wrap gap-1">
                  {d.blocks.map((b, i) => (
                    <span key={i} className={cn("rounded-full px-2 py-0.5 text-[11px]", b.kind === "review" ? "bg-violet-500/10 text-violet-700" : "bg-[var(--accent-soft)] text-app-ink")}>
                      {b.chapter || "Mixed"} · {b.count} {b.kind === "review" ? "recall" : "new"}
                    </span>
                  ))}
                </div>
              </li>
            ))}
          </ol>
          <div className="flex flex-wrap gap-2">
            <Button onClick={apply}><Check className="h-4 w-4" /> Add to Focus</Button>
            <Button variant="ghost" onClick={make} disabled={busy}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <RotateCcw className="h-4 w-4" />} Try again</Button>
            <Button variant="ghost" onClick={() => setPlan(null)}>Cancel</Button>
          </div>
        </div>
      )}

      {added && (
        <div className="flex flex-wrap items-center gap-2 rounded-control bg-[var(--accent-soft)] px-3 py-2 text-sm text-app-ink">
          <Check className="h-4 w-4 text-[var(--color-accent)]" />
          <span className="flex-1">Added {added.questions} questions across {added.days} days. It&apos;s now a plan in Focus with its own rank: finish every day on time for Grand Archon.</span>
          <Link href="/focus" className="text-xs font-semibold text-[var(--color-accent)]">Open Focus →</Link>
          <button onClick={() => { removeTasksById(added.ids); setAdded(null); }} className="inline-flex items-center gap-1 text-xs text-app-ink-muted hover:text-app-ink"><Undo2 className="h-3.5 w-3.5" /> Undo</button>
        </div>
      )}
    </section>
  );
}

