"use client";

import * as React from "react";
import { SEED } from "@/lib/hq/seed";
import { diffDays, fmtDay, todayIso } from "@/lib/hq/logic";
import { Growth, Paper, PullRequest, ResearchQ, patch, uid, useHq } from "@/lib/hq/store";
import { Bar, HqTabs, useMounted, useToast } from "@/components/hq/ui";
import { RunningBar } from "@/components/hq/session";

type Sec = "build" | "project" | "research" | "career";
const SECS: [Sec, string][] = [["build", "CS50 and open source"], ["project", "Project"], ["research", "Research"], ["career", "Career"]];

/** Planner blocks for an area, with their dates, in order. */
function plannerBlocks(test: (text: string, area: string) => boolean) {
  const out: { id: string; date: string; text: string }[] = [];
  for (const w of SEED.weeks) for (const d of w.days) for (const b of d.blocks) if (test(b.text, b.area)) out.push({ id: b.id, date: d.date, text: b.text });
  return out;
}
const g = (fn: (x: Growth) => Growth) => patch("growth", fn);

export default function HqGrowth() {
  const mounted = useMounted(); const s = useHq(); const [toast, say] = useToast();
  const [sec, setSec] = React.useState<Sec>("build");
  React.useEffect(() => { const h = location.hash.slice(1) as Sec; if (SECS.some(([k]) => k === h)) setSec(h); }, []);
  if (!mounted) return <div className="hq-root"><div className="hq-page" /></div>;
  const go = (k: Sec) => { setSec(k); try { history.replaceState(null, "", "#" + k); } catch { /* ignore */ } };
  return (
    <div className="hq-root">
      <div className="hq-page">
        <HqTabs />
        <header className="hq-head">
          <div><p className="hq-eyebrow">Outside the syllabus · paused in exam mode</p><h1 className="hq-h1">Growth</h1>
            <p className="hq-sub">Each piece counts only when there is proof: a merged pull request, a paper in five lines, a test passed alone.</p></div>
        </header>
        <RunningBar />
        <div className="hq-seg hq-sec" role="tablist">
          {SECS.map(([k, l]) => <button key={k} role="tab" aria-selected={sec === k} className={"hq-seg-b" + (sec === k ? " is-on" : "")} onClick={() => go(k)}>{l}</button>)}
        </div>
        {sec === "build" && <Build s={s.growth} say={say} />}
        {sec === "project" && <Project s={s.growth} say={say} />}
        {sec === "research" && <Research s={s.growth} say={say} />}
        {sec === "career" && <Career s={s.growth} say={say} />}
      </div>
      {toast}
    </div>
  );
}

/* ---------- CS50 and open source ---------- */
const CS50 = [
  { w: "6", name: "Python", why: "The language of your 80 problems and of CARE's backend." },
  { w: "7", name: "SQL", why: "Tables and queries: your main project's database." },
  { w: "9", name: "Flask", why: "A small web backend, before Django and CARE." },
];
const PR_STEPS: PullRequest["status"][] = ["idea", "working", "sent", "changes", "merged", "closed"];
const PR_LABEL: Record<PullRequest["status"], string> = { idea: "Picked an issue", working: "Working", sent: "Sent", changes: "Review to answer", merged: "Merged", closed: "Closed" };

