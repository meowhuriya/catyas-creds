"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { DAYS_FULL, SEED, subjectByKey } from "@/lib/hq/seed";
import { LADDER, fmtDay, isWork, itemsFor, subjectReadiness, todayIso, unitKey, unitLevel, addDays } from "@/lib/hq/logic";
import { UnitState, patch, uid, useHq } from "@/lib/hq/store";
import { Bar, HqTabs, NumIn, useMounted, useToast } from "@/components/hq/ui";
import { RunningBar } from "@/components/hq/session";

const STEPS: { k: keyof UnitState; label: string; kind: "date" | "bool" | "count" | "score" }[] = [
  { k: "class", label: "Class done", kind: "date" }, { k: "explain", label: "Explained, book closed", kind: "bool" }, { k: "practice", label: "Problems solved", kind: "count" },
  { k: "t1", label: "Same-week test %", kind: "score" }, { k: "t2", label: "Second test %", kind: "score" }, { k: "mid", label: "Before the mid %", kind: "score" },
  { k: "may", label: "In May %", kind: "score" }, { k: "final", label: "Before finals %", kind: "score" },
];

export default function HqSubject() {
  const p = useParams<{ subject: string }>(); const sub = subjectByKey(String(p?.subject ?? ""));
  const mounted = useMounted(); const s = useHq(); const [toast, say] = useToast();
  const [q, setQ] = React.useState(""); const [wrong, setWrong] = React.useState(""); const [idea, setIdea] = React.useState(""); const [mu, setMu] = React.useState("");
  const [showFixed, setShowFixed] = React.useState(false);
  if (!mounted) return <div className="hq-root"><div className="hq-page" /></div>;
  if (!sub) return <div className="hq-root"><div className="hq-page"><p>Subject not found. <Link href="/hq/academics">Back</Link></p></div></div>;
  const today = todayIso(); const pass = s.settings.pass;
  const setUnit = (u: string, patchU: Partial<UnitState>) => patch("units", (x) => ({ ...x, [unitKey(sub.key, u)]: { ...x[unitKey(sub.key, u)], ...patchU } }));
  const mistakes = s.mistakes.filter((m) => m.subject === sub.key && (showFixed || !m.fixed));
  const upcoming: { date: string; text: string }[] = [];
  for (let i = 0; i < 21 && upcoming.length < 5; i++) {
    const d = addDays(today < SEED.semester.start ? SEED.semester.start : today, i);
    for (const b of itemsFor(d, s)) if (b.subject === sub.key && isWork(b) && !s.tasks[b.id]?.status) upcoming.push({ date: d, text: b.text });
  }
  const r1 = subjectReadiness(sub, s, "mid1"), r2 = subjectReadiness(sub, s, "mid2");
  const asg = s.assignments[sub.key] ?? {};
  const addMistake = () => {
    if (!q.trim()) return;
    patch("mistakes", (m) => [{ id: uid("m"), subject: sub.key, unit: mu || undefined, q: q.trim(), wrong: wrong.trim(), idea: idea.trim(), date: today }, ...m]);
    setQ(""); setWrong(""); setIdea(""); say("Added to your mistakes list");
  };

  return (
    <div className={`hq-root s-${sub.color}`}>
      <div className="hq-page">
        <header className="hq-head">
          <div><p className="hq-eyebrow"><Link href="/hq/academics">Academics</Link> · {sub.code} · {sub.credits} credits · {DAYS_FULL[sub.day]} in your planner</p>
            <h1 className="hq-h1">{sub.name}</h1><p className="hq-sub"><b>How to test yourself:</b> {sub.test}</p></div>
          <div style={{ minWidth: 220, display: "grid", gap: 8 }}>
            <div><p className="hq-tiny hq-spread"><span>Ready for Mid 1</span><span className="hq-num">{r1.pct}%</span></p><Bar pct={r1.pct} /></div>
            <div><p className="hq-tiny hq-spread"><span>Ready for Mid 2</span><span className="hq-num">{r2.pct}%</span></p><Bar pct={r2.pct} /></div>
          </div>
        </header>
        <HqTabs />
        <RunningBar />

        <section className="hq-sec">
          <div className="hq-sec-h"><h2 className="hq-h2">Units</h2><span className="hq-small hq-mute">Fill each box when it happens. Test scores are your own marks from memory, out of 100. Pass mark {pass}%.</span></div>
          <div className="hq-panel hq-divide">
            {sub.units.map((u) => {
              const st = s.units[unitKey(sub.key, u.key)] ?? {}; const lv = unitLevel(st, pass);
              return (
                <div key={u.key} className="hq-unit">
                  <div>
                    <p className="hq-eyebrow">Unit {u.key} · {u.exam === "mid1" ? "First mids" : "Second mids"}</p>
                    <p className="hq-h3">{u.title}</p>
                    <p className="hq-small hq-mute" style={{ margin: "4px 0 8px" }}>{u.topics}</p>
                    <div className="hq-ladder">{[1, 2, 3, 4, 5].map((i) => <i key={i} className={i <= lv ? "on" : ""} />)}</div>
                    <p className="hq-tiny" style={{ marginTop: 4 }}><b>{LADDER[lv]}</b>{lv < 5 ? <span className="hq-mute"> · next: {nextStep(lv, pass)}</span> : null}</p>
                  </div>
                  <div className="hq-steps" style={{ gridTemplateColumns: "repeat(4,minmax(0,1fr))" }}>
                    {STEPS.map((stp) => {
                      const v = st[stp.k];
                      const ok = stp.kind === "date" ? !!v : stp.kind === "bool" ? !!v : stp.kind === "count" ? (Number(v) || 0) >= 5 : typeof v === "number" && v >= pass;
                      return (
                        <div key={stp.k} className={"hq-step" + (ok ? " ok" : "")}>
                          <label>{stp.label}</label>
                          {stp.kind === "date" ? <input type="date" value={(v as string) ?? ""} onChange={(e) => setUnit(u.key, { class: e.target.value || undefined })} aria-label={`${u.title} class date`} />
                            : stp.kind === "bool" ? <input type="checkbox" className="hq-check" checked={!!v} onChange={(e) => setUnit(u.key, { explain: e.target.checked })} aria-label={`${u.title} explained`} />
                            : <NumIn value={v as number | undefined} max={stp.kind === "score" ? 100 : 999} label={`${u.title} ${stp.label}`} cls="" onSave={(n) => setUnit(u.key, { [stp.k]: n } as Partial<UnitState>)} />}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <div className="hq-grid hq-g2">
          <section className="hq-sec">
            <div className="hq-sec-h"><h2 className="hq-h2">Mistakes list</h2><button className="hq-btn hq-btn-quiet hq-btn-sm" onClick={() => setShowFixed((x) => !x)}>{showFixed ? "Hide fixed" : "Show fixed"}</button></div>
            <div className="hq-panel">
              <div className="hq-pad" style={{ display: "grid", gap: 8 }}>
                <div className="hq-row">
                  <input className="hq-input" style={{ flex: "3 1 240px" }} placeholder="The question" value={q} onChange={(e) => setQ(e.target.value)} />
                  <select className="hq-select" style={{ flex: "1 1 100px" }} value={mu} onChange={(e) => setMu(e.target.value)} aria-label="Unit"><option value="">Unit</option>{sub.units.map((u) => <option key={u.key} value={u.key}>Unit {u.key}</option>)}</select>
                </div>
                <input className="hq-input" placeholder="What I did wrong" value={wrong} onChange={(e) => setWrong(e.target.value)} />
                <div className="hq-row"><input className="hq-input" style={{ flex: 1 }} placeholder="The correct idea, in one line" value={idea} onChange={(e) => setIdea(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addMistake()} />
                  <button className="hq-btn" onClick={addMistake} disabled={!q.trim()}>Add</button></div>
              </div>
              <div className="hq-divide" style={{ borderTop: "1px solid var(--line)" }}>
                {mistakes.length ? mistakes.map((m) => (
                  <div key={m.id} className="hq-pad" style={{ opacity: m.fixed ? 0.55 : 1 }}>
                    <div className="hq-spread"><p className="hq-h3">{m.q}</p><span className="hq-tiny hq-mute">{m.unit ? `Unit ${m.unit} · ` : ""}{fmtDay(m.date, { day: "numeric", month: "short" })}</span></div>
                    {m.wrong ? <p className="hq-small" style={{ margin: "4px 0 0" }}><span className="hq-mute">Wrong:</span> {m.wrong}</p> : null}
                    {m.idea ? <p className="hq-small" style={{ margin: "2px 0 0" }}><span className="hq-mute">Correct idea:</span> {m.idea}</p> : null}
                    <div className="hq-row" style={{ marginTop: 6 }}>
                      <button className="hq-btn hq-btn-ghost hq-btn-sm" onClick={() => patch("mistakes", (x) => x.map((y) => (y.id === m.id ? { ...y, fixed: !y.fixed } : y)))}>{m.fixed ? "Not fixed yet" : "Fixed: got it right from memory"}</button>
                      <button className="hq-btn hq-btn-quiet hq-btn-sm" onClick={() => patch("mistakes", (x) => x.filter((y) => y.id !== m.id))}>Delete</button>
                    </div>
                  </div>
                )) : <div className="hq-empty"><b>No mistakes logged.</b>After every test, put each wrong answer here in one line.</div>}
              </div>
            </div>
          </section>

          <div>
            <section className="hq-sec">
              <div className="hq-sec-h"><h2 className="hq-h2">Coming up</h2></div>
              <div className="hq-panel hq-divide">
                {upcoming.length ? upcoming.map((u, i) => <div key={i} className="hq-pad"><p className="hq-tiny hq-mute">{fmtDay(u.date)}</p><p className="hq-small" style={{ margin: 0 }}>{u.text}</p></div>)
                  : <div className="hq-empty">Nothing planned for {sub.short} in the next 3 weeks.</div>}
              </div>
            </section>
            {sub.kind === "theory" ? (
              <section className="hq-sec">
                <div className="hq-sec-h"><h2 className="hq-h2">Internals</h2></div>
                <div className="hq-panel hq-pad" style={{ display: "grid", gap: 10 }}>
                  {([["a1", "Assignment 1 sent", "by 20 Feb"], ["a2", "Assignment 2 sent", "by 8 May"], ["viva", "Viva or PPT ready", "by 24 Apr"]] as const).map(([k, l, by]) => (
                    <label key={k} className="hq-row" style={{ justifyContent: "space-between" }}>
                      <span className="hq-row"><input type="checkbox" className="hq-check" checked={!!asg[k]} onChange={(e) => patch("assignments", (x) => ({ ...x, [sub.key]: { ...x[sub.key], [k]: e.target.checked } }))} />{l}</span>
                      <span className="hq-tiny hq-mute">{by}</span>
                    </label>
                  ))}
                  <label className="hq-field" style={{ margin: 0 }}><span>Viva or PPT idea</span>
                    <input className="hq-input" defaultValue={asg.vivaIdea ?? SEED.viva[sub.key] ?? ""} onBlur={(e) => patch("assignments", (x) => ({ ...x, [sub.key]: { ...x[sub.key], vivaIdea: e.target.value } }))} /></label>
                  <p className="hq-tiny hq-mute">If your teacher gives an earlier date, that one wins.</p>
                </div>
              </section>
            ) : (
              <section className="hq-sec"><div className="hq-panel hq-pad"><p className="hq-h3">No assignment or viva</p><p className="hq-small hq-mute">Your class sheets carry 20 marks, so finish each one in the same week.</p></div></section>
            )}
          </div>
        </div>
      </div>
      {toast}
    </div>
  );
}

function nextStep(lv: number, pass: number) {
  return ["mark the class done", "explain it with the book closed", "solve 5 problems", `score ${pass}%+ on the same-week test`, `score ${pass}%+ on the second or pre-mid test`][lv] ?? "";
}
