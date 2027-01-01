"use client";

import * as React from "react";
import { LABS, SEED, SUBJECTS } from "@/lib/hq/seed";
import { gradeFor, internal, needInFinal } from "@/lib/hq/logic";
import { Marks, patch, updateHq, useHq } from "@/lib/hq/store";
import { HqTabs, NumIn, useMounted } from "@/components/hq/ui";
import { RunningBar } from "@/components/hq/session";

const MONTHS = ["January", "February", "March", "April", "May", "June"];

export default function HqMarks() {
  const mounted = useMounted(); const s = useHq();
  if (!mounted) return <div className="hq-root"><div className="hq-page" /></div>;
  const G = SEED.grading;
  const setM = (k: string, f: keyof Marks, v: number | undefined) => patch("marks", (x) => ({ ...x, [k]: { ...x[k], [f]: v } }));
  // SGPA: theory from total (internal + entered final), labs from the grade you enter.
  const rows = SUBJECTS.map((sub) => {
    const m = s.marks[sub.key] ?? {}; const int = internal(sub, m);
    const total = typeof m.final === "number" ? int.total + m.final : null;
    return { sub, m, int, total, g: total !== null ? gradeFor(total) : null };
  });
  const credits = SUBJECTS.reduce((a, x) => a + x.credits, 0) + LABS.length;
  const pts = rows.reduce((a, r) => a + (r.g ? r.g.points * r.sub.credits : 0), 0) + LABS.reduce((a, l) => a + (G.grades.find(([g]) => g === s.labGrades[l.key])?.[2] ?? 0), 0);
  const known = rows.every((r) => r.g) && LABS.every((l) => s.labGrades[l.key]);
  const att = MONTHS.map((mo) => s.attendance[mo] ?? {});
  const held = att.reduce((a, x) => a + (x.held ?? 0), 0), went = att.reduce((a, x) => a + (x.attended ?? 0), 0);
  const attPct = held ? Math.round((1000 * went) / held) / 10 : null;
  const mids1 = rows.filter((r) => typeof r.m.mid1 === "number"), mids2 = rows.filter((r) => typeof r.m.mid2 === "number");
  const avg1 = mids1.length ? mids1.reduce((a, r) => a + (r.m.mid1 ?? 0), 0) / mids1.length : null;
  const avg2 = mids2.length ? mids2.reduce((a, r) => a + (r.m.mid2 ?? 0), 0) / mids2.length : null;

  return (
    <div className="hq-root">
      <div className="hq-page">
        <HqTabs />
        <header className="hq-head">
          <div><p className="hq-eyebrow">Fill each mark on the day you get it</p><h1 className="hq-h1">Marks and SGPA</h1>
            <p className="hq-sub">Then you always know what the final has to give you.</p></div>
        </header>
        <RunningBar />

        <div className="hq-grid hq-g3 hq-sec">
          <div className="hq-panel hq-pad"><p className="hq-eyebrow">First mids average · target {G.targets.mid1}/30</p><p className="hq-h1 hq-num">{avg1 !== null ? avg1.toFixed(1) : "–"}</p></div>
          <div className="hq-panel hq-pad"><p className="hq-eyebrow">Second mids average · target {G.targets.mid2}/30</p><p className="hq-h1 hq-num">{avg2 !== null ? avg2.toFixed(1) : "–"}</p></div>
          <div className="hq-panel hq-pad"><p className="hq-eyebrow">SGPA · target {G.targets.sgpa}</p><p className="hq-h1 hq-num">{known ? (pts / credits).toFixed(2) : "–"}</p>
            <p className="hq-tiny hq-mute">{known ? "From your entered finals and lab grades" : "Appears when every final and lab grade is entered"}</p></div>
        </div>

        <section className="hq-sec">
          <div className="hq-sec-h"><h2 className="hq-h2">Theory subjects</h2><span className="hq-small hq-mute">{G.theory.note}</span></div>
          <div className="hq-panel"><div className="hq-table-wrap"><table className="hq-table">
            <thead><tr><th>Subject</th><th className="hq-cell-c">Mid 1 /30</th><th className="hq-cell-c">Mid 2 /30</th><th className="hq-cell-c">CBT /30</th><th className="hq-cell-c">Asg 1 /5</th><th className="hq-cell-c">Asg 2 /5</th><th className="hq-cell-c">Viva /5</th>
              <th className="hq-cell-c">Internal /40</th><th className="hq-cell-c">For A+ (80)</th><th className="hq-cell-c">For O (90)</th><th className="hq-cell-c">Final /60</th><th className="hq-cell-c">Grade</th></tr></thead>
            <tbody>{rows.map(({ sub, m, int, g }) => (
              <tr key={sub.key}>
                <td><b>{sub.short}</b>{sub.kind === "drawing" ? <div className="hq-tiny hq-mute">Mids count 20, sheets 20</div> : null}</td>
                <td className="hq-cell-c"><NumIn value={m.mid1} max={30} label={`${sub.short} mid 1`} onSave={(v) => setM(sub.key, "mid1", v)} /></td>
                <td className="hq-cell-c"><NumIn value={m.mid2} max={30} label={`${sub.short} mid 2`} onSave={(v) => setM(sub.key, "mid2", v)} /></td>
                <td className="hq-cell-c"><NumIn value={m.cbt} max={30} label={`${sub.short} CBT`} onSave={(v) => setM(sub.key, "cbt", v)} /></td>
                {sub.kind === "drawing" ? (
                  <td className="hq-cell-c" colSpan={3}><span className="hq-tiny hq-mute">Sheets /20 </span><NumIn value={m.sheets} max={20} label="Drawing sheets" onSave={(v) => setM(sub.key, "sheets", v)} /></td>
                ) : (<>
                  <td className="hq-cell-c"><NumIn value={m.asg1} max={5} label={`${sub.short} assignment 1`} onSave={(v) => setM(sub.key, "asg1", v)} /></td>
                  <td className="hq-cell-c"><NumIn value={m.asg2} max={5} label={`${sub.short} assignment 2`} onSave={(v) => setM(sub.key, "asg2", v)} /></td>
                  <td className="hq-cell-c"><NumIn value={m.viva} max={5} label={`${sub.short} viva`} onSave={(v) => setM(sub.key, "viva", v)} /></td>
                </>)}
                <td className="hq-cell-c hq-num"><b>{int.known ? int.total : "–"}</b></td>
                <td className="hq-cell-c hq-num">{int.known ? (needInFinal(int.total, 80) ?? <span style={{ color: "var(--bad)" }}>not possible</span>) : "–"}</td>
                <td className="hq-cell-c hq-num">{int.known ? (needInFinal(int.total, 90) ?? <span className="hq-mute">not possible</span>) : "–"}</td>
                <td className="hq-cell-c"><NumIn value={m.final} max={60} label={`${sub.short} final`} onSave={(v) => setM(sub.key, "final", v)} /></td>
                <td className="hq-cell-c"><b>{g?.grade ?? "–"}</b></td>
              </tr>
            ))}</tbody>
          </table></div></div>
          <p className="hq-tiny hq-mute" style={{ marginTop: 8 }}>{G.cbt} Internal uses what you have entered so far, so "for A+" falls as marks come in.</p>
        </section>

        <div className="hq-grid hq-g2">
          <section className="hq-sec">
            <div className="hq-sec-h"><h2 className="hq-h2">Labs</h2><span className="hq-small hq-mute">1 credit each. Enter the grade you get or expect.</span></div>
            <div className="hq-panel hq-divide">
              {LABS.map((l) => (
                <div key={l.key} className="hq-spread" style={{ padding: "10px 16px" }}>
                  <span>{l.short}</span>
                  <select className="hq-select" style={{ width: 110 }} value={s.labGrades[l.key] ?? ""} onChange={(e) => patch("labGrades", (x) => ({ ...x, [l.key]: e.target.value }))} aria-label={`${l.short} grade`}>
                    <option value="">–</option>{G.grades.map(([g]) => <option key={g} value={g}>{g}</option>)}
                  </select>
                </div>
              ))}
            </div>
            <p className="hq-tiny hq-mute" style={{ marginTop: 8 }}>A+ in all 5 subjects and O in all 5 labs gives an SGPA of 9.25.</p>
          </section>

          <section className="hq-sec">
            <div className="hq-sec-h"><h2 className="hq-h2">Attendance</h2><span className={"hq-chip"} style={{ background: attPct !== null && attPct < G.attendance.min ? "var(--bad-soft)" : attPct !== null && attPct < G.attendance.safe ? "var(--warn-soft)" : "var(--ok-soft)", color: attPct !== null && attPct < G.attendance.min ? "var(--bad)" : attPct !== null && attPct < G.attendance.safe ? "var(--warn)" : "var(--ok)" }}>{attPct !== null ? `${attPct}%` : "not entered"}</span></div>
            <div className="hq-panel"><table className="hq-table"><thead><tr><th>Month</th><th className="hq-cell-c">Classes held</th><th className="hq-cell-c">Attended</th><th className="hq-cell-r">%</th></tr></thead>
              <tbody>{MONTHS.map((mo) => { const a = s.attendance[mo] ?? {}; return (
                <tr key={mo}><td>{mo}</td>
                  <td className="hq-cell-c"><NumIn value={a.held} label={`${mo} held`} onSave={(v) => patch("attendance", (x) => ({ ...x, [mo]: { ...x[mo], held: v } }))} /></td>
                  <td className="hq-cell-c"><NumIn value={a.attended} label={`${mo} attended`} onSave={(v) => patch("attendance", (x) => ({ ...x, [mo]: { ...x[mo], attended: v } }))} /></td>
                  <td className="hq-cell-r hq-num">{a.held ? `${Math.round((100 * (a.attended ?? 0)) / a.held)}%` : "–"}</td></tr>); })}</tbody></table></div>
            <p className="hq-tiny hq-mute" style={{ marginTop: 8 }}>You need {G.attendance.min}% to write finals. Stay above {G.attendance.safe}%, so one sick week can't hurt you.</p>
          </section>
        </div>

        <section className="hq-panel hq-pad">
          <p className="hq-h2" style={{ marginBottom: 6 }}>Grading rules</p>
          <p className="hq-small hq-mute">{G.gradesSource}</p>
          <div className="hq-row" style={{ margin: "10px 0" }}>{G.grades.map(([g, min, p]) => <span key={g} className="hq-chip">{g}: {min}+ → {p}</span>)}</div>
          <div className="hq-row">
            <label className="hq-field" style={{ margin: 0 }}><span>Minimum final marks to pass (your college rule)</span><NumIn value={s.settings.finalMin} max={60} label="Minimum final" cls="hq-input hq-num-in" onSave={(v) => updateHq((x) => ({ ...x, settings: { ...x.settings, finalMin: v } }))} /></label>
            <label className="hq-field" style={{ margin: 0 }}><span>Minimum total to pass</span><NumIn value={s.settings.totalMin} max={100} label="Minimum total" cls="hq-input hq-num-in" onSave={(v) => updateHq((x) => ({ ...x, settings: { ...x.settings, totalMin: v } }))} /></label>
            <label className="hq-field" style={{ margin: 0 }}><span>Pass mark for your own unit tests (%)</span><NumIn value={s.settings.pass} max={100} label="Unit test pass mark" cls="hq-input hq-num-in" onSave={(v) => updateHq((x) => ({ ...x, settings: { ...x.settings, pass: v ?? 70 } }))} /></label>
          </div>
          <p className="hq-tiny hq-mute" style={{ marginTop: 8 }}>The pass minimums aren&apos;t in your planner, so they stay empty until you add them from your exam branch.</p>
          {rows.some((r) => r.g && ((s.settings.finalMin !== undefined && (r.m.final ?? 0) < s.settings.finalMin) || (s.settings.totalMin !== undefined && (r.total ?? 0) < s.settings.totalMin))) ? <p className="hq-small" style={{ color: "var(--bad)", marginTop: 8 }}>A subject is below the pass rule you entered.</p> : null}
        </section>
      </div>
    </div>
  );
}