function Build({ s, say }: { s: Growth; say: (m: string) => void }) {
  const today = todayIso(); const tasks = useHq().tasks;
  const cs = plannerBlocks((t, a) => a === "cs50" || /CS50 Week/.test(t));
  const care = plannerBlocks((t) => /^CARE\.|^GSoC|^C4GT/.test(t));
  const merged = s.prs.filter((p) => p.status === "merged").length;
  const sent = s.prs.filter((p) => ["sent", "changes", "merged"].includes(p.status)).length;
  const [f, setF] = React.useState({ repo: "ohcnetwork/care", title: "", url: "" });
  return (
    <>
      <section className="hq-sec">
        <div className="hq-sec-h"><h2 className="hq-h2">CS50: the three weeks your planner uses</h2><span className="hq-small hq-mute">A week is done when its problems pass check50, not when the lecture ends.</span></div>
        <div className="hq-grid" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))" }}>
          {CS50.map((c) => {
            const st = s.cs50[c.w] ?? {}; const blocks = cs.filter((b) => b.text.includes(`Week ${c.w}`) || (c.w === "9" && /Flask/.test(b.text)));
            const done = (st.lecture ? 1 : 0) + (st.problems ? 1 : 0);
            return (
              <div key={c.w} className="hq-panel hq-pad a-cs50">
                <p className="hq-eyebrow">Week {c.w}</p><p className="hq-h3">{c.name}</p>
                <p className="hq-small hq-mute" style={{ margin: "4px 0 10px" }}>{c.why}</p>
                <Bar pct={done * 50} />
                <label className="hq-row" style={{ marginTop: 10 }}><input type="checkbox" className="hq-check" checked={!!st.lecture} onChange={(e) => g((x) => ({ ...x, cs50: { ...x.cs50, [c.w]: { ...st, lecture: e.target.checked } } }))} />Lecture watched, notes in my words</label>
                <label className="hq-row"><input type="checkbox" className="hq-check" checked={!!st.problems} onChange={(e) => { g((x) => ({ ...x, cs50: { ...x.cs50, [c.w]: { ...st, problems: e.target.checked } } })); if (e.target.checked) say(`Week ${c.w} done ✓`); }} />Problems pass check50</label>
                {blocks.length ? <p className="hq-tiny hq-mute" style={{ marginTop: 8 }}>Planned {blocks.map((b) => fmtDay(b.date, { day: "numeric", month: "short" })).filter((v, i, a) => a.indexOf(v) === i).join(", ")}</p> : null}
              </div>
            );
          })}
        </div>
      </section>

      <section className="hq-sec">
        <div className="hq-sec-h"><h2 className="hq-h2">Pull requests</h2><span className="hq-small hq-mute">{sent} sent · {merged} merged · GSoC wants 2 before 30 March</span></div>
        <div className="hq-panel">
          {s.prs.length === 0 ? <p className="hq-pad hq-small hq-mute">No pull requests yet. Your first one is planned for February: pick a “good first issue” on CARE and comment on it.</p> : (
            <div className="hq-divide">{s.prs.map((p) => (
              <div key={p.id} className="hq-pad" style={{ display: "grid", gap: 8 }}>
                <div className="hq-spread"><div className="min-w-0"><p style={{ fontWeight: 600 }}>{p.url ? <a href={p.url} target="_blank" rel="noreferrer">{p.title} ↗</a> : p.title}</p><p className="hq-tiny hq-mute">{p.repo}{p.date ? ` · ${fmtDay(p.date)}` : ""}</p></div>
                  <select className="hq-select" style={{ width: 170 }} value={p.status} aria-label="Status" onChange={(e) => { const v = e.target.value as PullRequest["status"]; g((x) => ({ ...x, prs: x.prs.map((q) => (q.id === p.id ? { ...q, status: v, date: v === "sent" || v === "merged" ? today : q.date } : q)) })); if (v === "merged") say("Merged! Added to your wins"); if (v === "merged") g((x) => ({ ...x, wins: [...x.wins, { id: uid("win"), date: today, text: `Pull request merged: ${p.title} (${p.repo})`, proof: p.url }] })); }}>
                    {PR_STEPS.map((k) => <option key={k} value={k}>{PR_LABEL[k]}</option>)}</select></div>
                {p.status === "changes" || p.review ? <input className="hq-input" placeholder="What the reviewer asked, and what you changed" defaultValue={p.review ?? ""} onBlur={(e) => g((x) => ({ ...x, prs: x.prs.map((q) => (q.id === p.id ? { ...q, review: e.target.value } : q)) }))} /> : null}
              </div>))}</div>
          )}
          <form className="hq-pad hq-row" style={{ borderTop: "1px solid var(--line)", flexWrap: "wrap" }} onSubmit={(e) => { e.preventDefault(); if (!f.title.trim()) return; g((x) => ({ ...x, prs: [...x.prs, { id: uid("pr"), repo: f.repo.trim(), title: f.title.trim(), url: f.url.trim() || undefined, status: "idea" }] })); setF({ ...f, title: "", url: "" }); say("Added"); }}>
            <input className="hq-input" style={{ flex: "1 1 160px" }} value={f.repo} onChange={(e) => setF({ ...f, repo: e.target.value })} aria-label="Repository" />
            <input className="hq-input" style={{ flex: "2 1 220px" }} placeholder="Issue or pull request title" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />
            <input className="hq-input" style={{ flex: "2 1 220px" }} placeholder="Link (optional)" value={f.url} onChange={(e) => setF({ ...f, url: e.target.value })} />
            <button className="hq-btn hq-btn-sm">Add</button>
          </form>
        </div>
      </section>

      <section className="hq-sec">
        <div className="hq-sec-h"><h2 className="hq-h2">The open-source path in your planner</h2><span className="hq-small hq-mute">Tick these from Today or the Calendar</span></div>
        <div className="hq-panel hq-divide">{care.map((b) => {
          const done = tasks[b.id]?.status === "done"; const past = b.date < today;
          return <div key={b.id} className="hq-spread" style={{ padding: "8px 16px", opacity: done ? 0.6 : 1 }}><span className="hq-small">{done ? "✓ " : ""}{b.text}</span><span className="hq-tiny" style={{ color: !done && past ? "var(--warn)" : "var(--mute)", whiteSpace: "nowrap" }}>{fmtDay(b.date, { day: "numeric", month: "short" })}</span></div>;
        })}</div>
      </section>
    </>
  );
}

