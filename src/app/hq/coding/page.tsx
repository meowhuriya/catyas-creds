"use client";

import * as React from "react";
import { PROBLEMS, Problem, SEED } from "@/lib/hq/seed";
import { addDays, fmtDay, plannedProblemsBy, problemStats, revisitDue, todayIso, weekOf } from "@/lib/hq/logic";
import { ProblemState, patch, useHq } from "@/lib/hq/store";
import { Bar, Drawer, HqTabs, NumIn, useMounted, useToast } from "@/components/hq/ui";
import { RunningBar, startSession } from "@/components/hq/session";

export default function HqCoding() {
  const mounted = useMounted(); const s = useHq(); const [toast, say] = useToast();
  const [topic, setTopic] = React.useState("All"); const [status, setStatus] = React.useState("All");
  const [open, setOpen] = React.useState<Problem | null>(null);
  if (!mounted) return <div className="hq-root"><div className="hq-page" /></div>;
  const today = todayIso(); const st = (n: number) => s.problems[String(n)] ?? ({} as ProblemState);
  const stats = problemStats(s); const due = revisitDue(s, today);
  const planned = plannedProblemsBy(today);
  const topics = Object.keys(stats.topics);
  const list = PROBLEMS.filter((p) => (topic === "All" || p.topic === topic) && (status === "All" || (status === "Solved" ? st(p.n).status === "solved" : status === "Not alone" ? st(p.n).status === "solved" && !st(p.n).alone : status === "To do" ? !st(p.n).status : st(p.n).status === "attempted")));
  const lv = (l: string) => PROBLEMS.filter((p) => p.level === l);
  // weekly chart: planned vs solved, cumulative by week
  const weeks = SEED.weeks.filter((w) => w.n <= 20);
  const solvedBy = (d: string) => PROBLEMS.filter((p) => st(p.n).status === "solved" && (st(p.n).date ?? "9") <= d).length;
  const W = 640, H = 150, pad = 24;
  const x = (i: number) => pad + (i * (W - 2 * pad)) / (weeks.length - 1); const y = (v: number) => H - pad - (v / 80) * (H - 2 * pad);
  const curW = weekOf(today)?.n ?? 0;

  return (
    <div className="hq-root">
      <div className="hq-page">
        <header className="hq-head">
          <div><p className="hq-eyebrow">The first 80 problems · in {SEED.semester.language} · LeetCode</p><h1 className="hq-h1">Coding</h1>
            <p className="hq-sub">Try alone for 30 minutes. Then read an answer, close it and write it yourself. Tick “Alone” only with no notes and no AI.</p></div>
        </header>
        <HqTabs />
        <RunningBar />

        <section className="hq-panel hq-pad hq-sec">
          <div className="hq-grid" style={{ gridTemplateColumns: "minmax(0,1fr) minmax(0,1.6fr)", gap: 24 }}>
            <div>
              <div className="hq-stats" style={{ marginTop: 0 }}>
                <div className="hq-stat"><b>{stats.solved}<span className="hq-mute">/80</span></b><span>solved</span></div>
                <div className="hq-stat"><b>{stats.alone}</b><span>alone</span></div>
                <div className="hq-stat"><b>{planned}</b><span>planned by today</span></div>
                <div className="hq-stat"><b>{due.length}</b><span>redos due</span></div>
              </div>
              <div style={{ display: "grid", gap: 8, marginTop: 14 }}>
                {topics.map((t) => { const v = stats.topics[t]; return (
                  <div key={t} className="a-coding"><p className="hq-tiny hq-spread"><span>{t}</span><span className="hq-num hq-mute">{v.solved}/{v.total}</span></p><Bar pct={(100 * v.solved) / v.total} /></div>); })}
              </div>
              <p className="hq-tiny hq-mute" style={{ marginTop: 10 }}>Levels: {["Easy", "Medium"].map((l) => `${lv(l).filter((p) => st(p.n).status === "solved").length}/${lv(l).length} ${l.toLowerCase()}`).join(" · ")}</p>
            </div>
            <div>
              <p className="hq-tiny hq-mute">Planned (dashed) and solved, week by week</p>
              <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={`${stats.solved} of 80 solved; ${planned} planned by today`}>
                {[0, 20, 40, 60, 80].map((v) => <g key={v}><line x1={pad} x2={W - pad} y1={y(v)} y2={y(v)} stroke="var(--line)" /><text x={2} y={y(v) + 4} fontSize="10" fill="var(--mute)">{v}</text></g>)}
                <polyline fill="none" stroke="var(--mute)" strokeDasharray="4 4" strokeWidth="1.5" points={weeks.map((w, i) => `${x(i)},${y(PROBLEMS.filter((p) => p.planned <= w.end).length)}`).join(" ")} />
                <polyline fill="none" stroke="var(--teal)" strokeWidth="2.5" points={weeks.filter((w) => w.n <= Math.max(1, curW)).map((w, i) => `${x(i)},${y(solvedBy(w.end))}`).join(" ")} />
                {weeks.map((w, i) => (w.n % 2 === 1 ? <text key={w.n} x={x(i)} y={H - 6} fontSize="10" textAnchor="middle" fill="var(--mute)">W{w.n}</text> : null))}
              </svg>
            </div>
          </div>
        </section>

        {due.length ? (
          <section className="hq-sec">
            <div className="hq-sec-h"><h2 className="hq-h2">Redo these</h2><span className="hq-small hq-mute">Solved with help a week ago. Do one in the first 10 minutes of a coding block, then tick Redo.</span></div>
            <div className="hq-panel hq-divide">{due.map((p) => (
              <div key={p.n} className="hq-spread" style={{ padding: "10px 16px" }}>
                <a href={p.url} target="_blank" rel="noreferrer">{p.title} <span className="hq-mute">({p.lc})</span></a>
                <div className="hq-row"><button className="hq-btn hq-btn-ghost hq-btn-sm" onClick={() => startSession(`Redo: ${p.title}`, "coding")}>▶ Start</button>
                  <button className="hq-btn hq-btn-sm" onClick={() => { patch("problems", (x) => ({ ...x, [p.n]: { ...x[p.n], redo: true } })); say("Redo ticked"); }}>Redo done</button></div>
              </div>))}</div>
          </section>
        ) : null}

        <section className="hq-sec">
          <div className="hq-sec-h">
            <h2 className="hq-h2">All 80</h2>
            <div className="hq-row">
              <select className="hq-select" style={{ width: 170 }} value={topic} onChange={(e) => setTopic(e.target.value)} aria-label="Topic"><option>All</option>{topics.map((t) => <option key={t}>{t}</option>)}</select>
              <select className="hq-select" style={{ width: 140 }} value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status">{["All", "To do", "Attempted", "Solved", "Not alone"].map((t) => <option key={t}>{t}</option>)}</select>
            </div>
          </div>
          <div className="hq-panel"><div className="hq-table-wrap"><table className="hq-table">
            <thead><tr><th>#</th><th>Planned</th><th>Problem</th><th>Level</th><th>Topic</th><th className="hq-cell-c">Status</th><th className="hq-cell-r">Min</th><th className="hq-cell-c">Alone</th><th className="hq-cell-c">Redo</th></tr></thead>
            <tbody>{list.map((p) => { const x = st(p.n); return (
              <tr key={p.n} onClick={() => setOpen(p)} style={{ cursor: "pointer" }}>
                <td className="hq-mute hq-num">{p.n}</td>
                <td className="hq-small hq-mute" style={{ whiteSpace: "nowrap" }}>{fmtDay(p.planned, { day: "numeric", month: "short" })}</td>
                <td><span style={{ fontWeight: 550 }}>{p.title}</span> <span className="hq-mute hq-small">({p.lc})</span>{p.test ? <span className="hq-chip" style={{ marginLeft: 6 }}>Test {p.test}</span> : null}</td>
                <td className="hq-small" style={{ color: p.level === "Easy" ? "var(--ok)" : "var(--warn)" }}>{p.level}</td>
                <td className="hq-small hq-mute">{p.topic}</td>
                <td className="hq-cell-c">{x.status === "solved" ? <span className="hq-chip" style={{ background: "var(--ok-soft)", color: "var(--ok)" }}>Solved</span> : x.status === "attempted" ? <span className="hq-chip" style={{ background: "var(--warn-soft)", color: "var(--warn)" }}>Tried</span> : <span className="hq-mute">–</span>}</td>
                <td className="hq-cell-r hq-num hq-small">{x.minutes ?? ""}</td>
                <td className="hq-cell-c">{x.alone ? "✓" : ""}</td><td className="hq-cell-c">{x.redo ? "✓" : ""}</td>
              </tr>); })}</tbody>
          </table></div></div>
        </section>
      </div>
      <Drawer open={!!open} onClose={() => setOpen(null)} title={open ? `${open.n}. ${open.title}` : ""}>{open ? <ProblemEditor p={open} say={say} /> : null}</Drawer>
      {toast}
    </div>
  );
}

