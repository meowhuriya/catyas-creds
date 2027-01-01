"use client";

import * as React from "react";
import Link from "next/link";
import { lessonOn } from "@/lib/learn/courses";
import { AREA_LABEL, Area, SUBJECT_LABEL } from "@/lib/hq/seed";
import { PlanItem, addDays, carriedInto, fmtDay, isWork, weekOf } from "@/lib/hq/logic";
import { HqState, patch, setTask, uid, updateHq } from "@/lib/hq/store";
import { linkDone } from "@/lib/hq/links";
import { startSession } from "@/components/hq/session";

/** Move a task into next week (planner rule: two at most) and mark the original as moved. */
export function carryToNextWeek(item: PlanItem, s: HqState): string | null {
  const w = weekOf(item.date); if (!w) return "No week found";
  const target = addDays(item.date, 7);
  const tw = weekOf(target); if (!tw) return "That is past the end of the semester";
  if (carriedInto(tw.n, s) >= 2) return "Next week already has 2 carried tasks. Drop this one instead.";
  updateHq((st) => ({
    ...st,
    tasks: { ...st.tasks, [item.id]: { ...st.tasks[item.id], status: "moved", movedTo: target, at: Date.now() } },
    custom: [...st.custom, { id: uid("c"), date: target, text: item.text, area: item.area, subject: item.subject, minutes: item.minutes, createdAt: Date.now(), carriedFrom: item.id }],
  }));
  return null;
}

/** Tick a block off and update what it is linked to (problems, unit class). */
export function completeBlock(b: PlanItem) {
  updateHq((st) => ({ ...st, ...linkDone(st, b.id), tasks: { ...st.tasks, [b.id]: { ...st.tasks[b.id], status: "done", minutes: st.tasks[b.id]?.minutes ?? b.minutes, at: Date.now() } } }));
}

/** A college block opens its lesson: the new Semester 2 lessons, or the EDC lessons for the backlog. */
function LessonLink({ b }: { b: PlanItem }) {
  if (b.area !== "academics" || !b.subject) return null;
  if (b.subject === "backlog") return <Link href="/lessons" className="hq-lesson-link">Open the EDC lessons →</Link>;
  const hit = lessonOn(b.subject, b.origin || b.date, b.text);
  if (!hit) return null;
  return <Link href={`/learn/${hit.course.key}/${hit.lesson.id}`} className="hq-lesson-link">Open lesson: {hit.lesson.title} →</Link>;
}

