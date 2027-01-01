"use client";

import * as React from "react";
import { logFocus } from "@/lib/focus/store";
import { useCourse } from "@/components/learn/ctx";
import { cs, lessonState, setLesson, useLearn } from "@/lib/learn/store";

/** Counts study time while the page is visible, and adds it to today's Focus hours. */
export function LessonTimer({ lessonId, minutes }: { lessonId: string; minutes: number }) {
  const c = useCourse(); const saved = lessonState(cs(useLearn(), c.key), lessonId).seconds;
  const [run, setRun] = React.useState(false); const [extra, setExtra] = React.useState(0);
  const [streak, setStreak] = React.useState(0); const [away, setAway] = React.useState(false);
  const pend = React.useRef(0); const focusPend = React.useRef(0);
  React.useEffect(() => {
    if (!run) return;
    const t = window.setInterval(() => {
      if (document.hidden) { setAway(true); return; }
      setAway(false); setExtra((x) => x + 1); setStreak((x) => x + 1); pend.current += 1; focusPend.current += 1;
      if (pend.current >= 15) { const add = pend.current; pend.current = 0; setExtra((x) => x - add); setLesson(c.key, lessonId, (l) => ({ ...l, seconds: l.seconds + add })); }
      if (focusPend.current >= 60) { focusPend.current -= 60; logFocus(1, { subjectId: c.code }); }
    }, 1000);
    return () => window.clearInterval(t);
  }, [run, lessonId, c.key, c.code]);
  const stop = React.useCallback(() => {
    setRun(false); const add = pend.current; pend.current = 0;
    if (add) { setExtra((x) => x - add); setLesson(c.key, lessonId, (l) => ({ ...l, seconds: l.seconds + add })); }
  }, [lessonId, c.key]);
  React.useEffect(() => () => { const add = pend.current; if (add) setLesson(c.key, lessonId, (l) => ({ ...l, seconds: l.seconds + add })); }, [lessonId, c.key]);
  const total = saved + extra; const budget = minutes * 60; const over = total > budget;
  const f = (x: number) => `${Math.floor(x / 60)}:${String(Math.floor(x % 60)).padStart(2, "0")}`;
  return (
    <div className="pp-timerbox">
      <div className="pp-timerbar"><span style={{ width: `${Math.min(100, (100 * total) / budget)}%` }} className={over ? "pp-over" : ""} /></div>
      <div className="pp-row pp-row-tight">
        <span className="pp-mono">{f(total)} <span className="pp-muted">/ {minutes} min</span></span>
        <button className="pp-btn pp-btn-sm" onClick={() => (run ? stop() : setRun(true))}>{run ? "Pause" : total ? "Resume" : "Start lesson timer"}</button>
      </div>
      {away && run ? <p className="pp-muted">Paused while you were away.</p> : null}
      {streak >= 50 * 60 && run ? <p className="pp-break">50 minutes straight. Take a 10-minute break. <button className="pp-link-btn" onClick={() => { stop(); setStreak(0); }}>Pause for a break</button></p> : null}
      {over ? <p className="pp-muted">Over the plan by {f(total - budget)}. That&apos;s okay, understanding matters more.</p> : null}
    </div>
  );
}
