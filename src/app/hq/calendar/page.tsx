"use client";

import * as React from "react";
import { AREA_LABEL, SEED, SUBJECT_LABEL } from "@/lib/hq/seed";
import { PlanItem, examDates, fmtDay, isWork, itemsFor, todayIso, weekOf, addDays } from "@/lib/hq/logic";
import { patch, setTask, updateHq, useHq } from "@/lib/hq/store";
import { Drawer, HqTabs, NumIn, useMounted, useToast } from "@/components/hq/ui";
import { RunningBar } from "@/components/hq/session";
import { carryToNextWeek, completeBlock } from "@/components/hq/blocks";

const typeClass = (t: string) => /exam|mids|finals|labs/i.test(t) ? "t-exam" : /light|short|easy|break/i.test(t) ? "t-light" : /rest/i.test(t) ? "t-rest" : "";

export default function HqCalendar() {
  const mounted = useMounted(); const s = useHq(); const [toast, say] = useToast();
  const today = todayIso();
  const cur = weekOf(today < SEED.semester.start ? SEED.semester.start : today) ?? SEED.weeks[0];
  const [n, setN] = React.useState(cur.n);
  const [open, setOpen] = React.useState<PlanItem | null>(null);
  if (!mounted) return <div className="hq-root"><div className="hq-page" /></div>;
  const week = SEED.weeks.find((w) => w.n === n)!;
  const days = Array.from({ length: 7 }, (_, i) => addDays(week.start, i)).filter((d) => d <= week.end);
  const wc = s.weekChecks[String(n)] ?? {};
  const doneMin = days.flatMap((d) => itemsFor(d, s)).filter((b) => s.tasks[b.id]?.status === "done").reduce((a, b) => a + (s.tasks[b.id]?.minutes ?? b.minutes), 0);
  const planMin = days.flatMap((d) => itemsFor(d, s)).filter(isWork).reduce((a, b) => a + b.minutes, 0);
  const exams = examDates(s);

  return (
    <div className="hq-root">
      <div className="hq-page">
        <header className="hq-head">
          <div><p className="hq-eyebrow">Semester 2 · 7 Jan to 4 Jul 2027 · 26 weeks</p><h1 className="hq-h1">Calendar</h1></div>
          <div className="hq-row">
            <button className="hq-btn hq-btn-ghost" disabled={n <= 1} onClick={() => setN(n - 1)}>←</button>
            <button className="hq-btn hq-btn-ghost" onClick={() => setN(cur.n)}>This week</button>
            <button className="hq-btn hq-btn-ghost" disabled={n >= 26} onClick={() => setN(n + 1)}>→</button>
          </div>
        </header>
        <HqTabs />
        <RunningBar />

        <div className="hq-strip" role="tablist" aria-label="Weeks">
          {SEED.weeks.map((w) => (
            <button key={w.n} role="tab" aria-selected={w.n === n} title={`Week ${w.n} · ${w.type}`} className={`${typeClass(w.type)}${w.n === n ? " on" : ""}${w.n === cur.n ? " now" : ""}`} onClick={() => setN(w.n)}>{w.n}</button>
          ))}
        </div>
        <p className="hq-small hq-mute" style={{ marginTop: -6, marginBottom: 14 }}>
          <span className="hq-chip" style={{ background: "color-mix(in srgb,var(--rose) 28%,var(--surface))" }}>exam weeks</span>{" "}
          <span className="hq-chip" style={{ background: "color-mix(in srgb,var(--blue) 18%,var(--surface))" }}>lighter weeks</span>{" "}
          <span className="hq-chip" style={{ background: "color-mix(in srgb,var(--teal) 20%,var(--surface))" }}>rest</span>
        </p>

        <section className="hq-panel hq-pad hq-sec">
          <div className="hq-spread" style={{ flexWrap: "wrap" }}>
            <div>
              <p className="hq-eyebrow">Week {week.n} · {fmtDay(week.start, { day: "numeric", month: "short" })} to {fmtDay(week.end, { day: "numeric", month: "short" })}</p>
              <p className="hq-h2">{week.type}</p>
              <p className="hq-sub">{week.summary}</p>
            </div>
            <div className="hq-stats" style={{ marginTop: 0 }}>
              <div className="hq-stat"><b>{week.hours ?? "–"} h</b><span>planned</span></div>
              <div className="hq-stat"><b>{Math.round(doneMin / 6) / 10} h</b><span>done</span></div>
              <div className="hq-stat"><b>{Math.round(planMin / 6) / 10} h</b><span>blocks scheduled</span></div>
            </div>
          </div>
          {exams.filter((e) => e.start <= week.end && e.end >= week.start).map((e) => <p key={e.key} className="hq-chip" style={{ marginTop: 10, background: "var(--bad-soft)", color: "var(--bad)" }}>{e.name}: {fmtDay(e.start)} to {fmtDay(e.end)}</p>)}
        </section>

        <div className="hq-week hq-sec">
          {days.map((d) => {
            const items = itemsFor(d, s).filter((b) => b.area !== "note");
            return (
              <div key={d} className={"hq-day" + (d === today ? " hq-day-today" : "")}>
                <div className="hq-day-h"><span>{fmtDay(d, { weekday: "short" })}</span><b>{fmtDay(d, { day: "numeric" })}</b></div>
                {items.length ? items.map((b) => {
                  const st = s.tasks[b.id]?.status;
                  return (
                    <button key={b.id} className={`hq-mini a-${b.area}` + (st === "done" ? " done" : st ? " skip" : "")} onClick={() => setOpen(b)}>
                      <small>{b.subject ? SUBJECT_LABEL(b.subject) : AREA_LABEL[b.area]}{isWork(b) ? ` · ${b.minutes} min` : ""}</small>{b.text}
                    </button>
                  );
                }) : <p className="hq-tiny hq-mute">Nothing planned</p>}
              </div>
            );
          })}
        </div>

        <section className="hq-panel hq-pad hq-sec">
          <p className="hq-h2" style={{ marginBottom: 10 }}>Week check</p>
          <div className="hq-grid hq-g3">
            <label className="hq-field"><span>Nights with 7 hours of sleep</span>
              <NumIn value={wc.sleep} max={7} label="Nights of sleep" cls="hq-input" onSave={(v) => patch("weekChecks", (x) => ({ ...x, [n]: { ...x[n], sleep: v } }))} /></label>
            <label className="hq-field"><span>Dropped or moved (2 at most)</span>
              <input className="hq-input" defaultValue={wc.dropped ?? ""} onBlur={(e) => patch("weekChecks", (x) => ({ ...x, [n]: { ...x[n], dropped: e.target.value } }))} /></label>
            <label className="hq-field"><span>Best moment</span>
              <input className="hq-input" defaultValue={wc.best ?? ""} onBlur={(e) => patch("weekChecks", (x) => ({ ...x, [n]: { ...x[n], best: e.target.value } }))} /></label>
          </div>
        </section>

        <section className="hq-panel hq-pad">
          <p className="hq-h2" style={{ marginBottom: 6 }}>Exam dates</p>
          <p className="hq-small hq-mute" style={{ marginBottom: 10 }}>From the JNTUH calendar. When your college announces the real dates, change them here: exam mode and countdowns follow.</p>
          <div className="hq-table-wrap"><table className="hq-table"><thead><tr><th>Exam</th><th>Starts</th><th>Ends</th><th>Covers</th></tr></thead><tbody>
            {exams.map((e) => (
              <tr key={e.key}><td>{e.name}</td>
                <td><input className="hq-input" type="date" value={e.start} onChange={(x) => updateHq((st) => ({ ...st, settings: { ...st.settings, examDates: { ...st.settings.examDates, [e.key]: { start: x.target.value, end: st.settings.examDates[e.key]?.end ?? e.end } } } }))} /></td>
                <td><input className="hq-input" type="date" value={e.end} onChange={(x) => updateHq((st) => ({ ...st, settings: { ...st.settings, examDates: { ...st.settings.examDates, [e.key]: { start: st.settings.examDates[e.key]?.start ?? e.start, end: x.target.value } } } }))} /></td>
                <td className="hq-small hq-mute">{e.covers}</td></tr>
            ))}
          </tbody></table></div>
        </section>
      </div>

      <Drawer open={!!open} onClose={() => setOpen(null)} title={open ? fmtDay(open.date, { weekday: "long", day: "numeric", month: "long" }) : ""}>
        {open ? <BlockEditor b={open} onClose={() => setOpen(null)} say={say} /> : null}
      </Drawer>
      {toast}
    </div>
  );
}

