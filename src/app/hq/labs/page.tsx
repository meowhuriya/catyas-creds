"use client";

import * as React from "react";
import { LABS, SEED } from "@/lib/hq/seed";
import { diffDays, examDates, fmtDay, todayIso } from "@/lib/hq/logic";
import { LabItem, patch, updateHq, useHq } from "@/lib/hq/store";
import { Bar, HqTabs, useMounted } from "@/components/hq/ui";
import { RunningBar } from "@/components/hq/session";

const COLS: { k: keyof LabItem; label: string; hint: string }[] = [
  { k: "done", label: "Done in lab", hint: "You performed it" }, { k: "written", label: "Record written", hint: "Same day, 15 minutes" },
  { k: "signed", label: "Signed", hint: "Teacher signed the record" }, { k: "understood", label: "Viva-ready", hint: "" },
];

export default function HqLabs() {
  const mounted = useMounted(); const s = useHq();
  const [open, setOpen] = React.useState(LABS[0].key);
  if (!mounted) return <div className="hq-root"><div className="hq-page" /></div>;
  const today = todayIso(); const ext = examDates(s).find((e) => e.key === "labs");
  return (
    <div className="hq-root">
      <div className="hq-page">
        <HqTabs />
        <header className="hq-head">
          <div><p className="hq-eyebrow">5 labs · externals {ext ? `${fmtDay(ext.start)} to ${fmtDay(ext.end)}` : ""}{ext && diffDays(today, ext.start) >= 0 ? ` · ${diffDays(today, ext.start)} days away` : ""}</p>
            <h1 className="hq-h1">Labs</h1><p className="hq-sub">The easiest marks of the semester. They only need to be on time: write each record on the day, in 15 minutes.</p></div>
        </header>
        <RunningBar />
        <div className="hq-grid hq-g3 hq-sec" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(190px,1fr))" }}>
          {LABS.map((lab) => {
            const st = s.labs[lab.key] ?? {}; const need = lab.required ?? lab.items.length;
            const done = Object.values(st).filter((x) => x.done).length, written = Object.values(st).filter((x) => x.written).length, ready = Object.values(st).filter((x) => x.understood).length;
            const pct = Math.round((100 * (done + written + ready)) / (3 * need));
            return (
              <button key={lab.key} className="hq-panel hq-pad" style={{ textAlign: "left", cursor: "pointer", outline: open === lab.key ? "2px solid var(--accent)" : "none", color: "var(--ink)" }} onClick={() => setOpen(lab.key)}>
                <p className="hq-eyebrow">{lab.code}</p><p className="hq-h3">{lab.short}</p>
                <p className="hq-tiny hq-mute" style={{ margin: "6px 0" }}>{done}/{need} done · {written} records · {ready} viva-ready</p>
                <Bar pct={pct} />
              </button>
            );
          })}
        </div>
        {LABS.filter((l) => l.key === open).map((lab) => {
          const st = s.labs[lab.key] ?? {};
          const set = (i: number, k: keyof LabItem, v: boolean) => patch("labs", (x) => ({ ...x, [lab.key]: { ...x[lab.key], [i]: { ...x[lab.key]?.[i], [k]: v } } }));
          return (
            <section key={lab.key} className="hq-sec">
              <div className="hq-sec-h"><h2 className="hq-h2">{lab.name}</h2><span className="hq-small hq-mute">Viva-ready when you can: {lab.ready.toLowerCase()}</span></div>
              {lab.note ? <p className="hq-small hq-mute" style={{ margin: "-4px 0 10px" }}>{lab.note}</p> : null}
              <div className="hq-panel"><div className="hq-table-wrap"><table className="hq-table">
                <thead><tr><th>#</th><th>Experiment</th>{COLS.map((c) => <th key={c.k} className="hq-cell-c" title={c.k === "understood" ? lab.ready : c.hint}>{c.label}</th>)}</tr></thead>
                <tbody>{lab.items.map((it, i) => (
                  <tr key={i}><td className="hq-mute hq-num">{i + 1}</td><td>{it}</td>
                    {COLS.map((c) => <td key={c.k} className="hq-cell-c"><input type="checkbox" className="hq-check" checked={!!st[i]?.[c.k]} onChange={(e) => set(i, c.k, e.target.checked)} aria-label={`${it}: ${c.label}`} /></td>)}</tr>
                ))}</tbody>
              </table></div></div>
              <div className="hq-panel hq-pad" style={{ marginTop: 12 }}>
                <label className="hq-row" style={{ justifyContent: "space-between" }}>
                  <span className="hq-row"><input type="checkbox" className="hq-check" checked={!!st[999]?.done} onChange={(e) => set(999, "done", e.target.checked)} />Lab project with a presentation</span>
                  <span className="hq-tiny hq-mute">10 of the lab marks</span>
                </label>
                <p className="hq-small hq-mute" style={{ margin: "6px 0 0" }}>{SEED.labProject}</p>
                <label className="hq-field" style={{ marginTop: 12, marginBottom: 0 }}><span>Your external date for this lab</span>
                  <input className="hq-input" type="date" style={{ maxWidth: 200 }} value={s.settings.labDates[lab.key] ?? ""} onChange={(e) => updateHq((x) => ({ ...x, settings: { ...x.settings, labDates: { ...x.settings.labDates, [lab.key]: e.target.value } } }))} /></label>
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
