"use client";

import * as React from "react";
import { Coffee, Pause, Play, RotateCcw, Square, Timer } from "lucide-react";
import { cn } from "@/lib/utils";
import { LESSONS, Lesson, LessonStore, addLessonTime, setLessonTime, useLessonStore } from "@/lib/lessons/store";
import { logFocus } from "@/lib/focus/store";

/*
 * Lesson timer
 * - Counts only while you press Start and the tab is visible (it pauses itself if you switch away).
 * - Shows how much of this lesson's planned time is left, and goes gently red when you run over.
 * - Every 50 minutes of focus it calls a 10-minute break, then lets you carry on.
 * - Learns your real pace (time spent ÷ planned time on finished lessons) so the plan can be re-estimated.
 * Time is saved to your lesson progress (and to today's Focus hours) every 15 seconds, so it survives reloads and syncs.
 */

const RUN_KEY = "vc_lt_run_v1"; // { id, at } while running
const FOCUS_KEY = "vc_lt_focus_v1"; // { focus: seconds since last break, breakUntil?: ms }
const FOCUS_MIN = 50, BREAK_MIN = 10;

type Run = { id: string; at: number } | null;
type Focus = { focus: number; breakUntil?: number };
const read = <T,>(k: string, d: T): T => { try { const v = localStorage.getItem(k); return v ? (JSON.parse(v) as T) : d; } catch { return d; } };
const write = (k: string, v: unknown) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const mmss = (s: number) => { const a = Math.abs(Math.round(s)); const m = Math.floor(a / 60), x = a % 60; return m >= 60 ? `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}m` : `${m}:${String(x).padStart(2, "0")}`; };

/** Your pace across finished lessons: actual ÷ planned. null until there's enough data. */
export function usePace(lessons: Lesson[], store: LessonStore, isDone: (l: Lesson) => boolean) {
  return React.useMemo(() => {
    let spent = 0, plan = 0;
    for (const l of lessons) { const s = store[l.id]?.spent ?? 0; if (isDone(l) && s > 120 && l.budget) { spent += s; plan += l.budget * 60; } }
    return plan >= 20 * 60 ? spent / plan : null;
  }, [lessons, store, isDone]);
}

