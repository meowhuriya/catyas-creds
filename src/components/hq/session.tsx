"use client";

import * as React from "react";
import { logFocus } from "@/lib/focus/store";
import { todayIso } from "@/lib/hq/logic";
import type { Area } from "@/lib/hq/seed";
import { AREA_LABEL } from "@/lib/hq/seed";
import { HqState, readHq, uid, updateHq, useHq } from "@/lib/hq/store";
import { linkDone } from "@/lib/hq/links";

export function elapsedMs(r: NonNullable<HqState["running"]>, now = Date.now()) {
  return Math.max(0, (r.pausedAt ?? now) - r.start - r.pausedMs);
}
export function startSession(label: string, area: Area, taskId?: string) {
  updateHq((s) => (s.running ? s : { ...s, running: { label, area, taskId, start: Date.now(), pausedMs: 0 } }));
}
export function pauseSession() {
  updateHq((s) => (s.running && !s.running.pausedAt ? { ...s, running: { ...s.running, pausedAt: Date.now() } } : s));
}
export function resumeSession() {
  updateHq((s) => (s.running?.pausedAt ? { ...s, running: { ...s.running, pausedMs: s.running.pausedMs + (Date.now() - s.running.pausedAt), pausedAt: undefined } } : s));
}
/** Stop and record the time. markDone also ticks the task off. Returns minutes. */
export function stopSession(markDone: boolean) {
  const r = readHq().running; if (!r) return 0;
  const minutes = Math.max(1, Math.round(elapsedMs(r) / 60000));
  updateHq((s) => {
    const tasks = { ...s.tasks };
    if (r.taskId) {
      const prev = tasks[r.taskId] ?? {};
      tasks[r.taskId] = { ...prev, minutes: (prev.minutes ?? 0) + minutes, ...(markDone ? { status: "done" } : {}), at: Date.now() };
    }
    if (markDone && r.taskId) Object.assign(s, linkDone(s, r.taskId));
    return { ...s, running: undefined, tasks, sessions: [...s.sessions, { id: uid("ses"), taskId: r.taskId, label: r.label, area: r.area, start: r.start, end: Date.now(), minutes, date: todayIso() }] };
  });
  try { logFocus(minutes, { subjectId: r.area === "academics" ? undefined : undefined }); } catch { /* focus log is optional */ }
  return minutes;
}

/** The live timer bar. Shown on every HQ page while a session runs. */
export function RunningBar() {
  const s = useHq(); const r = s.running;
  const [, tick] = React.useState(0);
  React.useEffect(() => { if (!r || r.pausedAt) return; const t = setInterval(() => tick((x) => x + 1), 1000); return () => clearInterval(t); }, [r]);
  if (!r) return null;
  const ms = elapsedMs(r); const m = Math.floor(ms / 60000); const sec = Math.floor((ms % 60000) / 1000);
  const block = 50 * 60000; const overBlock = ms >= block;
  return (
    <div className="hq-timer" role="timer" aria-live="off">
      {!r.pausedAt ? <span className="hq-pulse" /> : null}
      <span className="hq-timer-t">{String(m).padStart(2, "0")}:{String(sec).padStart(2, "0")}</span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <p className="hq-h3" style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{r.label}</p>
        <p className="hq-tiny hq-mute">{AREA_LABEL[r.area]}{r.pausedAt ? " · paused" : overBlock ? " · 50 minutes done: take your 10-minute break" : ""}</p>
      </div>
      {r.pausedAt ? <button className="hq-btn hq-btn-ghost hq-btn-sm" onClick={resumeSession}>Resume</button> : <button className="hq-btn hq-btn-ghost hq-btn-sm" onClick={pauseSession}>Pause</button>}
      <button className="hq-btn hq-btn-ghost hq-btn-sm" onClick={() => stopSession(false)}>Stop</button>
      {r.taskId ? <button className="hq-btn hq-btn-sm" onClick={() => stopSession(true)}>Done</button> : null}
    </div>
  );
}