function BlockEditor({ b, onClose, say }: { b: PlanItem; onClose: () => void; say: (m: string) => void }) {
  const s = useHq();
  const [text, setText] = React.useState(b.text); const [date, setDate] = React.useState(b.date); const [min, setMin] = React.useState(b.minutes);
  const st = s.tasks[b.id]?.status;
  const save = () => {
    if (b.custom) patch("custom", (c) => c.map((x) => (x.id === b.id ? { ...x, text, date, minutes: min } : x)));
    else patch("edits", (e) => ({ ...e, [b.id]: { text: text !== b.text ? text : e[b.id]?.text, date: date !== b.origin ? date : undefined, minutes: min !== b.minutes ? min : e[b.id]?.minutes } }));
    say("Saved"); onClose();
  };
  return (
    <div>
      <p className="hq-tiny hq-mute" style={{ marginBottom: 10 }}>{AREA_LABEL[b.area]}{b.subject ? ` · ${SUBJECT_LABEL(b.subject)}` : ""} · {b.slot}</p>
      <label className="hq-field"><span>What</span><textarea className="hq-textarea" value={text} onChange={(e) => setText(e.target.value)} /></label>
      {isWork(b) ? (
        <div className="hq-row">
          <label className="hq-field" style={{ flex: 1 }}><span>Day (move the block)</span><input className="hq-input" type="date" value={date} min={SEED.semester.start} max={SEED.semester.end} onChange={(e) => setDate(e.target.value)} /></label>
          <label className="hq-field"><span>Minutes</span><input className="hq-input hq-num-in" type="number" min={5} step={5} value={min} onChange={(e) => setMin(Number(e.target.value))} /></label>
        </div>
      ) : null}
      <div className="hq-row" style={{ marginTop: 8 }}>
        <button className="hq-btn" onClick={save}>Save</button>
        {isWork(b) && !st ? <>
          <button className="hq-btn hq-btn-ghost" onClick={() => { completeBlock(b); say("Done ✓"); onClose(); }}>Mark done</button>
          <button className="hq-btn hq-btn-ghost" onClick={() => { const e = carryToNextWeek(b, s); say(e ?? "Moved to next week"); onClose(); }}>Next week</button>
          <button className="hq-btn hq-btn-quiet" onClick={() => { setTask(b.id, { status: "dropped" }); say("Dropped"); onClose(); }}>Drop</button>
        </> : null}
        {st ? <button className="hq-btn hq-btn-ghost" onClick={() => { setTask(b.id, null); onClose(); }}>Undo “{st}”</button> : null}
        {!b.custom && (s.edits[b.id]) ? <button className="hq-btn hq-btn-quiet" onClick={() => { patch("edits", (e) => { const n = { ...e }; delete n[b.id]; return n; }); say("Back to the planner's version"); onClose(); }}>Reset to planner</button> : null}
      </div>
    </div>
  );
}