function ProblemEditor({ p, say }: { p: Problem; say: (m: string) => void }) {
  const s = useHq(); const x = s.problems[String(p.n)] ?? {};
  const set = (v: Partial<ProblemState>) => patch("problems", (all) => {
    const cur = { ...all[p.n], ...v };
    // Planner: if Alone is empty, solve it again a week later.
    if (cur.status === "solved" && !cur.alone && !cur.revisit) cur.revisit = addDays(cur.date ?? todayIso(), 7);
    if (cur.alone) cur.revisit = undefined;
    return { ...all, [p.n]: cur };
  });
  const text = (k: keyof ProblemState, label: string, ph: string) => (
    <label className="hq-field"><span>{label}</span><textarea className="hq-textarea" placeholder={ph} defaultValue={(x[k] as string) ?? ""} onBlur={(e) => set({ [k]: e.target.value } as Partial<ProblemState>)} /></label>
  );
  const mk = (k: keyof NonNullable<ProblemState["mistake"]>, label: string, ph: string) => (
    <label className="hq-field"><span>{label}</span><textarea className="hq-textarea" style={{ minHeight: 52 }} placeholder={ph} defaultValue={x.mistake?.[k] ?? ""} onBlur={(e) => set({ mistake: { ...x.mistake, [k]: e.target.value } })} /></label>
  );
  return (
    <div>
      <p className="hq-small hq-mute" style={{ marginBottom: 10 }}>{p.level} · {p.topic} · planned {fmtDay(p.planned)}{p.test ? ` · Test ${p.test}: set 45 minutes` : ""}</p>
      <div className="hq-row" style={{ marginBottom: 14 }}>
        <a className="hq-btn" href={p.url} target="_blank" rel="noreferrer">Open on LeetCode ↗</a>
        <button className="hq-btn hq-btn-ghost" onClick={() => startSession(p.title, "coding")}>▶ Start timer</button>
      </div>
      <div className="hq-row" style={{ marginBottom: 12 }}>
        {(["attempted", "solved"] as const).map((v) => <button key={v} className={"hq-btn hq-btn-sm " + (x.status === v ? "" : "hq-btn-ghost")} onClick={() => { set({ status: v, date: x.date ?? todayIso(), attempts: Math.max(1, x.attempts ?? 0) }); say(v === "solved" ? "Solved ✓" : "Saved"); }}>{v === "solved" ? "Solved" : "Tried, not solved"}</button>)}
        {x.status ? <button className="hq-btn hq-btn-quiet hq-btn-sm" onClick={() => patch("problems", (all) => { const n = { ...all }; delete n[p.n]; return n; })}>Clear</button> : null}
      </div>
      <div className="hq-row">
        <label className="hq-field"><span>Date</span><input className="hq-input" type="date" value={x.date ?? ""} onChange={(e) => set({ date: e.target.value })} /></label>
        <label className="hq-field"><span>Minutes</span><NumIn value={x.minutes} label="Minutes" onSave={(v) => set({ minutes: v })} /></label>
        <label className="hq-field"><span>Attempts</span><NumIn value={x.attempts} label="Attempts" onSave={(v) => set({ attempts: v })} /></label>
      </div>
      <div className="hq-row" style={{ marginBottom: 12 }}>
        <label className="hq-row"><input type="checkbox" className="hq-check" checked={!!x.alone} onChange={(e) => set({ alone: e.target.checked })} />Alone: no notes, no AI</label>
        <label className="hq-row"><input type="checkbox" className="hq-check" checked={!!x.redo} onChange={(e) => set({ redo: e.target.checked })} />Redo done</label>
      </div>
      {x.revisit && !x.alone ? <p className="hq-small" style={{ color: "var(--warn)", margin: "-4px 0 12px" }}>Redo due {fmtDay(x.revisit)}</p> : null}
      {text("approach", "Approach", "The idea in 2 to 3 lines, with time and space")}
      <p className="hq-h3" style={{ margin: "16px 0 8px" }}>Mistake notebook</p>
      {mk("misunderstood", "What I misunderstood", "")}
      {mk("why", "Why my approach failed", "")}
      {mk("insight", "The correct insight", "")}
      {mk("recognise", "How I'll recognise this type again", "")}
      {text("notes", "Notes", "")}
    </div>
  );
}