/* ---------- Project ---------- */
function Project({ s, say }: { s: Growth; say: (m: string) => void }) {
  const Q = SEED.projectQuestions; const ideas = [...SEED.projectIdeas, ...s.extraIdeas];
  const total = (n: string) => (s.ideaScores[n] ?? []).reduce((a, b) => a + (b ?? 0), 0);
  const best = [...ideas].sort((a, b) => total(b) - total(a))[0];
  const decide = SEED.deadlines.find((d) => /project/i.test(d.title) && /decision|choose/i.test(d.title));
  const steps = plannerBlocks((t) => /^Main project/.test(t));
  const doneSteps = steps.filter((b) => s.milestones[b.id]).length;
  const [idea, setIdea] = React.useState(""); const [log, setLog] = React.useState({ kind: "decision" as const, text: "", why: "" });
  const setScore = (n: string, i: number, v: number) => g((x) => { const arr = [...(x.ideaScores[n] ?? [])]; arr[i] = v; return { ...x, ideaScores: { ...x.ideaScores, [n]: arr } }; });
  return (
    <>
      <section className="hq-sec">
        <div className="hq-sec-h"><h2 className="hq-h2">Choosing the main project</h2><span className="hq-small hq-mute">{decide ? `Decision day ${fmtDay(decide.date)}. ` : ""}Score each idea: 0 no, 1 maybe, 2 yes.</span></div>
        <div className="hq-panel"><div className="hq-table-wrap"><table className="hq-table">
          <thead><tr><th>Idea</th>{Q.map((q, i) => <th key={i} className="hq-cell-c" title={q} style={{ maxWidth: 120, whiteSpace: "normal", fontWeight: 500 }}>{q}</th>)}<th className="hq-cell-r">Total</th></tr></thead>
          <tbody>{ideas.map((n) => (
            <tr key={n}><td style={{ fontWeight: 600 }}>{n}{s.mainProject === n ? <span className="hq-chip" style={{ marginLeft: 6, background: "var(--ok-soft)", color: "var(--ok)" }}>Chosen</span> : null}</td>
              {Q.map((q, i) => <td key={i} className="hq-cell-c"><select className="hq-select" style={{ width: 58 }} aria-label={`${n}: ${q}`} value={s.ideaScores[n]?.[i] ?? ""} onChange={(e) => setScore(n, i, Number(e.target.value))}><option value="">–</option><option value="0">0</option><option value="1">1</option><option value="2">2</option></select></td>)}
              <td className="hq-cell-r hq-num" style={{ fontWeight: 700 }}>{total(n)}/10</td></tr>))}</tbody>
        </table></div>
          <div className="hq-pad hq-spread" style={{ borderTop: "1px solid var(--line)", flexWrap: "wrap", gap: 10 }}>
            <form className="hq-row" onSubmit={(e) => { e.preventDefault(); const v = idea.trim(); if (!v || ideas.includes(v)) return; g((x) => ({ ...x, extraIdeas: [...x.extraIdeas, v] })); setIdea(""); }}>
              <input className="hq-input" placeholder="Add a new idea" value={idea} onChange={(e) => setIdea(e.target.value)} /><button className="hq-btn hq-btn-ghost hq-btn-sm">Add</button></form>
            {best && total(best) > 0 && s.mainProject !== best ? <button className="hq-btn hq-btn-sm" onClick={() => { g((x) => ({ ...x, mainProject: best, projectLog: [...x.projectLog, { id: uid("log"), date: todayIso(), kind: "decision", text: `Chose ${best} as the main project`, why: `Scored ${total(best)}/10` }] })); say(`${best} is the main project`); }}>Choose {best} ({total(best)}/10)</button> : null}
          </div></div>
      </section>

      <section className="hq-sec">
        <div className="hq-sec-h"><h2 className="hq-h2">{s.mainProject ? `${s.mainProject}: build steps` : "Build steps (after decision day)"}</h2><span className="hq-small hq-mute">{doneSteps}/{steps.length} done · first version: 4 screens at most</span></div>
        <div className="hq-panel hq-divide">{steps.map((b) => (
          <label key={b.id} className="hq-spread" style={{ padding: "8px 16px", cursor: "pointer" }}>
            <span className="hq-row"><input type="checkbox" className="hq-check" checked={!!s.milestones[b.id]} onChange={(e) => g((x) => ({ ...x, milestones: { ...x.milestones, [b.id]: e.target.checked } }))} /><span className="hq-small">{b.text.replace(/^Main project\.\s*/, "")}</span></span>
            <span className="hq-tiny hq-mute">{fmtDay(b.date, { day: "numeric", month: "short" })}</span></label>))}</div>
      </section>

      <section className="hq-sec">
        <div className="hq-sec-h"><h2 className="hq-h2">Project journal</h2><span className="hq-small hq-mute">Write down decisions with their reason. You will need these for interviews and your report.</span></div>
        <div className="hq-panel">
          <form className="hq-pad" style={{ display: "grid", gap: 8 }} onSubmit={(e) => { e.preventDefault(); if (!log.text.trim()) return; g((x) => ({ ...x, projectLog: [{ id: uid("log"), date: todayIso(), kind: log.kind, text: log.text.trim(), why: log.why.trim() || undefined }, ...x.projectLog] })); setLog({ ...log, text: "", why: "" }); }}>
            <div className="hq-row" style={{ flexWrap: "wrap" }}>
              <select className="hq-select" style={{ width: 130 }} value={log.kind} onChange={(e) => setLog({ ...log, kind: e.target.value as "decision" })} aria-label="Type"><option value="decision">Decision</option><option value="progress">Progress</option><option value="problem">Problem</option></select>
              <input className="hq-input" style={{ flex: "2 1 240px" }} placeholder={log.kind === "decision" ? "What did you decide? e.g. Use SQLite, not Firebase" : log.kind === "problem" ? "What broke or blocked you?" : "What works now?"} value={log.text} onChange={(e) => setLog({ ...log, text: e.target.value })} />
              <input className="hq-input" style={{ flex: "2 1 200px" }} placeholder="Why? (optional)" value={log.why} onChange={(e) => setLog({ ...log, why: e.target.value })} />
              <button className="hq-btn hq-btn-sm">Save</button></div>
          </form>
          {s.projectLog.length ? <div className="hq-divide" style={{ borderTop: "1px solid var(--line)" }}>{s.projectLog.map((l) => (
            <div key={l.id} className="hq-pad hq-spread"><div className="min-w-0"><p className="hq-small"><span className="hq-chip" style={{ marginRight: 6 }}>{l.kind}</span>{l.text}</p>{l.why ? <p className="hq-tiny hq-mute" style={{ marginTop: 4 }}>Why: {l.why}</p> : null}</div>
              <span className="hq-row"><span className="hq-tiny hq-mute">{fmtDay(l.date, { day: "numeric", month: "short" })}</span><button className="hq-btn hq-btn-quiet hq-btn-sm" aria-label="Delete" onClick={() => g((x) => ({ ...x, projectLog: x.projectLog.filter((y) => y.id !== l.id) }))}>×</button></span></div>))}</div> : null}
        </div>
      </section>
    </>
  );
}

