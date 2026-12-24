"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { LabFrame, Meters, Note, Slider, Stages, StepBox, Toggle, useClock, RealCheck, type Cue } from "@/components/lab/lab-kit";
import { Prim, Scene3D } from "@/components/lab/scene3d";
import { Plot, range } from "@/components/lab/plot";

/*
 * Visual Lab · Tunnel, varactor and Schottky diodes (U4 SA 1, Essays 2, 3, 5).
 * Tunnel: I = I_P (V/V_P) e^(1 − V/V_P) + diffusion term; V_P ≈ 0.065 V, I_P = 10 mA, valley near 0.35 V.
 * Varactor: C_T = εA/W with W ∝ √(V_0 + V_R) (alloy junction, n = 1/2), C_T(0) = 100 pF; LC tank with L = 10 μH.
 * Schottky: knee ≈ 0.25 V vs 0.7 V for a silicon PN diode; no stored minority charge, so no reverse-recovery spike.
 */

type Mode = "tunnel" | "varactor" | "schottky";
const VP = 0.065, IP = 10;
const tunI = (v: number) => IP * (v / VP) * Math.exp(1 - v / VP) + 1.2e-6 * (Math.exp(v / 0.026) - 1); // mA
const tunnelPart = (v: number) => IP * (v / VP) * Math.exp(1 - v / VP);

