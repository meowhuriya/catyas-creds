"use client";

import * as React from "react";
import { Pause, Play, RotateCcw, StepForward } from "lucide-react";
import { cn } from "@/lib/utils";
import { RealCheck, type Cue } from "@/components/lab/lab-kit";

/*
 * Visual Lab · PN junction
 * A cross-section of a silicon PN junction (simplified, 1-D, equal doping on both sides).
 * Physics used:
 *  - Built-in (barrier) potential V0 = 0.7 V (silicon).
 *  - Depletion width W ∝ √(V0 − V)  (abrupt junction). Forward V shrinks W, reverse V widens it.
 *  - Diode current I = I0(e^{V/ηVT} − 1), I0 = 1 nA, η = 2, VT = 26 mV. Breakdown is not modelled.
 *  - Charge neutrality: the − ions uncovered in P equal the + ions uncovered in N.
 * Carriers are a small sample (dozens, not billions). Their speed and the crossing rate are scaled for viewing.
 */

type Mode = "form" | "fwd" | "rev";
type Kind = "h" | "e"; // hole / electron
type P = { x: number; y: number; vx: number; vy: number; k: Kind; cross?: number; life?: number; minority?: boolean };
type Flash = { x: number; y: number; t: number };

const V0 = 0.7, I0 = 1e-9, ETA = 2, VT = 0.026;
const W_EQ = 0.12; // depletion width at 0 V, as a fraction of the bar width (visual scale)
const widthFor = (v: number) => Math.min(0.46, Math.max(0.012, W_EQ * Math.sqrt(Math.max(0, V0 - v) / V0)));
const currentFor = (v: number) => I0 * (Math.exp(v / (ETA * VT)) - 1);
const fmtI = (i: number) => { const a = Math.abs(i); const s = i < 0 ? "−" : ""; return a >= 1e-3 ? `${s}${(a * 1e3).toFixed(a >= 1e-2 ? 0 : 1)} mA` : a >= 1e-6 ? `${s}${(a * 1e6).toFixed(1)} μA` : `${s}${(a * 1e9).toFixed(1)} nA`; };

const STEPS: Record<Mode, { t: string; d: string }[]> = {
  form: [
    { t: "Two pieces, just joined", d: "Left: P-type, full of holes (○). Right: N-type, full of free electrons (●). No battery anywhere." },
    { t: "Crowds spread out (diffusion)", d: "Electrons are crowded on the right and rare on the left, so some wander across. Holes wander the other way." },
    { t: "They meet and cancel (recombination)", d: "An electron that crosses falls into a hole. Both stop being free. Watch for the little flashes." },
    { t: "Stuck ions are left behind", d: "Each crossing leaves a fixed − ion on the P side and a fixed + ion on the N side. They can't move." },
    { t: "The depletion region and the wall", d: "The strip of stuck ions has no free carriers: the depletion region. Its ions push back new carriers: a 0.7 V barrier. Crossing stops." },
  ],
  fwd: [
    { t: "Battery + on P, − on N", d: "This is forward bias. The + side pushes holes towards the junction; the − side pushes electrons towards it." },
    { t: "The strip gets thinner", d: "Carriers arriving at the edges cancel some stuck ions. The depletion region narrows and the wall drops (barrier = 0.7 − V)." },
    { t: "Past about 0.7 V, carriers flood across", d: "Majority carriers cross and recombine. The battery keeps feeding new ones in, so a big current flows (mA)." },
  ],
  rev: [
    { t: "Battery + on N, − on P", d: "This is reverse bias. The battery pulls electrons and holes away from the junction." },
    { t: "The strip gets wider", d: "More stuck ions are uncovered. The depletion region widens and the wall gets higher (barrier = 0.7 + V)." },
    { t: "Only a tiny leak", d: "Majority carriers can't cross. Only the few minority carriers (made by heat) are swept across: a tiny current, about 1 nA, that hardly changes with voltage." },
  ],
};

