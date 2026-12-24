"use client";

import * as React from "react";
import { Pause, Play, RotateCcw, StepForward } from "lucide-react";
import { cn } from "@/lib/utils";

/* Shared pieces for every Visual Lab: clock, controls, meters, synced caption, the 5 learning steps. */

export function useReducedMotion() {
  const [r, setR] = React.useState(false);
  React.useEffect(() => {
    try { const m = window.matchMedia("(prefers-reduced-motion: reduce)"); setR(m.matches); } catch { /* ignore */ }
  }, []);
  return r;
}

/** A play/pause clock in seconds. `slow` runs it at 30%. */
export function useClock(playing: boolean, slow: boolean, speed = 1): [number, React.Dispatch<React.SetStateAction<number>>] {
  const [t, setT] = React.useState(0);
  React.useEffect(() => {
    if (!playing) return;
    let raf = 0, last = performance.now();
    const f = (n: number) => {
      const dt = Math.min(0.05, (n - last) / 1000); last = n;
      setT((x) => x + dt * (slow ? 0.3 : 1) * speed);
      raf = requestAnimationFrame(f);
    };
    raf = requestAnimationFrame(f);
    return () => cancelAnimationFrame(raf);
  }, [playing, slow, speed]);
  return [t, setT];
}

export function LabFrame({ title, modes, mode, onMode, children }: { title: string; modes?: [string, string][]; mode?: string; onMode?: (m: string) => void; children: React.ReactNode }) {
  return (
    <div className="lab">
      <div className="lab-head">
        <p className="lab-title">🔬 Visual Lab · {title}</p>
        {modes && modes.length > 1 && (
          <div className="lab-seg" role="tablist">
            {modes.map(([m, l]) => <button key={m} type="button" role="tab" aria-selected={mode === m} className={cn(mode === m && "is-on")} onClick={() => onMode?.(m)}>{l}</button>)}
          </div>
        )}
      </div>
      {children}
    </div>
  );
}

export function Controls({ playing, setPlaying, onReset, slow, setSlow, onStep, stepLabel = "Next step", children }: {
  playing?: boolean; setPlaying?: (f: (p: boolean) => boolean) => void; onReset?: () => void; slow?: boolean; setSlow?: (f: (p: boolean) => boolean) => void; onStep?: () => void; stepLabel?: string; children?: React.ReactNode;
}) {
  return (
    <div className="lab-controls">
      {setPlaying && <button type="button" className="lab-btn is-go" onClick={() => setPlaying((p) => !p)}>{playing ? <><Pause className="h-4 w-4" /> Pause</> : <><Play className="h-4 w-4" /> Play</>}</button>}
      {onReset && <button type="button" className="lab-btn" onClick={onReset}><RotateCcw className="h-4 w-4" /> Reset</button>}
      {setSlow && <button type="button" className={cn("lab-btn", slow && "is-on")} onClick={() => setSlow((s) => !s)}>🐢 Slow motion</button>}
      {onStep && <button type="button" className="lab-btn" onClick={onStep}><StepForward className="h-4 w-4" /> {stepLabel}</button>}
      {children}
    </div>
  );
}