export function LessonTimer({ lesson, done, pace, compact }: { lesson: Lesson; done: boolean; pace: number | null; compact?: boolean }) {
  const store = useLessonStore();
  const saved = store[lesson.id]?.spent ?? 0;
  const budget = (lesson.budget ?? lesson.minutes) * 60;
  const [run, setRun] = React.useState<Run>(null);
  const [focus, setFocus] = React.useState<Focus>({ focus: 0 });
  const [now, setNow] = React.useState(() => Date.now());
  const [autoPaused, setAutoPaused] = React.useState(false);

  React.useEffect(() => { setRun(read<Run>(RUN_KEY, null)); setFocus(read<Focus>(FOCUS_KEY, { focus: 0 })); }, []);
  const mine = run?.id === lesson.id;
  const onBreak = !!focus.breakUntil && focus.breakUntil > now;

  // commit the running chunk to the store
  const commit = React.useCallback((stop: boolean) => {
    const r = read<Run>(RUN_KEY, null);
    if (!r) return;
    const sec = (Date.now() - r.at) / 1000;
    addLessonTime(r.id, sec);
    // lesson time also counts towards today's study hours and the EDC subject total in Focus
    if (sec > 0) logFocus(sec / 60, { subjectId: LESSONS.find((x) => x.id === r.id)?.subject });
    const f = read<Focus>(FOCUS_KEY, { focus: 0 });
    const nf = { ...f, focus: f.focus + sec };
    write(FOCUS_KEY, nf); setFocus(nf);
    const nr = stop ? null : { id: r.id, at: Date.now() };
    write(RUN_KEY, nr); setRun(nr);
  }, []);

  React.useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    const c = setInterval(() => { if (read<Run>(RUN_KEY, null)) commit(false); }, 15000);
    const vis = () => { if (document.hidden && read<Run>(RUN_KEY, null)) { commit(true); setAutoPaused(true); } };
    const bye = () => commit(true);
    document.addEventListener("visibilitychange", vis);
    window.addEventListener("beforeunload", bye);
    return () => { clearInterval(t); clearInterval(c); document.removeEventListener("visibilitychange", vis); window.removeEventListener("beforeunload", bye); };
  }, [commit]);

  // stop when the lesson is finished
  React.useEffect(() => { if (done && mine) commit(true); }, [done, mine, commit]);

  const live = mine && run ? (now - run.at) / 1000 : 0;
  const spent = saved + live;
  const left = budget - spent;
  const focusNow = focus.focus + live;

  // 50 minutes of focus → 10 minute break
  React.useEffect(() => {
    if (mine && focusNow >= FOCUS_MIN * 60 && !onBreak) {
      commit(true);
      const nf = { focus: 0, breakUntil: Date.now() + BREAK_MIN * 60000 };
      write(FOCUS_KEY, nf); setFocus(nf);
    }
  }, [mine, focusNow, onBreak, commit]);

  const start = () => {
    if (run && run.id !== lesson.id) commit(true);
    const nf = { focus: focus.breakUntil && focus.breakUntil <= Date.now() ? 0 : focus.focus };
    write(FOCUS_KEY, nf); setFocus(nf);
    const r = { id: lesson.id, at: Date.now() }; write(RUN_KEY, r); setRun(r); setAutoPaused(false);
  };
  const pause = () => commit(true);
  // Stop: save the time, end the session and reset the 50-minute break count
  const stop = () => { commit(true); const nf = { focus: 0 }; write(FOCUS_KEY, nf); setFocus(nf); setAutoPaused(false); };
  const [confirmReset, setConfirmReset] = React.useState(false);
  const reset = () => { if (mine) commit(true); setLessonTime(lesson.id, 0); setConfirmReset(false); };
  const skipBreak = () => { const nf = { focus: 0 }; write(FOCUS_KEY, nf); setFocus(nf); start(); };

  const pct = Math.min(1, spent / Math.max(1, budget));
  const state = done ? "done" : left < 0 ? "over" : left < budget * 0.2 ? "low" : "ok";
  const ring = 2 * Math.PI * 26;
  const breakLeft = onBreak ? (focus.breakUntil! - now) / 1000 : 0;
  const tillBreak = Math.max(0, FOCUS_MIN * 60 - focusNow);

  return (
    <div className={cn("lt", `lt-${state}`, compact && "lt-compact")} role="group" aria-label="Lesson timer">
      <div className="lt-top">
        <svg viewBox="0 0 64 64" className="lt-ring" aria-hidden>
          <circle cx="32" cy="32" r="26" className="lt-track" />
          <circle cx="32" cy="32" r="26" className="lt-fill" strokeDasharray={ring} strokeDashoffset={ring * (1 - pct)} />
        </svg>
        <div className="min-w-0 flex-1">
          <p className="lt-big">{done ? "Done ✓" : left >= 0 ? mmss(left) : `+${mmss(-left)}`}</p>
          <p className="lt-sub">{done ? `took ${mmss(spent)} of ${Math.round(budget / 60)} min` : left >= 0 ? `left of ${Math.round(budget / 60)} min` : "over the plan, that's okay"}</p>
        </div>
        {!done && !onBreak && (mine
          ? <button type="button" className="lt-btn" onClick={pause} aria-label="Pause" title="Pause"><Pause className="h-4 w-4" /></button>
          : <button type="button" className="lt-btn is-go" onClick={start} aria-label={spent > 0 ? "Resume" : "Start"} title={spent > 0 ? "Resume" : "Start"}><Play className="h-4 w-4" /></button>)}
      </div>
      {(mine || spent > 0) && !onBreak && (
        <div className="lt-actions">
          {mine && <button type="button" className="lt-chip" onClick={stop}><Square className="h-3.5 w-3.5" /> Stop</button>}
          {spent > 0 && (confirmReset
            ? <><span className="lt-note">Clear {mmss(spent)} from this lesson?</span><button type="button" className="lt-chip is-bad" onClick={reset}>Yes, reset</button><button type="button" className="lt-chip" onClick={() => setConfirmReset(false)}>No</button></>
            : <button type="button" className="lt-chip" onClick={() => setConfirmReset(true)}><RotateCcw className="h-3.5 w-3.5" /> Reset</button>)}
        </div>
      )}
      {onBreak && (
        <div className="lt-break">
          <Coffee className="h-4 w-4 flex-none" />
          <span className="flex-1">Break time 🌿 <b>{mmss(breakLeft)}</b>. Stand up, drink water.</span>
          <button type="button" className="lt-link" onClick={skipBreak}>Skip</button>
        </div>
      )}
      {!onBreak && focus.breakUntil && focus.breakUntil <= now && !mine && !done && (
        <p className="lt-note">Break's over ✨ Press play to carry on.</p>
      )}
      {!compact && !done && !onBreak && (
        <p className="lt-note">
          {mine ? <><Timer className="mr-1 inline h-3.5 w-3.5" />break in {mmss(tillBreak)}</> : autoPaused ? "Paused while you were away." : spent > 0 ? "Paused." : "Press play when you start reading."}
          {state === "over" && " Running over eats into tonight's 9:30 catch-up."}
        </p>
      )}
      {!compact && pace !== null && (
        <p className="lt-note">Your pace so far: <b>{pace.toFixed(2)}×</b> the plan{pace > 1.1 ? ", so lessons take you a bit longer than I estimated" : pace < 0.9 ? ", faster than planned 🎉" : ", right on track"}.</p>
      )}
    </div>
  );
}
