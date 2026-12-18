"use client";

import * as React from "react";
import { Check, Hourglass, Pause, Play, RotateCcw, Save, Settings2, SkipForward, Target, Timer as TimerIcon, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ScorePill } from "@/components/notes/topic-checklist";
import { FocusTask, goalFor, useFocusSettings } from "@/lib/focus/store";
import { Phase, clockText, useFocusTimer } from "@/lib/focus/timer";
import { RankImg, RankStrip } from "@/components/focus/rank-card";
import { dayRank } from "@/lib/rewards/day-rank";
import { useFocusDay, useFocusDays } from "@/lib/focus/store";
import { useToast } from "@/components/ui/toast";
import { tierById } from "@/lib/rewards/catalog";
import { QEntry } from "@/lib/notes/questions";
import { useNoteTopics } from "@/lib/notes/study";
import { cn } from "@/lib/utils";
import { Sticker } from "@/components/brand/sticker";

const PHASES: [Phase, string][] = [["focus", "Focus"], ["short", "Short break"], ["long", "Long break"]];

export function TimerCard({
  task,
  taskEntries,
  onPickTask,
  onTest,
  onMarkDone,
}: {
  task?: FocusTask;
  taskEntries: QEntry[];
  onPickTask: () => void;
  onTest: (entries: QEntry[]) => void;
  onMarkDone: () => void;
}) {
  const t = useFocusTimer();
  const nt = useNoteTopics();
  const [settings, setSettings] = useFocusSettings();
  const [showSettings, setShowSettings] = React.useState(false);
  const todayDay = useFocusDay().day;
  const rank = dayRank(todayDay, settings.goalMin);
  const days = useFocusDays();
  const toast = useToast();
  const sw = t.mode === "stopwatch";
  const dayGoal = goalFor(todayDay, settings.goalMin);
  const goal = Math.max(1, dayGoal);
  const liveMin = t.elapsedMs / 60_000;
  const pct = sw ? Math.min(1, (todayDay.minutes + liveMin) / goal) : t.totalMs ? 1 - t.leftMs / t.totalMs : 0;
  const secAngle = ((t.elapsedMs / 1000) % 60) * 6; // the second hand: one lap a minute
  const canSave = t.elapsedMs >= 30_000;
  const save = (markDone?: boolean) => {
    const m = t.save();
    if (markDone && task && !task.done) onMarkDone();
    toast.success(m >= 1 ? `${m} min saved` : "Saved", `${task ? `On "${task.title}". ` : ""}Counts toward today's ${dayGoal}-minute goal.`);
  };
  const R = 118;
  const C = 2 * Math.PI * R;
  const mastered = taskEntries.filter((e) => e.item.done).length;
  const isBreak = t.phase !== "focus";

  return (
    <section className="vc-tile relative flex flex-col overflow-hidden p-5 sm:p-7">
      {/* Mode + phase + settings */}
      <div className="flex items-center gap-2">
        <div className="flex gap-1 rounded-full bg-[var(--ctl-fill)] p-1" role="tablist" aria-label="Timer mode">
          {([["timer", "Pomodoro", TimerIcon], ["stopwatch", "Stopwatch", Hourglass]] as const).map(([m, label, Icon]) => (
            <button key={m} role="tab" aria-selected={t.mode === m} onClick={() => t.setMode(m)} className={cn("inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors", t.mode === m ? "bg-app-surface text-app-ink shadow-sm" : "text-app-ink-muted hover:text-app-ink")}>
              <Icon className="h-3.5 w-3.5" /> {label}
            </button>
          ))}
        </div>
        {sw ? (
          <p className="min-w-0 flex-1 truncate text-right text-xs text-app-ink-muted">Counts up · save when you stop</p>
        ) : (
        <div className="flex flex-1 gap-1 rounded-full bg-[var(--ctl-fill)] p-1">
          {PHASES.map(([p, label]) => (
            <button key={p} onClick={() => t.setPhase(p)} className={cn("flex-1 whitespace-nowrap rounded-full px-2 py-1.5 text-xs font-medium transition-colors", t.phase === p ? "bg-app-surface text-app-ink shadow-sm" : "text-app-ink-muted hover:text-app-ink")}>
              {label}
            </button>
          ))}
        </div>
        )}
        <button onClick={() => setShowSettings((v) => !v)} aria-label="Timer settings" className={cn("rounded-full border border-app-border p-2 text-app-ink-muted hover:text-app-ink", showSettings && "border-app-accent text-app-ink")}>
          <Settings2 className="h-4 w-4" />
        </button>
      </div>

      {showSettings && (
        <div className="mt-3 grid grid-cols-2 gap-3 rounded-control border border-app-border p-3 text-xs sm:grid-cols-3">
          {([["focusMin", "Focus (min)", 1, 240], ["shortMin", "Short break", 1, 60], ["longMin", "Long break", 1, 120], ["longEvery", "Long break every", 1, 12], ["goalMin", "Daily goal (min)", 1, 1440]] as const).map(([k, label, min, max]) => (
            <SettingNumber key={k} label={label} value={settings[k]} min={min} max={max} onChange={(v) => setSettings({ [k]: v })} />
          ))}
          <label className="flex items-center gap-2 self-end pb-2 text-app-ink-muted">
            <input type="checkbox" checked={settings.autoBreak} onChange={(e) => setSettings({ autoBreak: e.target.checked })} className="accent-[var(--accent)]" /> Start breaks automatically
          </label>
        </div>
      )}

      {/* Ring */}
      <div className="relative mx-auto my-6 h-[260px] w-[260px]">
        <svg viewBox="0 0 260 260" className="h-full w-full -rotate-90">
          <circle cx="130" cy="130" r={R} fill="none" stroke="currentColor" strokeWidth="10" className="text-app-surface-muted" />
          <circle cx="130" cy="130" r={R} fill="none" strokeWidth="10" strokeLinecap="round" stroke={isBreak ? "#10B981" : "var(--accent)"}
            strokeDasharray={C} strokeDashoffset={C * (1 - pct)} style={{ transition: "stroke-dashoffset 0.5s linear" }} />
          {sw && (
            <g style={{ transform: `rotate(${secAngle}deg)`, transformOrigin: "130px 130px", transition: t.status === "running" ? "transform 0.5s linear" : undefined }}>
              <circle cx={130 + R} cy="130" r="6" fill="var(--accent)" stroke="white" strokeWidth="2" opacity={t.status === "running" ? 1 : 0.45} />
            </g>
          )}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span title={rank.tier ? `Today's rank: ${tierById(rank.tier).name}` : "Today isn't ranked yet"} className="-mt-2 mb-1 flex h-[52px] items-center">
            {rank.tier ? <RankImg tier={rank.tier} size={76} className="drop-shadow-[0_6px_10px_rgba(0,0,0,.25)]" /> : <Sticker name={isBreak ? "sleeper" : t.status === "running" ? "stretch" : "teacup"} size={56} />}
          </span>
          <span className="font-display text-[48px] font-semibold leading-none tracking-tight text-app-ink tabular-nums">{clockText(t)}</span>
          <span className="mt-2 text-[13px] font-medium text-app-ink-muted">
            {t.status === "paused" ? "Paused" : sw ? (t.status === "running" ? "Stopwatch running" : "Stopwatch") : isBreak ? (t.phase === "long" ? "Long break" : "Short break") : "Focus"}
          </span>
          {sw && (
            <span className="mt-1 text-[11px] tabular-nums text-app-ink-muted">
              today {Math.floor(todayDay.minutes + liveMin)} / {dayGoal} min
            </span>
          )}
          <div className={cn("mt-3 flex gap-1.5", sw && "hidden")} aria-label={`${t.cycle % settings.longEvery} of ${settings.longEvery} sessions before a long break`}>
            {Array.from({ length: settings.longEvery }, (_, i) => (
              <span key={i} className={cn("h-1.5 w-1.5 rounded-full", i < t.cycle % settings.longEvery ? "bg-app-accent" : "bg-app-surface-muted")} />
            ))}
          </div>
        </div>
      </div>

      {/* Controls */}
      <div className="flex items-center justify-center gap-4">
        <button onClick={sw ? t.discard : t.reset} disabled={sw && t.elapsedMs === 0} aria-label={sw ? "Discard this time" : "Reset"} title={sw ? "Discard (nothing is saved)" : "Reset"} className="rounded-full border border-app-border p-3 text-app-ink-muted hover:text-app-ink disabled:opacity-30">{sw ? <Trash2 className="h-4 w-4" /> : <RotateCcw className="h-4 w-4" />}</button>
        <button onClick={t.status === "running" ? t.pause : t.start} aria-label={t.status === "running" ? "Pause" : "Start"}
          className="flex h-16 w-16 items-center justify-center rounded-full bg-app-accent text-white shadow-lg transition-transform hover:scale-105 active:scale-95">
          {t.status === "running" ? <Pause className="h-6 w-6" /> : <Play className="ml-0.5 h-6 w-6" />}
        </button>
        {sw ? (
          <button onClick={() => save()} disabled={!canSave} aria-label="Save time" title={canSave ? "Save this time" : "Keep going: at least 30 seconds to save"} className="rounded-full border border-app-border p-3 text-app-ink-muted hover:text-app-ink disabled:opacity-30"><Save className="h-4 w-4" /></button>
        ) : (
          <button onClick={t.skip} aria-label="Skip to next" className="rounded-full border border-app-border p-3 text-app-ink-muted hover:text-app-ink"><SkipForward className="h-4 w-4" /></button>
        )}
      </div>
      {sw && (
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          <Button onClick={() => save()} disabled={!canSave} className="min-w-[140px]"><Save className="h-4 w-4" /> Save {Math.max(1, Math.round(liveMin))} min</Button>
          {task && !task.done && task.kind !== "questions" && (
            <Button variant="ghost" onClick={() => save(true)} disabled={!canSave}><Check className="h-4 w-4" /> Save &amp; mark done</Button>
          )}
        </div>
      )}

      {/* Today's wing badges: always visible */}
      <div className="mt-5"><RankStrip days={days} goalMin={settings.goalMin} compact /></div>

      {/* What you're on */}
      <div className="mt-6 border-t border-app-border pt-4">
        {task ? (
          <div className="space-y-3">
            <div className="flex items-start gap-2">
              <div className="min-w-0 flex-1">
                <p className="text-[12px] font-medium text-app-ink-muted">Focusing on</p>
                <p className="line-clamp-3 font-medium leading-snug text-app-ink">{task.title}</p>
                <p className="text-xs text-app-ink-muted">
                  {task.kind === "questions" ? `${mastered}/${taskEntries.length} mastered · ` : ""}
                  {task.minutes} min · {task.pomos} session{task.pomos === 1 ? "" : "s"}
                </p>
              </div>
              <button onClick={onPickTask} className="shrink-0 text-xs font-medium text-[var(--color-accent)]">Change</button>
            </div>
            {task.kind === "questions" ? (
              <>
                {taskEntries.length === 1 ? (
                  <label className="flex items-center gap-2 rounded-control bg-[var(--ctl-fill)] px-3 py-2 text-sm text-app-ink">
                    <input type="checkbox" checked={taskEntries[0].item.done} onChange={() => nt.toggle(taskEntries[0].noteId, taskEntries[0].itemId)} className="h-4 w-4 accent-[var(--accent)]" />
                    {taskEntries[0].item.done ? "Mastered ✓" : "I know this one: mark mastered"}
                    {!!taskEntries[0].item.marks && <span className="ml-auto rounded-full border border-app-border px-1.5 text-[10px] text-app-ink-muted">{taskEntries[0].item.marks}M</span>}
                  </label>
                ) : (
                <ul className="max-h-64 space-y-0.5 overflow-y-auto">
                  {taskEntries.map((e) => (
                    <li key={e.key} className="flex items-start gap-2 rounded px-1 py-1 hover:bg-app-surface-muted">
                      <input type="checkbox" checked={e.item.done} onChange={() => nt.toggle(e.noteId, e.itemId)} title="Mark as mastered" className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--accent)]" />
                      <span className={cn("flex-1 text-sm leading-snug", e.item.done ? "text-app-ink-muted line-through" : "text-app-ink")}>{e.item.text}</span>
                      {!!e.item.marks && <span className="shrink-0 rounded-full border border-app-border px-1.5 text-[10px] text-app-ink-muted">{e.item.marks}M</span>}
                      <ScorePill item={e.item} />
                    </li>
                  ))}
                  {taskEntries.length === 0 && <li className="text-xs text-app-ink-muted">These questions were removed from the Q-bank.</li>}
                </ul>
                )}
                <Button className="w-full" onClick={() => onTest(taskEntries.filter((e) => !e.item.done))} disabled={mastered === taskEntries.length}>
                  <Target className="h-4 w-4" /> Test me on these
                </Button>
              </>
            ) : (
              !task.done && <Button variant="ghost" className="w-full" onClick={onMarkDone}><Check className="h-4 w-4" /> Mark done</Button>
            )}
          </div>
        ) : (
          <button onClick={onPickTask} className="flex w-full items-center justify-center gap-2 rounded-control border border-dashed border-app-border px-4 py-3 text-sm text-app-ink-muted hover:border-app-accent hover:text-app-ink">
            <Target className="h-4 w-4" /> Pick one thing to focus on
          </button>
        )}
      </div>
    </section>
  );
}


/** A number box you can clear and retype freely; it only checks the limits when you leave it. */
function SettingNumber({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (v: number) => void }) {
  const [text, setText] = React.useState(String(value));
  React.useEffect(() => setText(String(value)), [value]);
  const commit = () => {
    const n = Math.round(Number(text));
    if (!text.trim() || !Number.isFinite(n)) return setText(String(value));
    const v = Math.max(min, Math.min(max, n));
    setText(String(v));
    if (v !== value) onChange(v);
  };
  return (
    <label className="space-y-1 text-app-ink-muted">
      <span className="block">{label}</span>
      <input
        type="text"
        inputMode="numeric"
        value={text}
        onChange={(e) => {
          const t = e.target.value.replace(/[^0-9]/g, "");
          setText(t);
          const n = Number(t);
          if (t && n >= min && n <= max) onChange(n);
        }}
        onBlur={commit}
        onKeyDown={(e) => e.key === "Enter" && (e.currentTarget as HTMLInputElement).blur()}
        className="w-full rounded-control border border-app-border bg-app-surface px-2 py-1.5 text-sm text-app-ink"
      />
    </label>
  );
}