/* ---------- Research ---------- */
const FIVE: [keyof Paper, string][] = [["problem", "Problem"], ["method", "Method"], ["data", "Data"], ["result", "Result"], ["doubt", "One doubt"]];
const QSTAT: ResearchQ["status"][] = ["idea", "shortlist", "chosen", "dropped"];
function Research({ s, say }: { s: Growth; say: (m: string) => void }) {
  const [t, setT] = React.useState(""); const [q, setQ] = React.useState("");
  const full = (p: Paper) => FIVE.every(([k]) => (p[k] as string | undefined)?.trim());
  const setP = (id: string, v: Partial<Paper>) => g((x) => ({ ...x, papers: x.papers.map((p) => (p.id === id ? { ...p, ...v } : p)) }));
  const setQn = (id: string, v: Partial<ResearchQ>) => g((x) => ({ ...x, questions: x.questions.map((p) => (p.id === id ? { ...p, ...v } : p)) }));
  return (
    <>
      <section className="hq-sec">
        <div className="hq-sec-h"><h2 className="hq-h2">Papers in five lines</h2><span className="hq-small hq-mute">{s.papers.filter(full).length} of 4 planned by April. A paper counts when all five lines are filled from memory.</span></div>
        <div className="hq-grid" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(300px,1fr))" }}>
          {s.papers.map((p) => (
            <div key={p.id} className="hq-panel hq-pad a-research" style={{ display: "grid", gap: 8, alignContent: "start" }}>
              <div className="hq-spread"><p className="hq-h3" style={{ minWidth: 0 }}>{p.url ? <a href={p.url} target="_blank" rel="noreferrer">{p.title} ↗</a> : p.title}</p>
                {full(p) ? <span className="hq-chip" style={{ background: "var(--ok-soft)", color: "var(--ok)" }}>Done</span> : <button className="hq-btn hq-btn-quiet hq-btn-sm" aria-label="Delete" onClick={() => g((x) => ({ ...x, papers: x.papers.filter((y) => y.id !== p.id) }))}>×</button>}</div>
              {FIVE.map(([k, l]) => <label key={k} className="hq-field" style={{ margin: 0 }}><span>{l}</span><input className="hq-input" defaultValue={(p[k] as string) ?? ""} onBlur={(e) => setP(p.id, { [k]: e.target.value })} /></label>)}
            </div>))}
          <form className="hq-panel hq-pad" style={{ display: "grid", gap: 8, alignContent: "start", borderStyle: "dashed" }} onSubmit={(e) => { e.preventDefault(); if (!t.trim()) return; g((x) => ({ ...x, papers: [...x.papers, { id: uid("pap"), title: t.trim(), date: todayIso() }] })); setT(""); say("Added. Read it, close it, then fill the five lines"); }}>
            <p className="hq-h3">Add a paper</p><input className="hq-input" placeholder="Title" value={t} onChange={(e) => setT(e.target.value)} /><button className="hq-btn hq-btn-sm" style={{ justifySelf: "start" }}>Add</button>
            <p className="hq-tiny hq-mute">Start with Keshav's “How to Read a Paper”: first pass is title, abstract, headings and conclusion only.</p>
          </form>
        </div>
      </section>

      <section className="hq-sec">
        <div className="hq-sec-h"><h2 className="hq-h2">Question board</h2><span className="hq-small hq-mute">After paper 4: list 3 questions, show them to your professor, choose one.</span></div>
        <div className="hq-grid" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))" }}>
          {QSTAT.map((st) => (
            <div key={st} className="hq-panel hq-pad" style={{ alignContent: "start", display: "grid", gap: 8, opacity: st === "dropped" ? 0.75 : 1 }}>
              <p className="hq-eyebrow">{st === "idea" ? "Ideas" : st === "shortlist" ? "Shortlist (show professor)" : st === "chosen" ? "Chosen" : "Dropped"}</p>
              {s.questions.filter((x) => x.status === st).map((x) => (
                <div key={x.id} style={{ border: "1px solid var(--line)", borderRadius: 10, padding: 10, display: "grid", gap: 6 }}>
                  <p className="hq-small" style={{ fontWeight: 600 }}>{x.q}</p>
                  {st === "chosen" ? (["why", "data", "check"] as const).map((k) => <input key={k} className="hq-input" placeholder={k === "why" ? "Why it matters" : k === "data" ? "What data" : "How you will check it"} defaultValue={x[k] ?? ""} onBlur={(e) => setQn(x.id, { [k]: e.target.value })} />) : null}
                  <select className="hq-select" value={x.status} aria-label="Move to" onChange={(e) => setQn(x.id, { status: e.target.value as ResearchQ["status"] })}>{QSTAT.map((k) => <option key={k} value={k}>{k === "idea" ? "Idea" : k === "shortlist" ? "Shortlist" : k === "chosen" ? "Chosen" : "Dropped"}</option>)}</select>
                </div>))}
              {st === "idea" ? <form onSubmit={(e) => { e.preventDefault(); if (!q.trim()) return; g((x) => ({ ...x, questions: [...x.questions, { id: uid("rq"), q: q.trim(), status: "idea" }] })); setQ(""); }}><input className="hq-input" placeholder="A question you could work on" value={q} onChange={(e) => setQ(e.target.value)} /></form> : null}
            </div>))}
        </div>
      </section>
    </>
  );
}