export function Toggle({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return <button type="button" className={cn("lab-btn", on && "is-on")} aria-pressed={on} onClick={onClick}>{children}</button>;
}

export function Slider({ id, label, value, min, max, step, onChange, fmt }: { id: string; label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void; fmt?: (v: number) => string }) {
  return (
    <div className="lab-slider">
      <label htmlFor={id} className="text-[13px] font-semibold">{label}: <span className="tabular-nums">{fmt ? fmt(value) : value}</span></label>
      <input id={id} type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </div>
  );
}

export function Meters({ items }: { items: [string, React.ReactNode][] }) {
  return <div className="lab-meters">{items.map(([k, v]) => <div key={k}><p>{k}</p><b>{v}</b></div>)}</div>;
}

export function StepBox({ n, total, t, d }: { n?: number; total?: number; t: string; d: React.ReactNode }) {
  return (
    <div className="lab-step" aria-live="polite">
      {n !== undefined && total !== undefined && <p className="lab-step-n">Step {n} of {total}</p>}
      <p className="lab-step-t">{t}</p>
      <div className="lab-step-d">{d}</div>
    </div>
  );
}

/** The 5 learning steps: see it, explore, understand, the science, your exam. */
export function Stages({ see, explore, understand, science, exam }: { see: React.ReactNode; explore: React.ReactNode; understand: React.ReactNode; science: React.ReactNode; exam: React.ReactNode }) {
  const [i, setI] = React.useState(0);
  const L = ["1 · See it", "2 · Explore", "3 · Understand", "4 · The science", "5 · Your exam"];
  const B = [see, explore, understand, science, exam];
  return (
    <>
      <div className="lab-stages" role="tablist">{L.map((s, k) => <button key={s} type="button" role="tab" aria-selected={i === k} className={cn(i === k && "is-on")} onClick={() => setI(k)}>{s}</button>)}</div>
      <div className="lab-stage-body">{B[i]}</div>
    </>
  );
}

export function Note({ children }: { children: React.ReactNode }) {
  return <p className="lab-note">Simplified model: {children}</p>;
}

/* ---------- small SVG helpers shared by the circuit labs ---------- */

/** A diode symbol from (x1,y1) anode to (x2,y2) cathode. */
export function Diode({ x1, y1, x2, y2, on, label, color }: { x1: number; y1: number; x2: number; y2: number; on?: boolean; label?: string; color?: string }) {
  const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, ang = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
  const len = Math.hypot(x2 - x1, y2 - y1);
  const c = color ?? (on === undefined ? "#4b3a46" : on ? "#d97706" : "#b9aab4");
  return (
    <g>
      <g transform={`translate(${mx} ${my}) rotate(${ang})`}>
        <line x1={-len / 2} y1={0} x2={-10} y2={0} stroke={c} strokeWidth={2.2} />
        <line x1={10} y1={0} x2={len / 2} y2={0} stroke={c} strokeWidth={2.2} />
        <polygon points="-10,-9 -10,9 8,0" fill={on ? "#fde68a" : "#fff"} stroke={c} strokeWidth={2} />
        <line x1={9} y1={-10} x2={9} y2={10} stroke={c} strokeWidth={2.6} />
      </g>
      {label && <text x={mx} y={my - 15} textAnchor="middle" fontSize={11.5} fontWeight={700} fill={on ? "#b45309" : "#8a7a85"} className="lab-svgt">{label}{on !== undefined ? (on ? " ON" : " OFF") : ""}</text>}
    </g>
  );
}

export function Resistor({ x, y, vertical = true, label = "R_L", len = 60 }: { x: number; y: number; vertical?: boolean; label?: string; len?: number }) {
  const pts: string[] = [];
  const n = 6, a = 7;
  for (let i = 0; i <= n; i++) {
    const s = -len / 2 + (i * len) / n;
    const o = i === 0 || i === n ? 0 : i % 2 ? a : -a;
    pts.push(vertical ? `${x + o},${y + s}` : `${x + s},${y + o}`);
  }
  return (
    <g>
      <polyline points={pts.join(" ")} fill="none" stroke="#4b3a46" strokeWidth={2.2} strokeLinejoin="round" />
      <text x={vertical ? x + 14 : x} y={vertical ? y + 4 : y - 12} fontSize={12} fontWeight={700} fill="#4b3a46" textAnchor={vertical ? "start" : "middle"} className="lab-svgt">{label.replace("_L", "")}<tspan fontSize={9} dy={3}>{label.includes("_") ? label.split("_")[1] : ""}</tspan></text>
    </g>
  );
}

/** Transformer secondary coil drawn as bumps on a vertical line. */
export function Coil({ x, y1, y2, label = "secondary" }: { x: number; y1: number; y2: number; label?: string }) {
  const n = 5, h = (y2 - y1) / n;
  let d = `M ${x} ${y1}`;
  for (let i = 0; i < n; i++) d += ` a ${h / 2} ${h / 2} 0 0 1 0 ${h}`;
  return (
    <g>
      <path d={d} fill="none" stroke="#4b3a46" strokeWidth={2.2} />
      <line x1={x - 18} y1={y1 + 4} x2={x - 18} y2={y2 - 4} stroke="#4b3a46" strokeWidth={1.4} />
      <line x1={x - 22} y1={y1 + 4} x2={x - 22} y2={y2 - 4} stroke="#4b3a46" strokeWidth={1.4} />
      {label && <text x={x - 28} y={y2 + 18} fontSize={10.5} fill="#8a7a85" className="lab-svgt">{label}</text>}
    </g>
  );
}

/** An animated current path. Points are in the direction of conventional current. */
export function Flow({ pts, electrons, color }: { pts: [number, number][]; electrons?: boolean; color?: string }) {
  const d = "M " + pts.map((p) => p.join(" ")).join(" L ");
  return (
    <g>
      <path d={d} fill="none" stroke={electrons ? "#93c5fd" : "#fcd34d"} strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" opacity={0.55} />
      <path d={d} fill="none" stroke={color ?? (electrons ? "#2563eb" : "#d97706")} strokeWidth={2.6} strokeDasharray="2 12" strokeLinecap="round" className={electrons ? "lab-flow-rev" : "lab-flow"} />
    </g>
  );
}

/** A small waveform plot. fns: [label, colour, f(theta)], over 0..cycles·2π. */
export function Wave({ fns, cursor, vmax, h = 130, cycles = 2, hline, title, ylab = ["+Vₘ", "−Vₘ"] }: { fns: [string, string, (th: number) => number, boolean?][]; cursor?: number; vmax: number; h?: number; cycles?: number; hline?: [number, string, string][]; title?: string; ylab?: [string, string] }) {
  const W = 520, pad = 34, top = 14;
  const X = (th: number) => pad + (th / (cycles * 2 * Math.PI)) * (W - pad - 10);
  const Y = (v: number) => top + (h - top - 18) / 2 - (v / vmax) * ((h - top - 18) / 2);
  const paths = fns.map(([, , f]) => {
    let d = "";
    for (let i = 0; i <= 240; i++) { const th = (i / 240) * cycles * 2 * Math.PI; d += (i ? " L " : "M ") + X(th).toFixed(1) + " " + Y(f(th)).toFixed(1); }
    return d;
  });
  const cx = cursor !== undefined ? X(cursor % (cycles * 2 * Math.PI)) : null;
  return (
    <figure className="lab-wave">
      {title && <figcaption>{title}</figcaption>}
      <svg viewBox={`0 0 ${W} ${h}`} role="img" aria-label={title ?? "waveform"}>
        <line x1={pad} y1={Y(0)} x2={W - 6} y2={Y(0)} stroke="#d8ccd4" />
        <line x1={pad} y1={top - 4} x2={pad} y2={h - 18} stroke="#d8ccd4" />
        {Array.from({ length: cycles * 2 + 1 }, (_, k) => <text key={k} x={X(k * Math.PI)} y={h - 4} fontSize={10} textAnchor="middle" fill="#8a7a85">{k === 0 ? "0" : k === 1 ? "π" : `${k}π`}</text>)}
        <text x={pad - 4} y={Y(vmax) + 4} fontSize={10} textAnchor="end" fill="#8a7a85">{ylab[0]}</text>
        <text x={pad - 4} y={Y(-vmax) + 4} fontSize={10} textAnchor="end" fill="#8a7a85">{ylab[1]}</text>
        {hline?.map(([v, c, l]) => <g key={l}><line x1={pad} y1={Y(v)} x2={W - 6} y2={Y(v)} stroke={c} strokeDasharray="5 4" /><text x={W - 8} y={Y(v) - 4} fontSize={10.5} textAnchor="end" fill={c} fontWeight={700}>{l}</text></g>)}
        {paths.map((d, i) => <path key={i} d={d} fill="none" stroke={fns[i][1]} strokeWidth={fns[i][3] ? 1.4 : 2.4} strokeDasharray={fns[i][3] ? "4 4" : undefined} />)}
        {cx !== null && <line x1={cx} y1={top - 4} x2={cx} y2={h - 18} stroke="#7c3aed" strokeWidth={1.5} />}
        {cx !== null && fns.map(([, c, f], i) => <circle key={i} cx={cx} cy={Y(f(cursor!))} r={4.5} fill={c} stroke="#fff" strokeWidth={1.5} />)}
      </svg>
      <div className="lab-wave-key">{fns.map(([l, c]) => <span key={l}><i style={{ background: c }} />{l}</span>)}</div>
    </figure>
  );
}

export const fmtV = (v: number, d = 1) => `${v < 0 ? "−" : ""}${Math.abs(v).toFixed(d)} V`;
export const fmtA = (i: number) => { const a = Math.abs(i), s = i < 0 ? "−" : ""; return a >= 1 ? `${s}${a.toFixed(2)} A` : a >= 1e-3 ? `${s}${(a * 1e3).toFixed(a >= 1e-2 ? 1 : 2)} mA` : a >= 1e-6 ? `${s}${(a * 1e6).toFixed(1)} μA` : `${s}${(a * 1e9).toFixed(1)} nA`; };

/** Labs can be "pointed at" by the lesson: the board passes a cue when you reach a section. */
export type Cue = Record<string, string | number | boolean> & { _k?: string };

/** "How real is this?": what the animation shows next to what really happens. */
export function RealCheck({ rows }: { rows: [string, string, string][] }) {
  return (
    <details className="lab-real">
      <summary>🔍 How real is this? Animation vs real life</summary>
      <div className="lab-real-t">
        <div className="lab-real-h"><span>What</span><span>On screen</span><span>In real life</span></div>
        {rows.map(([a, b, c]) => <div key={a}><span>{a}</span><span>{b}</span><span>{c}</span></div>)}
      </div>
    </details>
  );
}
