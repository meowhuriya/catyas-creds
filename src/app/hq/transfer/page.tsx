"use client";

import * as React from "react";
import { SEED } from "@/lib/hq/seed";
import { diffDays, fmtDay, todayIso } from "@/lib/hq/logic";
import { TransferState, patch, useHq } from "@/lib/hq/store";
import { Bar, HqTabs, useMounted, useToast } from "@/components/hq/ui";

const T = SEED.transfer;
const t = (fn: (x: TransferState) => TransferState) => patch("transfer", fn);
type Sec = "plan" | "colleges" | "papers" | "essay" | "final";
const SECS: [Sec, string][] = [["plan", "Plan and gate"], ["colleges", "Colleges"], ["papers", "Papers and aid"], ["essay", "Essay"], ["final", "Final check"]];

export default function HqTransfer() {
  const mounted = useMounted(); const s = useHq(); const [toast, say] = useToast();
  const [sec, setSec] = React.useState<Sec>("plan");
  React.useEffect(() => { const h = location.hash.slice(1) as Sec; if (SECS.some(([k]) => k === h)) setSec(h); }, []);
  if (!mounted) return <div className="hq-root"><div className="hq-page" /></div>;
  const x = s.transfer; const today = todayIso();
  const gateDays = diffDays(today, T.gate.date); const gateOk = T.gate.checks.filter((_, i) => x.gate[i]).length;
  const go = (k: Sec) => { setSec(k); try { history.replaceState(null, "", "#" + k); } catch { /* ignore */ } };
  return (
    <div className="hq-root">
      <div className="hq-page">
        <HqTabs />
        <header className="hq-head">
          <div><p className="hq-eyebrow">A bonus try · about one hour a month until September 2027</p><h1 className="hq-h1">US transfer</h1>
            <p className="hq-sub">{T.goal}</p></div>
        </header>
        <section className="hq-panel hq-pad hq-sec" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))", gap: 16 }}>
          <div><p className="hq-eyebrow">Go or no-go</p><p className="hq-h2" style={{ margin: "4px 0" }}>{x.decision ? (x.decision === "go" ? "Go ✓" : "No-go") : gateDays > 0 ? `${gateDays} days` : "Decide now"}</p><p className="hq-tiny hq-mute">{fmtDay(T.gate.date)} · {gateOk}/{T.gate.checks.length} checks true</p></div>
          <div><p className="hq-eyebrow">Colleges that replied</p><p className="hq-h2" style={{ margin: "4px 0" }}>{T.colleges.filter((c) => x.colleges[c.name]?.reply).length}/{T.colleges.length}</p><p className="hq-tiny hq-mute">July email goes to the top four</p></div>
          <div><p className="hq-eyebrow">Papers collected</p><p className="hq-h2" style={{ margin: "4px 0" }}>{[...T.papers, ...T.aid].filter(([n]) => x.papers[n]).length}/{T.papers.length + T.aid.length}</p><Bar pct={(100 * [...T.papers, ...T.aid].filter(([n]) => x.papers[n]).length) / (T.papers.length + T.aid.length)} /></div>
        </section>
        <div className="hq-seg hq-sec" role="tablist">{SECS.map(([k, l]) => <button key={k} role="tab" aria-selected={sec === k} className={"hq-seg-b" + (sec === k ? " is-on" : "")} onClick={() => go(k)}>{l}</button>)}</div>

        {sec === "plan" && (
          <>
            <section className="hq-sec">
              <div className="hq-sec-h"><h2 className="hq-h2">This year, month by month</h2><span className="hq-small hq-mute">Nothing here during exam weeks</span></div>
              <div className="hq-panel hq-divide">{T.timeline.map(([a, b, what], i) => {
                const monthly = a === "monthly"; const now = !monthly && a <= today && (b ?? a) >= today; const past = !monthly && (b ?? a) < today;
                return (
                  <label key={i} className="hq-spread" style={{ padding: "9px 16px", cursor: "pointer", flexWrap: "wrap", gap: 6, background: now ? "var(--accent-soft)" : undefined }}>
                    <span className="hq-row" style={{ flex: "1 1 220px", alignItems: "flex-start" }}><input type="checkbox" className="hq-check" checked={!!x.timeline[i]} onChange={(e) => t((y) => ({ ...y, timeline: { ...y.timeline, [i]: e.target.checked } }))} />
                      <span className="hq-small" style={{ textDecoration: x.timeline[i] ? "line-through" : undefined, color: x.timeline[i] ? "var(--mute)" : undefined }}>{what}</span></span>
                    <span className="hq-tiny" style={{ whiteSpace: "nowrap", color: past && !x.timeline[i] ? "var(--warn)" : "var(--mute)" }}>{monthly ? "Every month" : `${fmtDay(a, { day: "numeric", month: "short" })}${b && b !== a ? ` to ${fmtDay(b, { day: "numeric", month: "short" })}` : ""}`}</span>
                  </label>);
              })}</div>
            </section>
            <section className="hq-sec">
              <div className="hq-sec-h"><h2 className="hq-h2">The gate on {fmtDay(T.gate.date)}</h2><span className="hq-small hq-mute">All three true: go. Otherwise stop, with no regret. Your main plan was always marks and internships.</span></div>
              <div className="hq-panel hq-pad" style={{ display: "grid", gap: 10 }}>
                {T.gate.checks.map((c, i) => <label key={i} className="hq-row"><input type="checkbox" className="hq-check" checked={!!x.gate[i]} onChange={(e) => t((y) => ({ ...y, gate: { ...y.gate, [i]: e.target.checked } }))} /><span>{c}</span></label>)}
                <div className="hq-row" style={{ marginTop: 6 }}>
                  <button className={"hq-btn hq-btn-sm" + (x.decision === "go" ? "" : " hq-btn-ghost")} disabled={gateOk < T.gate.checks.length} title={gateOk < T.gate.checks.length ? "All three checks must be true" : undefined} onClick={() => { t((y) => ({ ...y, decision: "go" })); say("Go. Essays start in December"); }}>Go</button>
                  <button className={"hq-btn hq-btn-sm" + (x.decision === "no-go" ? "" : " hq-btn-ghost")} onClick={() => t((y) => ({ ...y, decision: "no-go" }))}>No-go</button>
                  {x.decision ? <button className="hq-btn hq-btn-quiet hq-btn-sm" onClick={() => t((y) => ({ ...y, decision: undefined }))}>Undo</button> : null}
                </div>
              </div>
            </section>
            <section className="hq-sec">
              <div className="hq-sec-h"><h2 className="hq-h2">Rules</h2></div>
              <div className="hq-panel hq-pad"><ul style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 6 }}>{T.rules.map((r) => <li key={r} className="hq-small">{r}</li>)}</ul></div>
            </section>
          </>
        )}

        {sec === "colleges" && (
          <section className="hq-sec">
            <div className="hq-sec-h"><h2 className="hq-h2">Colleges, in priority order</h2><span className="hq-small hq-mute">Save each reply word for word. The gate needs one clear yes on both questions.</span></div>
            <div className="hq-grid" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(300px,1fr))" }}>
              {[...T.colleges].sort((a, b) => a.priority - b.priority).map((c) => {
                const st = x.colleges[c.name] ?? {}; const set = (v: Partial<typeof st>) => t((y) => ({ ...y, colleges: { ...y.colleges, [c.name]: { ...st, ...v } } }));
                return (
                  <div key={c.name} className="hq-panel hq-pad" style={{ display: "grid", gap: 8, alignContent: "start" }}>
                    <div className="hq-spread"><p className="hq-h3">{c.priority}. {c.name}</p>{st.accepted === "yes" && st.aid === "yes" ? <span className="hq-chip" style={{ background: "var(--ok-soft)", color: "var(--ok)" }}>Gate yes</span> : null}</div>
                    <p className="hq-tiny hq-mute">Last date: {c.last} · SAT: {c.sat}</p>
                    <p className="hq-small">{c.aid}</p><p className="hq-tiny hq-mute">{c.note}</p>
                    <div className="hq-row" style={{ flexWrap: "wrap" }}>
                      <label className="hq-field" style={{ margin: 0 }}><span>Emailed</span><input className="hq-input" type="date" value={st.emailed ?? ""} onChange={(e) => set({ emailed: e.target.value || undefined })} /></label>
                      <label className="hq-field" style={{ margin: 0 }}><span>JNTUH accepted?</span><select className="hq-select" value={st.accepted ?? ""} onChange={(e) => set({ accepted: (e.target.value || undefined) as "yes" })}><option value="">–</option><option value="yes">Yes</option><option value="unclear">Unclear</option><option value="no">No</option></select></label>
                      <label className="hq-field" style={{ margin: 0 }}><span>Full aid?</span><select className="hq-select" value={st.aid ?? ""} onChange={(e) => set({ aid: (e.target.value || undefined) as "yes" })}><option value="">–</option><option value="yes">Yes</option><option value="unclear">Unclear</option><option value="no">No</option></select></label>
                    </div>
                    <label className="hq-field" style={{ margin: 0 }}><span>Their reply (paste it)</span><textarea className="hq-textarea" style={{ minHeight: 60 }} defaultValue={st.reply ?? ""} onBlur={(e) => set({ reply: e.target.value || undefined })} /></label>
                  </div>);
              })}
            </div>
            <div className="hq-sec-h" style={{ marginTop: 20 }}><h2 className="hq-h2">Message templates</h2><span className="hq-small hq-mute">Fill the brackets, then send from your own email</span></div>
            <div style={{ display: "grid", gap: 10 }}>{T.messages.map(([title, body]) => <Template key={title} title={title} body={body} say={say} />)}</div>
          </section>
        )}

        {sec === "papers" && (
          <>
            {[["Papers for the application", T.papers], ["Papers for aid", T.aid]].map(([h, list]) => (
              <section key={h as string} className="hq-sec">
                <div className="hq-sec-h"><h2 className="hq-h2">{h as string}</h2></div>
                <div className="hq-panel hq-divide">{(list as [string, string][]).map(([n, how]) => (
                  <label key={n} className="hq-row" style={{ padding: "9px 16px", cursor: "pointer", alignItems: "flex-start" }}>
                    <input type="checkbox" className="hq-check" checked={!!x.papers[n]} onChange={(e) => t((y) => ({ ...y, papers: { ...y.papers, [n]: e.target.checked } }))} />
                    <span className="min-w-0"><span className="hq-small" style={{ fontWeight: 600 }}>{n}</span><br /><span className="hq-tiny hq-mute">{how}</span></span>
                  </label>))}</div>
              </section>))}
            <div className="hq-panel hq-pad hq-sec" style={{ borderLeft: "3px solid var(--accent)" }}><p className="hq-small"><b>The aid rule:</b> {T.aidRule}</p></div>
          </>
        )}

        {sec === "essay" && (
          <section className="hq-sec">
            <div className="hq-sec-h"><h2 className="hq-h2">The main question</h2><span className="hq-small hq-mute">Write the answers first. The essay is these answers in order.</span></div>
            <div className="hq-panel hq-pad" style={{ display: "grid", gap: 12 }}>
              <p style={{ fontWeight: 600 }}>{T.essay.question}</p>
              {T.essay.find.map((q, i) => <label key={i} className="hq-field" style={{ margin: 0 }}><span>{i + 1}. {q}</span><textarea className="hq-textarea" style={{ minHeight: 56 }} defaultValue={x.essay[i] ?? ""} onBlur={(e) => t((y) => ({ ...y, essay: { ...y.essay, [i]: e.target.value } }))} /></label>)}
            </div>
            <div className="hq-panel hq-pad" style={{ marginTop: 12 }}><p className="hq-eyebrow" style={{ marginBottom: 8 }}>Order when you write it</p><ol style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 6 }}>{T.essay.order.map((o) => <li key={o} className="hq-small">{o}</li>)}</ol></div>
          </section>
        )}

        {sec === "final" && (
          <section className="hq-sec">
            <div className="hq-sec-h"><h2 className="hq-h2">Final check, February 2028</h2><span className="hq-small hq-mute">One column per college. Send only when its column is full.</span></div>
            <div className="hq-panel"><div className="hq-table-wrap"><table className="hq-table">
              <thead><tr><th>Item</th>{T.finalColleges.map((c) => <th key={c} className="hq-cell-c">{c}</th>)}</tr></thead>
              <tbody>{T.finalCheck.map((item) => (
                <tr key={item}><td className="hq-small">{item}</td>{T.finalColleges.map((c) => <td key={c} className="hq-cell-c"><input type="checkbox" className="hq-check" aria-label={`${c}: ${item}`} checked={!!x.final[c]?.[item]} onChange={(e) => t((y) => ({ ...y, final: { ...y.final, [c]: { ...y.final[c], [item]: e.target.checked } } }))} /></td>)}</tr>))}
                <tr><td className="hq-small" style={{ fontWeight: 600 }}>Done</td>{T.finalColleges.map((c) => <td key={c} className="hq-cell-c hq-num hq-small">{T.finalCheck.filter((i) => x.final[c]?.[i]).length}/{T.finalCheck.length}</td>)}</tr>
              </tbody></table></div></div>
          </section>
        )}
      </div>
      {toast}
    </div>
  );
}

function Template({ title, body, say }: { title: string; body: string; say: (m: string) => void }) {
  const [open, setOpen] = React.useState(false);
  return (
    <div className="hq-panel">
      <button className="hq-pad hq-spread" style={{ width: "100%", textAlign: "left", background: "none", border: 0, cursor: "pointer", color: "var(--ink)" }} onClick={() => setOpen(!open)} aria-expanded={open}><span style={{ fontWeight: 600 }}>{title}</span><span className="hq-mute">{open ? "−" : "+"}</span></button>
      {open ? <div className="hq-pad" style={{ paddingTop: 0, display: "grid", gap: 8 }}><pre className="hq-pre">{body}</pre>
        <button className="hq-btn hq-btn-ghost hq-btn-sm" style={{ justifySelf: "start" }} onClick={() => { navigator.clipboard?.writeText(body).then(() => say("Copied"), () => say("Couldn't copy; select the text instead")); }}>Copy</button></div> : null}
    </div>
  );
}
