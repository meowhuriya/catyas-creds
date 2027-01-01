"use client";

import * as React from "react";
import Link from "next/link";
import { AREA_LABEL, PROBLEMS, SEED, SUBJECTS } from "@/lib/hq/seed";
import {
  dayTotals, diffDays, examModeOn, examSuggestion, fmtDay, fmtMin, isWork, itemsFor, missedIn, nextExam, problemStats, recommend,
  semesterProgress, subjectReadiness, todayIso, weekOf, carriedInto, examDates,
} from "@/lib/hq/logic";
import { patch, setTask, updateHq, useHq } from "@/lib/hq/store";
import { Bar, HqTabs, Ring, useMounted, useToast } from "@/components/hq/ui";
import { RunningBar, startSession } from "@/components/hq/session";
import { AddTask, BlockRow, carryToNextWeek, completeBlock } from "@/components/hq/blocks";
import { lessonOn } from "@/lib/learn/courses";

export function HqHome() {
  const mounted = useMounted();
  const s = useHq();
  const [toast, say] = useToast();
  const [, tick] = React.useState(0);
  React.useEffect(() => { const t = setInterval(() => tick((x) => x + 1), 60000); return () => clearInterval(t); }, []);
  if (!mounted) return <div className="hq-root"><div className="hq-page" /></div>;

  const real = todayIso();
  const date = real < SEED.semester.start ? SEED.semester.start : real;
  const preview = real < SEED.semester.start;
  const week = weekOf(date);
  const items = itemsFor(date, s);
  const tot = dayTotals(date, s);
  const exam = examSuggestion(date, s);
  const examOn = examModeOn(date, s);
  const rec = recommend(date, new Date(), s);
  const ps = problemStats(s);
  const missed = week && !preview ? missedIn(week, date, s) : [];
  const prevWeek = week ? SEED.weeks.find((w) => w.n === week.n - 1) : undefined;
  const missedPrev = prevWeek && !preview && diffDays(prevWeek.end, date) <= 7 ? missedIn(prevWeek, addOne(prevWeek.end), s) : [];
  const allMissed = [...missedPrev, ...missed];
  const weekProblems = week ? PROBLEMS.filter((p) => p.planned >= week.start && p.planned <= week.end) : [];
  const weekSolved = weekProblems.filter((p) => s.problems[String(p.n)]?.status === "solved").length;
  const upcoming = [
    ...examDates(s).filter((e) => e.end >= date).map((e) => ({ id: e.key, title: e.name, date: e.start, area: "exam" as const, done: false })),
    ...SEED.deadlines.filter((d) => d.date >= date).map((d) => ({ id: d.id, title: d.title, date: d.date, area: d.area, done: !!s.deadlinesDone[d.id] })),
  ].filter((x) => diffDays(date, x.date) <= 45).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 6);
  const ne = nextExam(date, s);
  const hour = new Date().getHours();
  const hello = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const readiness = SUBJECTS.map((sub) => ({ sub, r: subjectReadiness(sub, s, ne?.key === "mid2" ? "mid2" : "mid1") }));
  const shown = examOn ? items.filter((b) => !["coding", "cs50", "build", "opensource", "research", "project", "career"].includes(b.area)) : items;
  const work = shown.filter(isWork); const other = shown.filter((b) => !isWork(b) && b.area !== "note");
  const notes = shown.filter((b) => b.area === "note");
  const firstB = rec.recs[0] ? items.find((b) => b.id === rec.recs[0].id) : undefined;
  const firstL = firstB && firstB.area === "academics" && firstB.subject && firstB.subject !== "backlog" ? lessonOn(firstB.subject, firstB.origin || firstB.date, firstB.text) : undefined;

  return (
    <div className="hq-root">
      <div className="hq-page">
        <HqTabs />
        <header className="s2-greet">
          <div>
            <p className="s2-greet-k">{preview ? `Semester 2 starts ${fmtDay(date)} · preview` : `${fmtDay(date, { weekday: "long", day: "numeric", month: "long" })}${week ? ` · Week ${week.n}` : ""}`}</p>
            <h1 className="s2-greet-h">{preview ? "Your first day, ready" : `${hello}, Huriya`}</h1>
            {week ? <p className="s2-greet-sub">{week.summary}</p> : null}
          </div>
          {week && !preview ? <span className="s2-sticker s2-sticker-pink">{week.type}</span> : null}
        </header>
        <section className="s2-bento" aria-label="Today at a glance">
          <div className={`s2-tile s2-tile-first a-${rec.recs[0]?.area ?? "rest"}`}>
            <span className="s2-sticker s2-sticker-ink">{rec.rest ? "Today" : rec.recs[0] ? "Do this first" : "Today"}</span>
            <p className="s2-first-t">{rec.rest ? "A free day. Enjoy it." : rec.recs[0] ? rec.recs[0].title : "Everything planned is done."}</p>
            {rec.recs[0] && !rec.rest ? <p className="s2-first-why">{rec.recs[0].reason}{rec.recs[0].minutes ? ` · ${rec.recs[0].minutes} min` : ""}</p> : null}
            {rec.recs[0] && !rec.rest ? <div className="s2-up-act">{firstL ? <Link className="hq-btn s2-up-btn" href={`/learn/${firstL.course.key}/${firstL.lesson.id}`}>Open lesson →</Link> : null}<RecAction r={rec.recs[0]} big={!firstL} /></div> : null}
          </div>
          <div className="s2-tile s2-tile-ring">
            <Ring pct={tot.planned ? (100 * tot.done) / tot.planned : rec.rest ? 100 : 0} size={112} stroke={12} label={rec.rest ? "Rest" : `${tot.done}/${tot.planned}`} sub={rec.rest ? "day off" : "blocks"} />
            <p className="s2-tile-k">{fmtMin(Math.max(0, tot.minutes - tot.doneMin))} left · {fmtMin(tot.doneMin)} done</p>
          </div>
          {ne ? <div className="s2-tile s2-tile-count"><p className="s2-big">{Math.max(0, diffDays(date, ne.start))}</p><p className="s2-tile-k">days to {ne.name.toLowerCase()}</p></div> : null}
          <div className="s2-tile s2-tile-code"><p className="s2-big">{ps.solved}<i>/80</i></p><p className="s2-tile-k">problems solved</p></div>
          {(() => { const nx = upcoming.find((u) => !u.done && u.id !== rec.recs[0]?.id?.slice(3)); return nx ? (
            <Link href="/hq/calendar" className="s2-tile s2-tile-next"><span className="s2-tile-k">Next on the calendar</span><p className="s2-next-t">{nx.title}</p><p className="s2-next-d">{diffDays(date, nx.date) === 0 ? "today" : diffDays(date, nx.date) === 1 ? "tomorrow" : `in ${diffDays(date, nx.date)} days`}</p></Link>) : (
            <div className="s2-tile s2-tile-next"><span className="s2-tile-k">Next on the calendar</span><p className="s2-next-t">Nothing in the next 6 weeks</p></div>); })()}
          <div className="s2-tile s2-tile-sem">
            <p className="s2-tile-k">Semester {semesterProgress(date)}% done</p>
            <div className="s2-weeks">{SEED.weeks.map((w) => <i key={w.n} className={(w.end < date ? "past" : w.start <= date ? "now" : "") + (/mid|final|exam/i.test(w.type) ? " exam" : "")} title={`Week ${w.n}`} />)}</div>
            {!s.minimum[date] && !rec.rest ? <button className="s2-min" onClick={() => { patch("minimum", (m) => ({ ...m, [date]: true })); say("Minimum day on. 20 minutes counts."); }}>Hard day? 20-minute minimum</button> : null}
          </div>
        </section>
        <RunningBar />

        {exam?.suggest && s.examMode === "auto" ? (
          <div className="hq-banner hq-banner-exam">
            <div><p className="hq-h3">{exam.inExam ? `${exam.exam.name} are on` : `${exam.exam.name} in ${exam.days} days. Time for exam mode?`}</p>
              <p className="hq-small hq-mute">Exam mode pauses coding, build, research and project work, and shows only exam preparation. You decide.</p></div>
            <div className="hq-row"><button className="hq-btn" onClick={() => { patch("examMode", () => "on"); say("Exam mode on"); }}>Turn on exam mode</button>
              <button className="hq-btn hq-btn-ghost" onClick={() => patch("examMode", () => "off")}>Not now</button></div>
          </div>
        ) : null}
        {examOn ? (
          <div className="hq-banner hq-banner-exam">
            <div><p className="hq-h3">Exam mode{ne ? ` · ${ne.name} ${diffDays(date, ne.start) > 0 ? `in ${diffDays(date, ne.start)} days` : "now"}` : ""}</p>
              <p className="hq-small hq-mute">Exam mode wins. Everything else stops, without guilt.</p></div>
            <button className="hq-btn hq-btn-ghost" onClick={() => patch("examMode", () => "auto")}>Turn off</button>
          </div>
        ) : null}
        {s.minimum[date] ? (
          <div className="hq-banner hq-banner-min">
            <div><p className="hq-h3">Minimum day</p><p className="hq-small hq-mute">20 minutes: five questions from memory, or one easy problem. It counts.</p></div>
            <button className="hq-btn hq-btn-ghost" onClick={() => patch("minimum", (m) => { const n = { ...m }; delete n[date]; return n; })}>Back to the full day</button>
          </div>
        ) : null}

        <div className="hq-grid hq-g2">
          <div>
            {!rec.rest ? (
              <section className="hq-sec">
                <div className="hq-sec-h"><h2 className="hq-h2">Then</h2><span className="hq-small hq-mute">Picked from deadlines, exams, weak units and your time</span></div>
                <div className="hq-panel hq-divide">
                  {rec.note ? <p className="hq-small" style={{ padding: "10px 16px", color: "var(--warn)" }}>{rec.note}</p> : null}
                  {rec.recs.length > 1 ? rec.recs.slice(1).map((r, i) => (
                    <div key={r.id} className={`hq-rec a-${r.area}`}>
                      <span className="hq-rec-n">{i + 2}</span>
                      <div><p className="hq-block-t">{r.title}</p><p className="hq-rec-why">{r.reason}{r.minutes ? ` · ${r.minutes} min` : ""}</p></div>
                      <div className="hq-block-actions"><RecAction r={r} /></div>
                    </div>
                  )) : <div className="hq-empty"><b>Nothing else urgent.</b>Finish the first one, then enjoy the rest of the day.</div>}
                </div>
              </section>
            ) : null}

            <section className="hq-sec">
              <div className="hq-sec-h"><h2 className="hq-h2">Today&apos;s plan</h2><span className="hq-small hq-mute">From your planner{examOn ? " · exam mode hides paused work" : ""}</span></div>
              <div className="hq-panel hq-divide">
                {work.map((b) => <BlockRow key={b.id} b={b} s={s} onMsg={say} />)}
                {other.map((b) => <div key={b.id} className={`hq-block a-${b.area}`}><span className="hq-block-rail" /><div><div className="hq-block-k"><span className="hq-chip hq-tint">{AREA_LABEL[b.area]}</span></div><p className="hq-block-t">{b.text}</p></div><span /></div>)}
                {notes.length ? <p className="hq-small hq-mute" style={{ padding: "10px 16px" }}>{notes.map((n) => n.text).join(" · ")}</p> : null}
                {!shown.length ? <div className="hq-empty"><b>Nothing planned today.</b>Add a task if you want one.</div> : null}
                <AddTask date={date} onDone={say} />
              </div>
            </section>

            {allMissed.length ? (
              <section className="hq-sec">
                <div className="hq-sec-h"><h2 className="hq-h2">Missed this week</h2><span className="hq-small hq-mute">Drop it, or move it to next week ({week ? carriedInto(week.n + 1, s) : 0}/2 used). Nothing piles onto tomorrow.</span></div>
                <div className="hq-panel hq-divide">
                  {allMissed.slice(0, 8).map((b) => (
                    <div key={b.id} className={`hq-block a-${b.area}`}>
                      <span className="hq-block-rail" />
                      <div><div className="hq-block-k"><span className="hq-chip hq-tint">{AREA_LABEL[b.area]}</span><span>{fmtDay(b.date)}</span></div><p className="hq-block-t">{b.text}</p></div>
                      <div className="hq-block-actions">
                        <button className="hq-btn hq-btn-ghost hq-btn-sm" onClick={() => say(carryToNextWeek(b, s) ?? "Moved to next week")}>Next week</button>
                        <button className="hq-btn hq-btn-quiet hq-btn-sm" onClick={() => setTask(b.id, { status: "dropped" })}>Drop</button>
                        <button className="hq-btn hq-btn-quiet hq-btn-sm" onClick={() => completeBlock(b)}>I did it</button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            ) : null}
          </div>

          <div>
            <section className="hq-sec">
              <div className="hq-sec-h"><h2 className="hq-h2">Coming up</h2><Link href="/hq/calendar" className="hq-small hq-mute">Calendar →</Link></div>
              <div className="hq-panel hq-divide">
                {upcoming.length ? upcoming.map((u) => (
                  <div key={u.id} className={`hq-spread a-${u.area}`} style={{ padding: "10px 16px", opacity: u.done ? 0.5 : 1 }}>
                    <div className="hq-row" style={{ gap: 10, flexWrap: "nowrap" }}><span className="hq-dot" style={{ background: "var(--c)" }} /><span style={{ textDecoration: u.done ? "line-through" : "none" }}>{u.title}</span></div>
                    <span className="hq-small hq-mute hq-num" style={{ whiteSpace: "nowrap" }}>{diffDays(date, u.date) === 0 ? "today" : `${diffDays(date, u.date)} d`}</span>
                  </div>
                )) : <div className="hq-empty">Nothing in the next 6 weeks.</div>}
              </div>
            </section>

            {week ? (
              <section className="hq-sec">
                <div className="hq-sec-h"><h2 className="hq-h2">This week</h2><span className="hq-small hq-mute">{week.hours ? `about ${week.hours} h planned` : week.type}</span></div>
                <div className="hq-panel hq-pad" style={{ display: "grid", gap: 12 }}>
                  {weekProblems.length && !examOn ? <div><p className="hq-small hq-spread"><span>Problems this week</span><span className="hq-num">{weekSolved}/{weekProblems.length}</span></p><Bar pct={(100 * weekSolved) / weekProblems.length} cls="a-coding" /></div> : null}
                  {readiness.map(({ sub, r }) => (
                    <div key={sub.key} className={`s-${sub.color}`}>
                      <p className="hq-small hq-spread"><Link href={`/hq/academics/${sub.key}`}>{sub.short}</Link><span className="hq-num hq-mute">{r.pct}% ready for {ne?.key === "mid2" ? "Mid 2" : "Mid 1"}</span></p>
                      <Bar pct={r.pct} />
                    </div>
                  ))}
                </div>
              </section>
            ) : null}

            <section className="hq-sec">
              <div className="hq-sec-h"><h2 className="hq-h2">One line about today</h2></div>
              <div className="hq-panel hq-pad">
                <Reflection date={date} value={s.reflections[date] ?? ""} />
              </div>
            </section>
          </div>
        </div>
      </div>
      {toast}
    </div>
  );
}

function RecAction({ r, big = false }: { r: ReturnType<typeof recommend>["recs"][number]; big?: boolean }) {
  const s = useHq(); const c = "hq-btn" + (big ? " s2-up-btn" : " hq-btn-sm");
  if (r.kind === "deadline") return <button className={c + (big ? "" : " hq-btn-ghost")} onClick={() => patch("deadlinesDone", (d) => ({ ...d, [r.id.slice(3)]: true }))}>Mark done</button>;
  if (r.kind === "redo") return <Link className={c + (big ? "" : " hq-btn-ghost")} href="/hq/coding">Open</Link>;
  if (r.kind === "test") return <Link className={c + (big ? "" : " hq-btn-ghost")} href={`/hq/academics/${r.subject}`}>Open</Link>;
  if (s.running) return null;
  return <button className={c} onClick={() => startSession(r.title, r.area, r.kind === "block" ? r.id : undefined)}>▶ Start</button>;
}

function addOne(d: string) { const x = new Date(d + "T00:00:00"); x.setDate(x.getDate() + 1); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`; }

function Reflection({ date, value }: { date: string; value: string }) {
  const [v, setV] = React.useState(value);
  const [saved, setSaved] = React.useState(false);
  React.useEffect(() => setV(value), [value]);
  return (
    <>
      <textarea className="hq-textarea" placeholder="What went well, what got in the way?" value={v} onChange={(e) => { setV(e.target.value); setSaved(false); }}
        onBlur={() => { updateHq((s) => ({ ...s, reflections: { ...s.reflections, [date]: v } })); setSaved(true); }} />
      <p className="hq-tiny hq-mute" style={{ marginTop: 6 }}>{saved ? "Saved" : "Saves when you click away"}</p>
    </>
  );
}