export function SpecialDiodesLab({ initial = "tunnel", cue }: { initial?: Mode; cue?: Cue }) {
  const [mode, setMode] = React.useState<Mode>(initial);
  const [v, setV] = React.useState(0.04);
  const [vr, setVr] = React.useState(4);
  const [vs, setVs] = React.useState(0.35);
  const [sq, setSq] = React.useState(false);
  const [t] = useClock(true, false);

  React.useEffect(() => { if (!cue) return; if (cue.mode) setMode(cue.mode as Mode); if (typeof cue.v === "number") setV(cue.v); if (typeof cue.vr === "number") setVr(cue.vr); if (typeof cue.vs === "number") setVs(cue.vs); if (typeof cue.sq === "boolean") setSq(cue.sq); }, [cue]);
  let body: React.ReactNode = null; let cap: [string, React.ReactNode] = ["", ""]; let stages: React.ReactNode = null;

  if (mode === "tunnel") {
    const i = tunI(v), dIdV = (tunI(v + 0.002) - tunI(v - 0.002)) / 0.004;
    const vv = range(0.1, 0.6, 500).reduce((m, x) => (tunI(x) < tunI(m) ? x : m), 0.3);
    const neg = v > VP && v < vv;
    const tunnelFrac = Math.min(1, tunnelPart(v) / IP);
    // band diagram (energy up). P: valence-band top at 0, Fermi level −0.1 (empty states between). N: conduction-band bottom −0.2 + shift, filled up to −0.1 + shift.
    const sh = v <= VP ? 0.1 * (v / VP) : Math.min(0.32, 0.1 + 0.1 * ((v - VP) / Math.max(0.01, vv - VP)));
    const yE = (E: number) => 128 - E * 250;
    const Ecn = -0.2 + sh, EFn = -0.1 + sh;
    const oTop = Math.min(EFn, 0), oBot = Math.max(Ecn, -0.1), overlap = oTop > oBot;
    const flow = overlap ? Math.max(1, Math.round(tunnelFrac * 7)) : 0;
    body = (
      <>
        <div className="lab-grid2">
          <div className="lab-canvas lab-svgbox">
            <svg viewBox="0 0 360 250" role="img" aria-label="Energy band diagram of a tunnel diode">
              <text x={90} y={14} textAnchor="middle" fontSize={12} fontWeight={700} fill="#9d174d">P side (heavily doped)</text>
              <text x={270} y={14} textAnchor="middle" fontSize={12} fontWeight={700} fill="#1e40af">N side (heavily doped)</text>
              <text x={8} y={30} fontSize={9.5} fill="#8a7a85">energy ↑</text>
              <rect x={20} y={yE(0.34)} width={150} height={yE(0.22) - yE(0.34)} fill="#f1f5f9" stroke="#cbd5e1" /><text x={95} y={yE(0.28) + 4} textAnchor="middle" fontSize={10} fill="#64748b">conduction band</text>
              <rect x={20} y={yE(0)} width={150} height={yE(-0.32) - yE(0)} fill="#c7d2fe" />
              <rect x={20} y={yE(0)} width={150} height={yE(-0.1) - yE(0)} fill="#fff" stroke="#a5b4fc" />
              <text x={95} y={yE(-0.05) + 4} textAnchor="middle" fontSize={10.5} fill="#be185d" fontWeight={700}>empty states (holes)</text>
              <text x={95} y={yE(-0.2) + 4} textAnchor="middle" fontSize={10} fill="#3730a3">valence band (filled)</text>
              <rect x={190} y={yE(Ecn + 0.16)} width={150} height={yE(Ecn) - yE(Ecn + 0.16)} fill="#f1f5f9" stroke="#cbd5e1" />
              <rect x={190} y={yE(EFn)} width={150} height={yE(Ecn) - yE(EFn)} fill="#93c5fd" />
              <text x={265} y={yE((EFn + Ecn) / 2) + 4} textAnchor="middle" fontSize={10.5} fill="#1e3a8a" fontWeight={700}>filled electrons</text>
              <text x={265} y={yE(Ecn + 0.1) + 4} textAnchor="middle" fontSize={10} fill="#64748b">conduction band</text>
              <rect x={190} y={yE(Ecn - 0.24)} width={150} height={26} fill="#e0e7ff" stroke="#c7d2fe" /><text x={265} y={yE(Ecn - 0.24) + 17} textAnchor="middle" fontSize={10} fill="#64748b">valence band</text>
              <rect x={170} y={22} width={20} height={206} fill="rgba(250,204,21,.25)" /><text x={180} y={244} textAnchor="middle" fontSize={9.5} fill="#854d0e">≈10 nm</text>
              {overlap && <rect x={20} y={yE(oTop)} width={320} height={yE(oBot) - yE(oTop)} fill="rgba(250,204,21,.45)" />}
              {Array.from({ length: flow }, (_, k) => { const y = yE(oTop) + 3 + ((k * 5) % Math.max(2, yE(oBot) - yE(oTop) - 6)); const x = 300 - ((t * 140 + k * 37) % 230); return <circle key={k} cx={x} cy={y} r={3.6} fill="#1d4ed8" />; })}
              <text x={180} y={226} textAnchor="middle" fontSize={11} fontWeight={700} fill={flow ? "#b45309" : "#8a7a85"} className="lab-svgt">{v < 0.008 ? "unbiased: equal both ways, net current 0" : flow ? "filled N states face empty P states: electrons tunnel" : "bands misaligned: tunnelling stops"}</text>
            </svg>
          </div>
          <Plot title="V-I characteristic" xr={[0, 0.6]} yr={[0, 14]} xl="V (V)" yl="I (mA)" bands={[{ x0: VP, x1: vv, color: "rgba(244,114,182,.14)", label: "negative resistance" }]} curves={[{ pts: range(0, 0.6, 200).map((x) => [x, tunI(x)] as [number, number]), color: "#db2777" }]} dot={[v, Math.min(14, i)]} marks={[{ x: VP, label: "peak V_P", color: "#059669" }, { x: vv, label: "valley V_V", color: "#7c3aed" }]} />
        </div>
        <Slider id="td-v" label="Forward voltage" value={v} min={0} max={0.6} step={0.005} onChange={setV} fmt={(x) => `${(x * 1000).toFixed(0)} mV`} />
        <Meters items={[["Current", `${i.toFixed(2)} mA`], ["Slope dI/dV", `${dIdV.toFixed(0)} mA/V`], ["Resistance", neg ? "NEGATIVE" : "positive"], ["Main cause", v < vv ? "tunnelling" : "normal diode current"]]} />
      </>
    );
    cap = neg ? ["Negative resistance region", <>Past the peak, more voltage pushes the N-side electrons <b>above</b> the empty P-side states, so fewer of them line up and the tunnel current <b>falls</b>. Current down while voltage goes up: ΔV/ΔI is negative. Used for oscillators and amplifiers.</>]
      : v <= VP ? ["Rising to the peak", <>Heavy doping (about 1000× normal) makes the layer only ~10 nm thick and makes the N conduction band overlap the P valence band. As forward bias grows, more filled N states face empty P states, so more electrons <b>tunnel</b> straight through: current rises to the peak (V<sub>P</sub>, I<sub>P</sub>).</>]
        : ["Past the valley: a normal diode again", <>The bands no longer overlap, so tunnelling has stopped. Now the ordinary diode (diffusion) current takes over and rises like any forward-biased diode.</>];
    stages = <Stages
      see={<p>Slide the voltage from 0 to 600 mV slowly and watch the yellow overlap window shrink while the dot goes up, then down, then up.</p>}
      explore={<ul><li>Find the peak (green line) and the valley (purple line).</li><li>In the pink band, the slope meter goes negative.</li></ul>}
      understand={<ul><li>The layer is so thin that electrons can "walk through the wall" instead of climbing over it. That's tunnelling.</li><li>They can only tunnel into an empty seat at the same energy on the other side. Forward bias first lines up more seats, then moves them out of line.</li><li>So the current rises, then falls, then a normal diode current rises again.</li></ul>}
      science={<ul><li>Esaki diode; Ge, GaAs, GaSb or Si; doping ~1000× normal.</li><li>Negative resistance between peak (V<sub>P</sub>, I<sub>P</sub>) and valley (V<sub>V</sub>, I<sub>V</sub>).</li><li>Uses: high-frequency oscillators, fast switching, amplifiers.</li></ul>}
      exam={<ul><li><b>U4 SA 1</b> (negative resistance region): beyond the peak point the current decreases until the valley point; ΔV/ΔI negative; bands misaligned.</li><li><b>U4 Essay 2</b>: construction (heavy doping, ~10 nm) → energy band diagram (overlap) → operation (unbiased, small bias, peak, past peak, valley) → V-I curve as here → applications.</li></ul>} />;
  }

  if (mode === "varactor") {
    const V0 = 0.7, C0 = 100; const W = Math.sqrt((V0 + vr) / V0); const C = C0 / W; // pF
    const f = 1 / (2 * Math.PI * Math.sqrt(10e-6 * C * 1e-12)) / 1e6; // MHz
    const w = 0.35 * W;
    const prims: Prim[] = [
      { k: "box", c: [-1.3 - w / 2, 0, 0], s: [2.6 - w, 1.4, 1.4].map((x, k) => (k === 0 ? 2.6 : x)) as [number, number, number], color: "#f9a8d4", alpha: 0.5, id: "P" },
      { k: "box", c: [1.3 + w / 2, 0, 0], s: [2.6, 1.4, 1.4], color: "#93c5fd", alpha: 0.5, id: "N" },
      { k: "box", c: [0, 0, 0], s: [w, 1.42, 1.42], color: "#facc15", alpha: 0.55, id: "dep", edge: false },
      { k: "text", p: [-1.5 - w / 2, 1.05, 0], text: "P = one plate" }, { k: "text", p: [1.5 + w / 2, 1.05, 0], text: "N = other plate" }, { k: "text", p: [0, -1.05, 0], text: `depletion = dielectric, W ×${W.toFixed(2)}`, color: "#854d0e", size: 11.5 },
    ];
    for (let k = 0; k < 6; k++) { prims.push({ k: "text", p: [-w / 2 - 0.08, -0.5 + k * 0.2, 0.72], text: "−", color: "#be185d", size: 12 }, { k: "text", p: [w / 2 + 0.08, -0.5 + k * 0.2, 0.72], text: "+", color: "#1d4ed8", size: 12 }); }
    body = (
      <>
        <div className="lab-grid2">
          <Scene3D prims={prims} height={260} caption="3D varactor: two doped regions with the depletion layer between" />
          <Plot title="Capacitance vs reverse voltage" xr={[0, 30]} yr={[0, 110]} xl="V_R (V)" yl="C_T (pF)" curves={[{ pts: range(0, 30).map((x) => [x, C0 / Math.sqrt((V0 + x) / V0)] as [number, number]), color: "#7c3aed" }]} dot={[vr, C]} />
        </div>
        <Slider id="vc-vr" label="Reverse voltage V_R" value={vr} min={0} max={30} step={0.1} onChange={setVr} fmt={(x) => `${x.toFixed(1)} V`} />
        <Meters items={[["Depletion width W", `${W.toFixed(2)}× its 0 V width`], ["Capacitance C_T", `${C.toFixed(1)} pF`], ["Tuned frequency (L = 10 μH)", `${f.toFixed(2)} MHz`], ["Bias", "always reverse"]]} />
      </>
    );
    cap = ["More reverse voltage → wider gap → less capacitance", <>The depletion layer has no free carriers, so it is an insulator between two conducting "plates" (P and N). Raising V<sub>R</sub> widens it (W ×{W.toFixed(2)}), and C<sub>T</sub> = εA/W falls to {C.toFixed(1)} pF. In a radio's LC circuit that retunes it to {f.toFixed(2)} MHz, with no moving parts.</>];
    stages = <Stages
      see={<p>Drag the slider and watch the yellow gap in the 3D model grow while the capacitance curve falls.</p>}
      explore={<ul><li>Halve and double V<sub>R</sub>: does C halve too? (No: C ∝ 1/√V<sub>R</sub>, so it changes more gently.)</li><li>Watch the tuned frequency: lower C → higher frequency. That's electronic tuning.</li></ul>}
      understand={<ul><li>A capacitor is two plates with an insulator between them. A reverse-biased junction is exactly that.</li><li>Push the plates apart (more reverse voltage) and the capacitance drops. So the voltage controls the capacitance.</li></ul>}
      science={<ul><li>C<sub>T</sub> = εA/W; W increases with V<sub>R</sub>.</li><li>C<sub>T</sub> ∝ 1/(V<sub>R</sub>)<sup>n</sup>, n = 1/2 (alloy junction) or 1/3 (diffused junction).</li><li>Advantages: small, cheap, no moving parts, electronically tunable, low noise. Applications: TV and radio tuning, FM modulators, frequency multipliers, AFC.</li></ul>}
      exam={<p><b>U4 Essay 3</b>: definition (voltage-variable capacitor, always reverse biased) → working (depletion = dielectric, P and N = plates, C<sub>T</sub> = εA/W) → V<sub>R</sub> ↑ → W ↑ → C ↓ → C<sub>T</sub> ∝ 1/V<sub>R</sub><sup>n</sup> → the C-V graph here → advantages and applications.</p>} />;
  }

  if (mode === "schottky") {
    const iS = (x: number) => 1e-3 * (Math.exp(x / 0.04) - 1), iP = (x: number) => 1e-9 * (Math.exp(x / 0.04) - 1); // mA, knees ≈ 0.25 V and 0.7 V at a few mA
    const phase = (t % 2) < 1;
    const spike = (tt: number) => { const ph = tt % 2; return ph < 1 ? 1 : ph < 1.25 ? -1.4 * Math.exp(-(ph - 1) * 14) : 0; };
    const sch = (tt: number) => ((tt % 2) < 1 ? 1 : 0);
    const tt = range(0, 4, 200);
    body = (
      <>
        <div className="lab-grid2">
          <div className="lab-canvas lab-svgbox">
            <svg viewBox="0 0 360 200" role="img" aria-label="Schottky diode metal to N-type junction">
              <rect x={20} y={40} width={130} height={120} fill="#d1d5db" stroke="#9ca3af" /><text x={85} y={32} textAnchor="middle" fontSize={12} fontWeight={700} fill="#374151">Metal (anode)</text>
              <rect x={150} y={40} width={190} height={120} fill="#dbeafe" stroke="#93c5fd" /><text x={245} y={32} textAnchor="middle" fontSize={12} fontWeight={700} fill="#1e40af">N-type Si (cathode)</text>
              <rect x={150} y={40} width={18} height={120} fill="rgba(250,204,21,.4)" /><text x={159} y={176} textAnchor="middle" fontSize={10} fill="#854d0e">Schottky barrier</text>
              {Array.from({ length: 8 }, (_, k) => <text key={k} x={156} y={56 + k * 14} fontSize={11} fill="#1d4ed8" fontWeight={800}>+</text>)}
              {Array.from({ length: Math.round(Math.min(1, iS(vs) / 20) * 10) }, (_, k) => <circle key={k} cx={340 - ((t * 120 + k * 33) % 300)} cy={60 + ((k * 23) % 90)} r={4} fill="#1d4ed8" />)}
              <text x={180} y={196} textAnchor="middle" fontSize={11} fontWeight={700} fill="#b45309" className="lab-svgt">{iS(vs) > 0.5 ? "electrons cross into the metal (majority carriers only)" : "barrier not crossed yet"}</text>
            </svg>
          </div>
          <Plot title="Forward V-I: Schottky vs silicon PN" xr={[0, 0.9]} yr={[0, 20]} xl="V (V)" yl="I (mA)" curves={[{ pts: range(0, 0.9, 200).map((x) => [x, iS(x)] as [number, number]), color: "#d97706", label: "Schottky" }, { pts: range(0, 0.9, 200).map((x) => [x, iP(x)] as [number, number]), color: "#64748b", label: "Si PN" }]} dot={[vs, Math.min(20, iS(vs))]} marks={[{ x: 0.25, label: "≈0.25 V", color: "#d97706" }, { x: 0.7, label: "≈0.7 V", color: "#64748b" }]} />
        </div>
        <Slider id="sd-v" label="Forward voltage" value={vs} min={0} max={0.9} step={0.005} onChange={setVs} fmt={(x) => `${x.toFixed(3)} V`} />
        <div className="lab-controls"><Toggle on={sq} onClick={() => setSq((s) => !s)}>⏱️ Switching test (square wave)</Toggle></div>
        {sq && <div className="lab-narrow"><Plot h={150} title="Current when the input flips from forward to reverse" xr={[0, 4]} yr={[-1.5, 1.2]} xl="time" yl="I" curves={[{ pts: tt.map((x) => [x, spike(x)] as [number, number]), color: "#64748b", label: "PN: recovery spike" }, { pts: tt.map((x) => [x, sch(x)] as [number, number]), color: "#d97706", label: "Schottky: instant" }]} dot={[t % 4, phase ? 1 : 0]} /></div>}
        <Meters items={[["Schottky current", `${iS(vs).toFixed(2)} mA`], ["Si PN at same V", `${iP(vs).toFixed(3)} mA`], ["Carriers", "electrons only (unipolar)"], ["Reverse recovery", "almost none"]]} />
      </>
    );
    cap = ["A metal-to-semiconductor junction", <>Unbiased, electrons from the N side move into the metal until a small <b>Schottky barrier</b> forms. Forward bias (metal +) lets N-side electrons cross it at only about <b>0.25 V</b>. Only electrons (majority carriers) are involved, so there is no stored minority charge to remove: it switches OFF almost instantly.</>];
    stages = <Stages
      see={<p>Slide to 0.3 V: the Schottky (orange) is already conducting while the silicon PN (grey) hasn't started.</p>}
      explore={<ul><li>Turn on the <b>Switching test</b>: when the input reverses, the PN diode keeps conducting backwards for a moment (spike); the Schottky doesn't.</li></ul>}
      understand={<ul><li>Instead of P-type silicon, the anode is a metal. The barrier is lower, so it turns on earlier.</li><li>No holes are injected, so nothing has to be "cleaned out" when it turns off. That's why it is fast.</li></ul>}
      science={<ul><li>Metal: Al, Pt, Au or Mo; semiconductor: N-type Si. Metal = anode, N = cathode.</li><li>Low forward drop (0.2–0.3 V), very fast switching, majority-carrier (unipolar) device; higher reverse leakage, lower reverse voltage rating.</li><li>Uses: SMPS, high-frequency rectifiers, RF mixers and detectors, clamping in TTL logic.</li></ul>}
      exam={<p><b>U4 Essay 5</b>: structure (metal + N-type, Schottky barrier, symbol) → working: unbiased (electrons into metal, barrier), forward (cross at ~0.25 V), reverse (barrier rises, tiny current) → V-I compared with PN → advantages and applications.</p>} />;
  }

  return (
    <LabFrame title="Special diodes" modes={[["tunnel", "Tunnel diode"], ["varactor", "Varactor"], ["schottky", "Schottky"]]} mode={mode} onMode={(m) => setMode(m as Mode)}>
      <div className={cn("grid gap-3")}>{body}</div>
      <StepBox t={cap[0]} d={cap[1]} />
      {stages}
<RealCheck rows={[["Tunnel layer", "a yellow strip", "about 10 nm: real"], ["Tunnelling", "dots sliding across", "happens in femtoseconds; this is why tunnel diodes work at GHz"], ["Varactor capacitance", "100 pF down to ~15 pF", "real varactors: a few pF to a few hundred pF"], ["Schottky knee", "0.25 V", "0.15–0.45 V depending on the metal"], ["PN reverse recovery", "a visible spike", "lasts nanoseconds; a Schottky's is almost zero"]]} />
      <Note>{mode === "tunnel" ? "a simplified band picture and a standard empirical tunnel-current formula (peak ≈ 65 mV, valley ≈ 0.35 V)." : mode === "varactor" ? "an abrupt (alloy) junction with C(0) = 100 pF and a 10 μH coil for the tuning example." : "ideal exponential curves; the switching test shows the shape of a PN diode's reverse-recovery current, not its real size."}</Note>
    </LabFrame>
  );
}