export function PnJunctionLab({ cue }: { cue?: Cue } = {}) {
  const wrap = React.useRef<HTMLDivElement>(null);
  const cv = React.useRef<HTMLCanvasElement>(null);
  const [mode, setMode] = React.useState<Mode>("form");
  const [volt, setVolt] = React.useState(0); // applied voltage magnitude (V)
  const [playing, setPlaying] = React.useState(true);
  const [slow, setSlow] = React.useState(false);
  const [step, setStep] = React.useState(0);
  const [stage, setStage] = React.useState(0); // 0 see,1 explore,2 understand,3 science,4 exam
  const [showLabels, setShowLabels] = React.useState(true);
  const sim = React.useRef({ ps: [] as P[], flashes: [] as Flash[], w: 0, formed: 0, t: 0, acc: 0 });

  const v = mode === "fwd" ? volt : mode === "rev" ? -volt : 0;
  const targetW = mode === "form" ? W_EQ : widthFor(v);
  const I = mode === "form" ? 0 : currentFor(v);
  const barrier = mode === "fwd" ? Math.max(0, V0 - volt) : mode === "rev" ? V0 + volt : V0;

  const seed = React.useCallback((m: Mode) => {
    const ps: P[] = [];
    const rnd = (a: number, b: number) => a + Math.random() * (b - a);
    for (let i = 0; i < 46; i++) ps.push({ x: rnd(0.02, 0.48), y: rnd(0.08, 0.92), vx: rnd(-1, 1), vy: rnd(-1, 1), k: "h" });
    for (let i = 0; i < 46; i++) ps.push({ x: rnd(0.52, 0.98), y: rnd(0.08, 0.92), vx: rnd(-1, 1), vy: rnd(-1, 1), k: "e" });
    for (let i = 0; i < 3; i++) ps.push({ x: rnd(0.04, 0.3), y: rnd(0.1, 0.9), vx: rnd(-1, 1), vy: rnd(-1, 1), k: "e", minority: true });
    for (let i = 0; i < 3; i++) ps.push({ x: rnd(0.7, 0.96), y: rnd(0.1, 0.9), vx: rnd(-1, 1), vy: rnd(-1, 1), k: "h", minority: true });
    sim.current = { ps, flashes: [], w: m === "form" ? 0 : widthFor(m === "fwd" ? 0 : 0), formed: m === "form" ? 0 : 1, t: 0, acc: 0 };
  }, []);

  React.useEffect(() => { seed(mode); setStep(0); }, [mode, seed]);
  const reset = () => { seed(mode); setStep(0); setPlaying(true); };
  React.useEffect(() => {
    if (!cue) return;
    const m = cue.mode as Mode | undefined;
    if (m) { setMode(m); setVolt(typeof cue.v === "number" ? cue.v : m === "fwd" ? 0.5 : m === "rev" ? 5 : 0); setStage(m === "form" ? 0 : 1); }
    else if (typeof cue.v === "number") setVolt(cue.v);
    setPlaying(true);
  }, [cue]);

  // formation captions follow the simulation
  React.useEffect(() => {
    if (mode !== "form" || !playing) return;
    const id = setInterval(() => {
      const f = sim.current.formed;
      setStep(f < 0.05 ? 0 : f < 0.25 ? 1 : f < 0.5 ? 2 : f < 0.9 ? 3 : 4);
    }, 300);
    return () => clearInterval(id);
  }, [mode, playing]);
  React.useEffect(() => { if (mode === "fwd") setStep(volt < 0.15 ? 0 : volt < 0.6 ? 1 : 2); if (mode === "rev") setStep(volt < 0.5 ? 0 : volt < 3 ? 1 : 2); }, [mode, volt]);

  React.useEffect(() => {
    let raf = 0, last = performance.now();
    const canvas = cv.current!, ctx = canvas.getContext("2d")!;
    const resize = () => { const r = wrap.current!.getBoundingClientRect(); const dpr = window.devicePixelRatio || 1; canvas.width = r.width * dpr; canvas.height = r.height * dpr; canvas.style.width = r.width + "px"; canvas.style.height = r.height + "px"; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); };
    resize();
    const ro = new ResizeObserver(resize); ro.observe(wrap.current!);

    const tick = (now: number) => {
      const S = sim.current;
      let dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (!playing) dt = 0;
      if (slow) dt *= 0.3;
      S.t += dt;
      // depletion width: formation grows it from 0, bias eases it to the target
      if (mode === "form") S.w = W_EQ * S.formed;
      else S.w += (targetW - S.w) * Math.min(1, dt * 2.5);
      const L = 0.5 - S.w / 2, R = 0.5 + S.w / 2;
      const speed = 0.08;

      // crossing events
      if (dt > 0) {
        let rate = 0; // crossings per second
        if (mode === "form") rate = 9 * Math.max(0, 1 - S.formed);
        if (mode === "fwd") rate = I <= 0 ? 0 : Math.min(14, Math.max(0, Math.log10(I / 1e-9) - 3) * 4);
        S.acc += rate * dt;
        while (S.acc >= 1) {
          S.acc -= 1;
          // pick a majority carrier near the edge to cross
          const k: Kind = Math.random() < 0.5 ? "e" : "h";
          const cand = S.ps.filter((p) => p.k === k && !p.minority && p.cross === undefined && (k === "h" ? p.x < L && p.x > L - 0.12 : p.x > R && p.x < R + 0.12));
          const p = cand[Math.floor(Math.random() * cand.length)];
          if (p) { p.cross = k === "h" ? 1 : -1; p.life = 0; }
        }
        // reverse: minority carriers get swept across, slowly and rarely
        if (mode === "rev" && Math.random() < dt * 0.9) {
          const m = S.ps.filter((p) => p.minority && p.cross === undefined);
          const p = m[Math.floor(Math.random() * m.length)];
          if (p) { p.cross = p.k === "e" ? 1 : -1; p.life = 0; }
        }
      }

      const remove = new Set<P>();
      for (const p of S.ps) {
        if (p.cross !== undefined) {
          p.x += p.cross * speed * 2.2 * (p.k === "h" ? 0.45 : 1) * dt; p.y += p.vy * 0.02 * dt; p.life! += dt;
          // after crossing, majority carriers recombine with an opposite carrier near the junction
          if (!p.minority) {
            const past = p.cross > 0 ? p.x > R + 0.03 : p.x < L - 0.03;
            if (past) {
              const other = S.ps.find((q) => q.k !== p.k && !q.minority && q.cross === undefined && !remove.has(q) && Math.abs(q.x - p.x) < 0.12);
              S.flashes.push({ x: p.x, y: p.y, t: 0 });
              remove.add(p); if (other) remove.add(other);
              if (mode === "form") S.formed = Math.min(1, S.formed + 0.07);
            }
          } else {
            const done = p.cross > 0 ? p.x > R + 0.04 : p.x < L - 0.04;
            if (done) { p.cross = undefined; p.minority = false; }
          }
          continue;
        }
        // thermal wandering
        p.vx += (Math.random() - 0.5) * 3 * dt; p.vy += (Math.random() - 0.5) * 3 * dt;
        const mag = Math.hypot(p.vx, p.vy) || 1; p.vx /= mag; p.vy /= mag;
        // bias drift: forward pushes majority carriers towards the junction, reverse pulls them away
        const drift = mode === "fwd" ? 0.25 * Math.min(1, volt / 0.7) : mode === "rev" ? -0.25 * Math.min(1, volt / 3) : 0;
        const dir = p.k === "h" ? 1 : -1;
        const mu = p.k === "h" ? 0.36 : 1; // holes are about 3x slower than electrons in silicon
        p.x += (p.vx * speed + (p.minority ? 0 : dir * drift * speed)) * mu * dt;
        p.y += p.vy * speed * mu * dt;
        if (p.y < 0.05 || p.y > 0.95) { p.vy *= -1; p.y = Math.min(0.95, Math.max(0.05, p.y)); }
        // keep carriers out of the depletion region and inside the bar
        const homeLeft = p.minority ? p.k === "e" : p.k === "h";
        if (homeLeft) { if (p.x > L - 0.008) { p.x = L - 0.008; p.vx = -Math.abs(p.vx); } if (p.x < 0.015) { p.x = 0.015; p.vx = Math.abs(p.vx); } }
        else { if (p.x < R + 0.008) { p.x = R + 0.008; p.vx = Math.abs(p.vx); } if (p.x > 0.985) { p.x = 0.985; p.vx = -Math.abs(p.vx); } }
      }
      if (remove.size) {
        S.ps = S.ps.filter((p) => !remove.has(p));
        // in forward bias the battery feeds new carriers in at the contacts (that's the external current)
        if (mode === "fwd") {
          const holes = S.ps.filter((p) => p.k === "h" && !p.minority).length, el = S.ps.filter((p) => p.k === "e" && !p.minority).length;
          for (let i = holes; i < 46; i++) S.ps.push({ x: 0.02, y: 0.1 + Math.random() * 0.8, vx: 1, vy: Math.random() - 0.5, k: "h" });
          for (let i = el; i < 46; i++) S.ps.push({ x: 0.98, y: 0.1 + Math.random() * 0.8, vx: -1, vy: Math.random() - 0.5, k: "e" });
        }
      }
      if (mode === "rev" && S.ps.filter((p) => p.minority).length < 4 && Math.random() < dt * 0.6) {
        // heat makes a new minority carrier now and then
        S.ps.push(Math.random() < 0.5 ? { x: 0.05 + Math.random() * 0.25, y: 0.1 + Math.random() * 0.8, vx: 0, vy: 0, k: "e", minority: true } : { x: 0.7 + Math.random() * 0.25, y: 0.1 + Math.random() * 0.8, vx: 0, vy: 0, k: "h", minority: true });
      }
      for (const f of S.flashes) f.t += dt;
      S.flashes = S.flashes.filter((f) => f.t < 0.6);
      draw(ctx, S, L, R);
      raf = requestAnimationFrame(tick);
    };

    const draw = (c: CanvasRenderingContext2D, S: typeof sim.current, L: number, R: number) => {
      const r = wrap.current!.getBoundingClientRect(); const Wd = r.width, Ht = r.height;
      const pad = 14, top = mode === "form" ? 16 : 54, bot = Ht - 34;
      const bx = pad, bw = Wd - pad * 2, by = top, bh = bot - top;
      const X = (x: number) => bx + x * bw, Y = (y: number) => by + y * bh;
      c.clearRect(0, 0, Wd, Ht);
      // regions
      c.fillStyle = "#fde8ef"; c.fillRect(X(0), by, X(0.5) - X(0), bh);
      c.fillStyle = "#e3efff"; c.fillRect(X(0.5), by, X(1) - X(0.5), bh);
      // depletion region
      if (S.w > 0.004) { c.fillStyle = "rgba(250, 204, 21, 0.18)"; c.fillRect(X(L), by, X(R) - X(L), bh); c.strokeStyle = "rgba(202, 138, 4, 0.55)"; c.setLineDash([4, 4]); c.strokeRect(X(L), by, X(R) - X(L), bh); c.setLineDash([]); }
      c.strokeStyle = "#cbbdc7"; c.lineWidth = 1; c.strokeRect(bx, by, bw, bh);
      // junction line
      c.strokeStyle = "rgba(60,40,60,.35)"; c.beginPath(); c.moveTo(X(0.5), by); c.lineTo(X(0.5), by + bh); c.stroke();
      // fixed ions in the depletion region: equal numbers each side
      const cols = Math.max(0, Math.round((S.w / 2) / 0.018));
      c.font = "600 12px Inter, system-ui, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle";
      for (let i = 0; i < cols; i++) for (let j = 0; j < 7; j++) {
        const yy = Y(0.1 + j * 0.13);
        const xl = X(0.5 - 0.009 - i * 0.018), xr = X(0.5 + 0.009 + i * 0.018);
        c.fillStyle = "#be185d"; c.fillText("−", xl, yy);
        c.fillStyle = "#1d4ed8"; c.fillText("+", xr, yy);
      }
      // carriers
      for (const p of S.ps) {
        const x = X(p.x), y = Y(p.y);
        c.beginPath(); c.arc(x, y, 4.2, 0, Math.PI * 2);
        if (p.k === "e") { c.fillStyle = p.minority ? "#7c3aed" : "#2563eb"; c.fill(); }
        else { c.fillStyle = "#fff"; c.fill(); c.lineWidth = 1.8; c.strokeStyle = p.minority ? "#7c3aed" : "#db2777"; c.stroke(); }
      }
      for (const f of S.flashes) { c.beginPath(); c.arc(X(f.x), Y(f.y), 4 + f.t * 16, 0, Math.PI * 2); c.strokeStyle = `rgba(234, 179, 8, ${1 - f.t / 0.6})`; c.lineWidth = 2; c.stroke(); }
      // field arrow inside the depletion region (points from + ions to − ions: N → P)
      if (S.w > 0.05) { const ay = Y(0.5); c.strokeStyle = "#a16207"; c.lineWidth = 1.6; c.beginPath(); c.moveTo(X(R) - 6, ay); c.lineTo(X(L) + 6, ay); c.stroke(); c.beginPath(); c.moveTo(X(L) + 6, ay); c.lineTo(X(L) + 13, ay - 4); c.lineTo(X(L) + 13, ay + 4); c.closePath(); c.fillStyle = "#a16207"; c.fill(); }
      // labels
      if (showLabels) {
        c.font = "700 13px Inter, system-ui, sans-serif"; c.fillStyle = "#9d174d"; c.textAlign = "left"; c.fillText("P-type", X(0) + 8, by + 14);
        c.fillStyle = "#1e40af"; c.textAlign = "right"; c.fillText("N-type", X(1) - 8, by + 14);
        if (S.w > 0.05) { c.textAlign = "center"; c.fillStyle = "#854d0e"; c.font = "600 11.5px Inter, system-ui, sans-serif"; c.fillText("depletion region", X(0.5), by + bh + 14); }
      }
      // battery and external wire with both current directions
      if (mode !== "form") {
        const wy = 22, fwd = mode === "fwd";
        c.strokeStyle = "#6b5563"; c.lineWidth = 2;
        c.beginPath(); c.moveTo(X(0.02), by); c.lineTo(X(0.02), wy); c.lineTo(X(0.44), wy); c.moveTo(X(0.56), wy); c.lineTo(X(0.98), wy); c.lineTo(X(0.98), by); c.stroke();
        // battery: long plate = +
        const lx = X(0.47), sx = X(0.53);
        const plusLeft = fwd; // forward: + towards P (left)
        c.lineWidth = 3; c.beginPath(); c.moveTo(plusLeft ? lx : sx, wy - 12); c.lineTo(plusLeft ? lx : sx, wy + 12); c.stroke();
        c.lineWidth = 5; c.beginPath(); c.moveTo(plusLeft ? sx : lx, wy - 6); c.lineTo(plusLeft ? sx : lx, wy + 6); c.stroke();
        c.lineWidth = 2; c.beginPath(); c.moveTo(X(0.44), wy); c.lineTo(lx, wy); c.moveTo(sx, wy); c.lineTo(X(0.56), wy); c.stroke();
        c.font = "700 12px Inter, system-ui, sans-serif"; c.textAlign = "center"; c.fillStyle = "#374151";
        c.fillText("+", plusLeft ? lx - 10 : sx + 10, wy - 12); c.fillText("−", plusLeft ? sx + 10 : lx - 10, wy - 12);
        c.font = "600 11px Inter, system-ui, sans-serif"; c.fillText(`${volt.toFixed(mode === "fwd" ? 2 : 1)} V`, X(0.5), wy + 22);
        // conventional current (outside, + terminal → around) vs electron flow (opposite)
        if (Math.abs(I) > 1e-6) {
          const t = (performance.now() / 1000) % 1;
          const conv = fwd ? 1 : -1; // forward: conventional current flows left→right along the top wire? (+ at left battery plate → out to the left lead → into P)
          // conventional current leaves + (left plate in forward) towards P (left), goes through the diode P→N, back to − on the right.
          for (let i = 0; i < 6; i++) {
            const s = ((i / 6 + t * 0.6) % 1);
            const xa = conv > 0 ? X(0.44) - s * (X(0.44) - X(0.02)) : X(0.02) + s * (X(0.44) - X(0.02));
            c.fillStyle = "#f59e0b"; c.beginPath(); c.moveTo(xa + (conv > 0 ? -5 : 5), wy); c.lineTo(xa, wy - 4); c.lineTo(xa, wy + 4); c.closePath(); c.fill();
          }
          for (let i = 0; i < 6; i++) {
            const s = ((i / 6 + t * 0.6) % 1);
            const xb = conv > 0 ? X(0.56) + s * (X(0.98) - X(0.56)) : X(0.98) - s * (X(0.98) - X(0.56));
            c.fillStyle = "#2563eb"; c.beginPath(); c.arc(xb, wy + 7, 2.6, 0, Math.PI * 2); c.fill();
          }
        }
      }
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, [mode, volt, playing, slow, targetW, I, showLabels]);

  const steps = STEPS[mode];
  const cur = steps[Math.min(step, steps.length - 1)];
  const STAGES = ["1 · See it", "2 · Explore", "3 · Understand", "4 · The science", "5 · Your exam"];

  return (
    <div className="lab">
      <div className="lab-head">
        <p className="lab-title">🔬 Visual Lab · PN junction</p>
        <div className="lab-seg" role="tablist">
          {([["form", "Watch it form"], ["fwd", "Forward bias"], ["rev", "Reverse bias"]] as [Mode, string][]).map(([m, l]) => (
            <button key={m} type="button" role="tab" aria-selected={mode === m} className={cn(mode === m && "is-on")} onClick={() => { setMode(m); setVolt(m === "fwd" ? 0.5 : m === "rev" ? 5 : 0); setStage(m === "form" ? 0 : 1); }}>{l}</button>
          ))}
        </div>
      </div>

      <div ref={wrap} className={cn("lab-canvas", mode === "form" ? "h-[230px]" : "h-[270px]")}><canvas ref={cv} aria-label="Animated cross-section of a PN junction" /></div>

      <div className="lab-legend">
        <span><i className="lab-k h" /> hole (P majority)</span>
        <span><i className="lab-k e" /> free electron (N majority)</span>
        <span><i className="lab-k m" /> minority carrier</span>
        <span><b className="text-[#be185d]">−</b> <b className="text-[#1d4ed8]">+</b> fixed ions</span>
        {mode !== "form" && <><span><i className="lab-k cc" /> conventional current</span><span><i className="lab-k ef" /> electron flow</span></>}
      </div>

      <div className="lab-controls">
        <button type="button" className="lab-btn is-go" onClick={() => setPlaying((p) => !p)}>{playing ? <><Pause className="h-4 w-4" /> Pause</> : <><Play className="h-4 w-4" /> Play</>}</button>
        <button type="button" className="lab-btn" onClick={reset}><RotateCcw className="h-4 w-4" /> Reset</button>
        <button type="button" className={cn("lab-btn", slow && "is-on")} onClick={() => setSlow((s) => !s)}>🐢 Slow motion</button>
        <button type="button" className={cn("lab-btn", showLabels && "is-on")} onClick={() => setShowLabels((s) => !s)}>🏷️ Labels</button>
        {mode === "form" && <button type="button" className="lab-btn" onClick={() => { setPlaying(false); const S = sim.current; S.formed = Math.min(1, [0.1, 0.3, 0.6, 0.95, 1][Math.min(4, step + 1)] ?? 1); setStep(Math.min(4, step + 1)); }}><StepForward className="h-4 w-4" /> Next step</button>}
      </div>

      {mode !== "form" && (
        <div className="lab-slider">
          <label htmlFor="lab-v" className="text-[13px] font-semibold">{mode === "fwd" ? "Forward voltage" : "Reverse voltage"}: <span className="tabular-nums">{volt.toFixed(mode === "fwd" ? 2 : 1)} V</span></label>
          <input id="lab-v" type="range" min={0} max={mode === "fwd" ? 0.9 : 10} step={mode === "fwd" ? 0.01 : 0.1} value={volt} onChange={(e) => setVolt(Number(e.target.value))} />
        </div>
      )}

      <div className="lab-meters">
        <div><p>Barrier (the wall)</p><b>{barrier.toFixed(2)} V</b></div>
        <div><p>Depletion width</p><b>{mode === "form" ? "grows to its natural size" : `${(targetW / W_EQ).toFixed(2)}× normal`}</b></div>
        <div><p>Current</p><b>{mode === "form" ? "none (no battery)" : fmtI(I)}</b></div>
        {mode !== "form" && <div><p>Carried by</p><b>{mode === "fwd" ? (volt >= 0.5 ? "majority carriers" : "almost nothing yet") : "minority carriers"}</b></div>}
      </div>

      {mode !== "form" && <IVMini v={v} />}

      <div className="lab-step">
        <p className="lab-step-n">Step {Math.min(step, steps.length - 1) + 1} of {steps.length}</p>
        <p className="lab-step-t">{cur.t}</p>
        <p className="lab-step-d">{cur.d}</p>
      </div>

      <div className="lab-stages" role="tablist">{STAGES.map((s, i) => <button key={s} type="button" role="tab" aria-selected={stage === i} className={cn(stage === i && "is-on")} onClick={() => setStage(i)}>{s}</button>)}</div>
      <div className="lab-stage-body">
        {stage === 0 && <p>Press <b>Watch it form</b> and just watch for 10 seconds. Don't read anything yet. Notice the flashes in the middle, and the yellow strip that grows and then stops growing.</p>}
        {stage === 1 && <p>Try <b>Forward bias</b> and slide the voltage from 0 to 0.9 V. Watch the strip and the current number. Then try <b>Reverse bias</b> and slide to 10 V. Which way does the strip go? What happens to the current?</p>}
        {stage === 2 && <ul><li><b>Joining:</b> crowded electrons and holes spread across, meet and cancel, and leave stuck ions behind. Those ions build a little wall.</li><li><b>Forward:</b> the battery pushes carriers into the wall, so it gets thinner and lower. Past about 0.7 V, lots of carriers get over: big current.</li><li><b>Reverse:</b> the battery pulls carriers away, so the wall gets wider and higher. Only a few stray carriers sneak through: tiny current.</li></ul>}
        {stage === 3 && <ul><li><b>Depletion region:</b> the layer with no free carriers, only fixed ions (− on the P side, + on the N side).</li><li><b>Barrier potential:</b> V_0 = 0.7 V (Si), 0.3 V (Ge). The field points from N to P.</li><li><b>Width:</b> W ∝ √(V_0 − V). Forward V makes it smaller; reverse V makes it larger.</li><li><b>Current:</b> I = I_0(e^(V/ηV_T) − 1). Forward: grows very fast after the cut-in voltage. Reverse: I ≈ −I_0, the reverse saturation current (nA for Si).</li></ul>}
        {stage === 4 && <ul><li><b>U1 SA 1 (forward and reverse bias):</b> use what you saw: connection → strip narrows or widens → big current (majority) or tiny current (minority).</li><li><b>U1 Essay 1 (V-I characteristics):</b> the little graph above is that answer's graph. The knee is where you saw carriers start flooding across.</li><li>In the exam, picture this strip. If you remember which way it moves, you can rebuild the whole answer.</li></ul>}
      </div>

      <RealCheck rows={[
        ["Number of carriers", "about 90 dots", "about 10¹⁶ per cm³: billions in a speck"],
        ["How fast they move", "slowed right down", "thermal speed ~10⁵ m/s; the depletion region forms in picoseconds"],
        ["Holes vs electrons", "holes move about ⅓ as fast", "same: hole mobility ≈ 480 vs electron ≈ 1350 cm²/V·s in Si"],
        ["Depletion width", "a coloured strip", "about 0.1–1 μm, thinner with heavy doping"],
        ["Current values", "from the diode equation", "same equation; real I₀ depends on the diode (nA for Si)"],
      ]} />
      <p className="lab-note">Simplified model: a straight 1-D junction with equal doping on both sides, a few dozen carriers standing in for billions, and slowed-down motion. Widths and the 0.7 V barrier follow W ∝ √(V_0 − V); the current uses the diode equation. Breakdown isn't shown.</p>
    </div>
  );
}

function IVMini({ v }: { v: number }) {
  // forward: mA scale; reverse: tiny current drawn on the axis (nA can't be seen at mA scale, that's the point)
  const W = 240, H = 120, ox = 120, oy = 90;
  const sx = (x: number) => ox + (x / 1) * 110, sxr = (x: number) => ox + (x / 10) * 110;
  const iy = (i: number) => oy - Math.min(80, (i / 0.02) * 80);
  const pts: string[] = [];
  for (let x = 0; x <= 0.9; x += 0.01) pts.push(`${sx(x)},${iy(currentFor(x))}`);
  const dotX = v >= 0 ? sx(v) : sxr(v), dotY = v >= 0 ? iy(currentFor(v)) : oy + 2;
  return (
    <figure className="lab-iv">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Where you are on the diode's V-I graph">
        <line x1={10} y1={oy} x2={W - 6} y2={oy} stroke="#c9bcc6" />
        <line x1={ox} y1={8} x2={ox} y2={H - 6} stroke="#c9bcc6" />
        <polyline points={pts.join(" ")} fill="none" stroke="#db2777" strokeWidth={2} />
        <line x1={10} y1={oy + 2} x2={ox} y2={oy + 2} stroke="#7c3aed" strokeWidth={2} />
        <line x1={sx(0.7)} y1={oy + 4} x2={sx(0.7)} y2={oy - 4} stroke="#6b5563" />
        <text x={sx(0.7)} y={oy + 14} fontSize={9} textAnchor="middle" fill="#6b5563">0.7 V knee</text>
        <text x={W - 8} y={oy - 4} fontSize={9} textAnchor="end" fill="#6b5563">V</text>
        <text x={ox + 4} y={14} fontSize={9} fill="#6b5563">I (mA)</text>
        <text x={14} y={oy - 5} fontSize={9} fill="#7c3aed">reverse: ~nA</text>
        <circle cx={dotX} cy={dotY} r={5} fill="#f59e0b" stroke="#fff" strokeWidth={1.5} />
      </svg>
      <figcaption>You are here, on the V-I graph (U1 Essay 1)</figcaption>
    </figure>
  );
}