export function BlockRow({ b, s, onMsg, compact }: { b: PlanItem; s: HqState; onMsg: (m: string) => void; compact?: boolean }) {
  const st = s.tasks[b.id]?.status; const work = isWork(b);
  const [edit, setEdit] = React.useState(false); const [txt, setTxt] = React.useState(b.text);
  const running = s.running?.taskId === b.id;
  const save = () => {
    setEdit(false);
    if (txt.trim() && txt !== b.text) {
      if (b.custom) patch("custom", (c) => c.map((x) => (x.id === b.id ? { ...x, text: txt.trim() } : x)));
      else patch("edits", (e) => ({ ...e, [b.id]: { ...e[b.id], text: txt.trim() } }));
      onMsg("Saved");
    }
  };
  return (
    <div className={`hq-block a-${b.area}` + (st === "done" ? " hq-block-done" : st ? " hq-block-skip" : "")}>
      <span className="hq-block-rail" />
      <div>
        <div className="hq-block-k">
          <span className="hq-chip hq-tint">{b.subject ? SUBJECT_LABEL(b.subject) || AREA_LABEL[b.area] : AREA_LABEL[b.area]}</span>
          {work ? <span>{b.minutes} min</span> : null}
          {!compact ? <span>{b.slot}</span> : null}
          {b.carriedFrom ? <span>· carried from last week</span> : null}
          {st === "skipped" ? <span>· skipped</span> : st === "moved" ? <span>· moved to {fmtDay(s.tasks[b.id]?.movedTo ?? b.date)}</span> : st === "dropped" ? <span>· dropped</span> : null}
          {s.tasks[b.id]?.minutes ? <span>· {s.tasks[b.id]!.minutes} min logged</span> : null}
        </div>
        {edit ? (
          <div className="hq-row"><input className="hq-input" value={txt} onChange={(e) => setTxt(e.target.value)} onKeyDown={(e) => e.key === "Enter" && save()} autoFocus />
            <button className="hq-btn hq-btn-sm" onClick={save}>Save</button></div>
        ) : <p className="hq-block-t">{b.text}</p>}
        {!edit ? <LessonLink b={b} /> : null}
      </div>
      {work ? (
        <div className="hq-block-actions">
          {!st ? (
            <>
              {!running && !s.running ? <button className="hq-btn hq-btn-ghost hq-btn-sm" onClick={() => startSession(b.text, b.area as Area, b.id)} aria-label="Start a timed session">▶ Start</button> : null}
              <button className="hq-btn hq-btn-sm" onClick={() => { completeBlock(b); onMsg(b.problems?.length ? "Done ✓ · problems marked solved" : "Done ✓"); }}>Done</button>
              <details className="hq-more"><summary className="hq-btn hq-btn-quiet hq-btn-sm" aria-label="More">⋯</summary>
                <div className="hq-menu">
                  <button onClick={() => setEdit(true)}>Edit text</button>
                  <button onClick={() => { setTask(b.id, { status: "skipped" }); onMsg("Skipped. No guilt."); }}>Skip today</button>
                  <button onClick={() => { const e = carryToNextWeek(b, s); onMsg(e ?? "Moved to next week"); }}>Move to next week</button>
                  <button onClick={() => { setTask(b.id, { status: "dropped" }); onMsg("Dropped"); }}>Drop it</button>
                  {b.custom ? <button onClick={() => patch("custom", (c) => c.filter((x) => x.id !== b.id))}>Delete</button> : null}
                </div>
              </details>
            </>
          ) : <button className="hq-btn hq-btn-quiet hq-btn-sm" onClick={() => setTask(b.id, null)}>Undo</button>}
        </div>
      ) : <span />}
    </div>
  );
}

export function AddTask({ date, onDone }: { date: string; onDone: (m: string) => void }) {
  const [open, setOpen] = React.useState(false);
  const [t, setT] = React.useState(""); const [area, setArea] = React.useState<Area>("academics"); const [min, setMin] = React.useState(50); const [d, setD] = React.useState(date);
  if (!open) return <div style={{ padding: "10px 16px" }}><button className="hq-btn hq-btn-ghost hq-btn-sm" onClick={() => setOpen(true)}>+ Add a task</button></div>;
  const add = () => {
    if (!t.trim()) return;
    patch("custom", (c) => [...c, { id: uid("c"), date: d, text: t.trim(), area, minutes: Math.max(5, min), createdAt: Date.now() }]);
    setT(""); setOpen(false); onDone("Task added");
  };
  return (
    <div className="hq-pad" style={{ borderTop: "1px solid var(--line)" }}>
      <div className="hq-row">
        <input className="hq-input" style={{ flex: "2 1 220px" }} placeholder="What will you do?" value={t} onChange={(e) => setT(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} autoFocus />
        <select className="hq-select" style={{ flex: "1 1 120px" }} value={area} onChange={(e) => setArea(e.target.value as Area)} aria-label="Area">
          {(["academics", "labs", "coding", "cs50", "build", "opensource", "research", "project", "career"] as Area[]).map((a) => <option key={a} value={a}>{AREA_LABEL[a]}</option>)}
        </select>
        <input className="hq-input hq-num-in" type="number" min={5} step={5} value={min} onChange={(e) => setMin(Number(e.target.value))} aria-label="Minutes" />
        <input className="hq-input" style={{ flex: "0 1 150px" }} type="date" value={d} onChange={(e) => setD(e.target.value)} aria-label="Date" />
        <button className="hq-btn" onClick={add}>Add</button>
        <button className="hq-btn hq-btn-quiet" onClick={() => setOpen(false)}>Cancel</button>
      </div>
    </div>
  );
}