/* ---------- Career ---------- */
function Career({ s, say }: { s: Growth; say: (m: string) => void }) {
  const today = todayIso(); const [w, setW] = React.useState({ text: "", proof: "" });
  const passed = SEED.skills.filter((k) => s.skills[k.name]?.passed).length;
  const opps = [...SEED.opportunities].sort((a, b) => (a.opens ?? "9").localeCompare(b.opens ?? "9"));
  return (
    <>
      <section className="hq-sec">
        <div className="hq-sec-h"><h2 className="hq-h2">Opportunities</h2><span className="hq-small hq-mute">Sorted by when they open. Dates are from last year; check each site.</span></div>
        <div className="hq-panel"><div className="hq-table-wrap"><table className="hq-table">
          <thead><tr><th>Program</th><th>Opens</th><th>Who</th><th>What they check</th><th>Pay</th><th>Status</th></tr></thead>
          <tbody>{opps.map((o) => {
            const st = s.opps[o.name] ?? {}; const d = o.opens ? diffDays(today, o.opens) : null; const closed = o.closes && o.closes < today;
            return (
              <tr key={o.name} style={{ opacity: closed && !st.status ? 0.55 : 1 }}>
                <td style={{ fontWeight: 600 }}>{o.name}{o.note ? <p className="hq-tiny hq-mute" style={{ fontWeight: 400 }}>{o.note}</p> : null}</td>
                <td className="hq-small" style={{ whiteSpace: "nowrap" }}>{o.opens ? fmtDay(o.opens, { day: "numeric", month: "short", year: "2-digit" }) : "–"}{d !== null && d > 0 && d <= 45 ? <p className="hq-tiny" style={{ color: "var(--warn)" }}>in {d} days</p> : null}{o.closes ? <p className="hq-tiny hq-mute">closes {fmtDay(o.closes, { day: "numeric", month: "short" })}</p> : null}</td>
                <td className="hq-small hq-mute">{o.who}</td><td className="hq-small hq-mute">{o.checks}</td><td className="hq-small">{o.pay}</td>
                <td><select className="hq-select" style={{ width: 120 }} aria-label={`${o.name} status`} value={st.status ?? ""} onChange={(e) => g((x) => ({ ...x, opps: { ...x.opps, [o.name]: { ...st, status: (e.target.value || undefined) as "watching" } } }))}><option value="">–</option><option value="watching">Watching</option><option value="applying">Applying</option><option value="sent">Sent</option><option value="result">Result in</option></select></td>
              </tr>);
          })}</tbody></table></div></div>
      </section>

      <section className="hq-sec">
        <div className="hq-sec-h"><h2 className="hq-h2">Skills, proved alone</h2><span className="hq-small hq-mute">{passed}/{SEED.skills.length} passed. Tick only when you pass the test with no notes and no AI.</span></div>
        <div className="hq-panel hq-divide">{SEED.skills.map((k) => {
          const st = s.skills[k.name] ?? {}; const late = !st.passed && k.by < today;
          return (
            <div key={k.name} className="hq-pad hq-spread" style={{ flexWrap: "wrap", gap: 10 }}>
              <div className="min-w-0" style={{ flex: "1 1 260px" }}><p style={{ fontWeight: 600 }}>{st.passed ? "✓ " : ""}{k.name}</p><p className="hq-small hq-mute">Test: {k.test}</p></div>
              <span className="hq-tiny" style={{ color: late ? "var(--warn)" : "var(--mute)" }}>by {fmtDay(k.by, { day: "numeric", month: "short", year: "2-digit" })}</span>
              <span className="hq-row">
                <button className="hq-btn hq-btn-ghost hq-btn-sm" onClick={() => g((x) => ({ ...x, skills: { ...x.skills, [k.name]: { ...st, tries: (st.tries ?? 0) + 1 } } }))}>Tried{st.tries ? ` (${st.tries})` : ""}</button>
                <button className={"hq-btn hq-btn-sm" + (st.passed ? "" : " hq-btn-ghost")} onClick={() => { const on = !st.passed; g((x) => ({ ...x, skills: { ...x.skills, [k.name]: { ...st, passed: on ? today : undefined } }, wins: on ? [...x.wins, { id: uid("win"), date: today, text: `Passed: ${k.name} (${k.test})` }] : x.wins })); if (on) say("Passed ✓ Added to your wins"); }}>{st.passed ? `Passed ${fmtDay(st.passed, { day: "numeric", month: "short" })}` : "Passed"}</button>
              </span>
            </div>);
        })}</div>
      </section>

      <section className="hq-sec">
        <div className="hq-sec-h"><h2 className="hq-h2">Wins for the resume</h2><span className="hq-small hq-mute">Only things you can show. Merged pull requests and passed tests are added for you.</span></div>
        <div className="hq-panel">
          <form className="hq-pad hq-row" style={{ flexWrap: "wrap" }} onSubmit={(e) => { e.preventDefault(); if (!w.text.trim()) return; g((x) => ({ ...x, wins: [...x.wins, { id: uid("win"), date: today, text: w.text.trim(), proof: w.proof.trim() || undefined }] })); setW({ text: "", proof: "" }); }}>
            <input className="hq-input" style={{ flex: "3 1 260px" }} placeholder="e.g. Mid 1: 28/30 in Maths" value={w.text} onChange={(e) => setW({ ...w, text: e.target.value })} />
            <input className="hq-input" style={{ flex: "2 1 180px" }} placeholder="Proof link (optional)" value={w.proof} onChange={(e) => setW({ ...w, proof: e.target.value })} />
            <button className="hq-btn hq-btn-sm">Add</button></form>
          {s.wins.length ? <div className="hq-divide" style={{ borderTop: "1px solid var(--line)" }}>{[...s.wins].reverse().map((x) => (
            <div key={x.id} className="hq-spread" style={{ padding: "8px 16px" }}><span className="hq-small">{x.proof ? <a href={x.proof} target="_blank" rel="noreferrer">{x.text} ↗</a> : x.text}</span>
              <span className="hq-row"><span className="hq-tiny hq-mute">{fmtDay(x.date, { day: "numeric", month: "short" })}</span><button className="hq-btn hq-btn-quiet hq-btn-sm" aria-label="Delete" onClick={() => g((y) => ({ ...y, wins: y.wins.filter((z) => z.id !== x.id) }))}>×</button></span></div>))}</div> : null}
        </div>
      </section>
    </>
  );
}
