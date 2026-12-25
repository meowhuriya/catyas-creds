"use client";

import * as React from "react";
import type { Cue } from "@/components/lab/lab-kit";
import { createPnSim, type PnMode } from "./micro-pn-engine";

type Sim = ReturnType<typeof createPnSim>;
const NAMES: Record<PnMode, string> = { pure: "Pure Si", joined: "Just joined", none: "No battery", fwd: "Forward", rev: "Reverse" };

/** Old pn-lab cue names → microscope modes. */
function toMode(cue?: Cue): PnMode | null {
  const m = cue?.mode as string | undefined;
  if (!m) return null;
  if (m === "form") return "joined";
  if (m === "eq" || m === "none" || m === "zero") return "none";
  if (m === "pure" || m === "fwd" || m === "rev" || m === "joined") return m as PnMode;
  return null;
}

function explain(s: ReturnType<Sim["stats"]>, mode: PnMode): [string, string] {
  if (mode === "pure") return ["Pure silicon", "Every bond holds its 2 electrons. No free electrons and no holes, so nothing can carry current."];
  if (mode === "joined") return ["The join is forming", `Electrons wander into P and drop into holes near the join. Each time, a − and a + ion are left uncovered. Band so far: ${s.W < 0.3 ? "not formed yet" : s.W < 2.6 ? "growing" : "complete"}.`];
  if (mode === "none") return ["No battery: equilibrium", "The yellow band holds only fixed ions. Carriers that reach its edge are pushed back by them. That push is the 0.7 V barrier."];
  if (mode === "fwd") return ["Forward biased: conducting", `The band is very thin. Electrons cross from N to P and drop into holes (${s.rec.toFixed(1)} per second). The battery replaces each one, so the current keeps flowing.`];
  return s.wdone
    ? ["Reverse biased: blocking", "The band is wide and the barrier high, so majority carriers can't cross. Only an occasional heat-made electron–hole pair crosses: the tiny leakage current."]
    : ["Reverse biased: band widening", "The + end pulls electrons away to the right and the − end fills holes on the left. More ions are uncovered every moment."];
}
const EV: Record<string, string> = {
  rec: "Just now: an electron dropped into a hole (recombination).",
  gen: "Just now: heat made an electron–hole pair inside the band.",
  hop: "Just now: a bond electron hopped, so a hole moved.",
  wdone: "The band has stopped widening.",
};

/** A silicon crystal under the microscope. Shows bonds, free electrons, holes, ions and the depletion region. */
export function MicroPnLab({ cue, initial }: { cue?: Cue; initial?: PnMode }) {
  const ref = React.useRef<HTMLCanvasElement>(null);
  const sim = React.useRef<Sim | null>(null);
  const [mode, setModeS] = React.useState<PnMode>(initial || toMode(cue) || "none");
  const [playing, setPlaying] = React.useState(true);
  const [slow, setSlow] = React.useState(false);
  const [tick, setTick] = React.useState(0);

  React.useEffect(() => {
    const cv = ref.current!;
    const s = createPnSim(cv);
    sim.current = s;
    s.setMode(mode);
    const fit = () => { const r = cv.getBoundingClientRect(), d = Math.min(2, window.devicePixelRatio || 1), w = Math.round(r.width * d); if (w > 0 && cv.width !== w) { cv.width = w; cv.height = Math.round(w * 0.56); } };
    const ro = new ResizeObserver(fit); ro.observe(cv); fit();
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduce) { s.play(false); setPlaying(false); }
    const iv = setInterval(() => setTick((t) => t + 1), 300);
    return () => { clearInterval(iv); ro.disconnect(); s.destroy(); sim.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  React.useEffect(() => {
    const m = toMode(cue);
    if (m && sim.current) { sim.current.setMode(m); sim.current.play(true); setPlaying(true); setModeS(m); }
  }, [cue]);

  const pick = (m: PnMode) => { sim.current?.setMode(m); sim.current?.play(true); setPlaying(true); setModeS(m); };
  const s = sim.current?.stats();
  const [now, more] = s ? explain(s, mode) : ["", ""];
  const ev = sim.current?.lastEvent();
  const evText = ev && performance.now() - ev.at < 3500 ? EV[ev.type] : "";
  void tick;

  return (
    <div className="mx-lab">
      <div className="mx-vp"><canvas ref={ref} width={1000} height={560} aria-label="Animated silicon crystal at a PN junction" /></div>
      <div className="mx-ctl">
        <button className="mx-pri" onClick={() => { const p = !playing; sim.current?.play(p); setPlaying(p); }}>{playing ? "Pause" : "Play"}</button>
        <button onClick={() => { sim.current?.stepOnce(); setPlaying(false); }}>Step</button>
        <button aria-pressed={slow} onClick={() => { const v = !slow; sim.current?.speed(v ? 0.3 : 1); setSlow(v); }}>Slow</button>
        <button onClick={() => { sim.current?.reset(); sim.current?.play(true); setPlaying(true); }}>Reset</button>
        <span className="mx-grow" />
        <div className="mx-seg" role="group" aria-label="What to show">
          {(Object.keys(NAMES) as PnMode[]).map((m) => <button key={m} aria-pressed={mode === m} onClick={() => pick(m)}>{NAMES[m]}</button>)}
        </div>
      </div>
      {s && (
        <div className="mx-meas">
          <div><small>Free e⁻ (N | P)</small><b>{s.eN} | {s.eP}</b></div>
          <div><small>Holes (P | N)</small><b>{s.hP} | {s.hN}</b></div>
          <div><small>Depletion</small><b>{s.pure ? "none" : s.W < 0.8 ? "very thin" : s.W < 4 ? "normal" : "wide"}</b></div>
          <div><small>Recombining</small><b>{s.rec.toFixed(1)}/s</b></div>
          <div><small>Current</small><b>{s.bias === "none" ? "none" : s.bias === "fwd" ? (s.flow ? "flowing" : "starting") : s.wdone ? "tiny leak" : "brief"}</b></div>
        </div>
      )}
      <div className="mx-explain" aria-live="polite"><b>{now}</b><span>{more}</span>{evText && <em>{evText}</em>}</div>
      <div className="mx-legend">
        <span><i style={{ background: "#9aa3ad" }} />Si atom</span><span><i style={{ background: "#e8a33d" }} />Boron</span><span><i style={{ background: "#a77de0" }} />Phosphorus</span>
        <span><i style={{ background: "#3b82f6" }} />Free electron</span><span><i className="ring" />Hole</span><span><i style={{ background: "#8b5cf6" }} />− ion</span><span><i style={{ background: "#f76707" }} />+ ion</span>
      </div>
    </div>
  );
}
