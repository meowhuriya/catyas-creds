"use client";

import * as React from "react";
import { Controls, LabFrame, Meters, Note, Slider, Stages, StepBox, useClock, RealCheck, type Cue } from "@/components/lab/lab-kit";
import { PartInfo, Prim, Scene3D } from "@/components/lab/scene3d";

/*
 * Visual Lab · JFET and MOSFET channels (U5 SA 1, SA 4, Essays 1, 2, 3, 6, 7).
 * n-JFET: I_DSS = 10 mA, V_P = −4 V. Depletion depth from each gate at position x (0 = source, 1 = drain) ∝ √((−V_GS + V_DS·x)/|V_P|), capped at the half-height.
 * Shockley: I_D = I_DSS(1 − V_GS/V_P)² in saturation; ohmic below V_DS = V_GS − V_P.
 * E-MOSFET: V_T = 2 V, k = 0.5 mA/V²: I_D = k(V_GS − V_T)². D-MOSFET: I_DSS = 6 mA, V_P = −4 V, works for V_GS from −4 to +3 V.
 * p-channel versions use opposite polarities and holes.
 */

type Mode = "njfet" | "pjfet" | "emos" | "dmos";
const N = "#93c5fd", P = "#f9a8d4", METAL = "#9ca3af", OX = "#e5e7eb", DEP = "#facc15";
const LEN = 5, H = 1.4, D = 1.3; // channel bar length, height, depth

function jfetID(vgs: number, vds: number, idss: number, vp: number) {
  // n-channel convention: vp < 0, vgs in [vp, 0], vds ≥ 0
  if (vgs <= vp) return 0;
  const vsat = vgs - vp;
  const k = idss / (vp * vp);
  if (vds >= vsat) return idss * (1 - vgs / vp) ** 2;
  return k * (2 * (vgs - vp) * vds - vds * vds);
}

export function FetLab({ initial = "njfet", cue }: { initial?: Mode; cue?: Cue }) {
  const [mode, setMode] = React.useState<Mode>(initial);
  const [vgs, setVgs] = React.useState(0);
  const [vds, setVds] = React.useState(6);
  const [playing, setPlaying] = React.useState(true);
  const [slow, setSlow] = React.useState(false);
  const [sel, setSel] = React.useState<string | null>(null);
  const [t] = useClock(playing, slow);
  const dots = React.useRef<{ x: number; y: number; z: number }[]>([]); const last = React.useRef(0); const acc = React.useRef(0);

  React.useEffect(() => { if (!cue) return; if (cue.mode) { const m = cue.mode as Mode; setMode(m); setVgs(m === "emos" ? 4 : 0); setVds(m === "pjfet" ? -6 : 6); dots.current = []; } if (typeof cue.vgs === "number") setVgs(cue.vgs); if (typeof cue.vds === "number") setVds(cue.vds); if (typeof cue.sel === "string") setSel(cue.sel); }, [cue]);
  const isP = mode === "pjfet";
  const jfet = mode === "njfet" || mode === "pjfet";
  // work internally in n-channel terms
  const g = isP ? -vgs : vgs, ds = isP ? -vds : vds;
  let id = 0, vsat = 0, chan: (x: number) => number; // chan(x) = open half-height (0..H/2) for JFET, channel thickness for MOSFET
  if (jfet) {
    id = jfetID(g, ds, 10, -4); vsat = Math.max(0, g + 4);
    chan = (x) => { const v = Math.max(0, -g + Math.min(ds, vsat + 0.0001) * x); return Math.max(0, (H / 2) * (1 - Math.min(1, Math.sqrt(v / 4)))); };
  } else if (mode === "emos") {
    const ov = Math.max(0, g - 2); vsat = ov; id = ov <= 0 ? 0 : ds >= ov ? 0.5 * ov * ov : 0.5 * (2 * ov * ds - ds * ds);
    chan = (x) => { if (ov <= 0) return 0; const local = Math.max(0, ov - Math.min(ds, ov) * x); return 0.04 + 0.32 * (local / 6); };
  } else {
    const ov = Math.max(0, g + 4); vsat = ov; id = ov <= 0 ? 0 : ds >= ov ? 6 * (1 - g / -4) ** 2 : (6 / 16) * (2 * ov * ds - ds * ds);
    chan = (x) => { if (ov <= 0) return 0; const local = Math.max(0, ov - Math.min(ds, ov) * x); return 0.03 + 0.3 * (local / 7); };
  }
  const pinched = ds >= vsat && id > 0;
  const region = id <= 1e-6 ? "Cut-off (no channel)" : pinched ? "Saturation (pinch-off)" : "Ohmic (channel open)";

  // carriers along the channel
  const dt = Math.max(0, Math.min(0.05, t - last.current)); last.current = t;
  if (dt > 0) {
    acc.current += Math.min(18, id * (jfet ? 1.6 : 2.2)) * dt;
    while (acc.current >= 1) { acc.current -= 1; dots.current.push({ x: -LEN / 2 + 0.2, y: Math.random() * 2 - 1, z: Math.random() * 2 - 1 }); }
    for (const d of dots.current) { const c = chan(Math.min(1, Math.max(0, (d.x + LEN * 0.275) / (LEN * 0.55)))); d.x += dt * (isP ? 0.45 : 1) * (0.9 + 1.6 / Math.max(0.15, c * 3)); d.y = Math.max(-1, Math.min(1, d.y + (Math.random() - 0.5) * 0.25)); d.z = Math.max(-1, Math.min(1, d.z + (Math.random() - 0.5) * 0.25)); }
    dots.current = dots.current.filter((d) => d.x < LEN / 2 - 0.1).slice(-140);
  }

  const prims: Prim[] = [];
  const carCol = isP ? "#db2777" : "#1d4ed8";
  const slices = 14;
  if (jfet) {
    const chCol = isP ? P : N, gCol = isP ? N : P;
    prims.push({ k: "box", c: [0, 0, 0], s: [LEN, H, D], color: chCol, alpha: 0.35, id: "ch" });
    prims.push({ k: "box", c: [0, H / 2 + 0.22, 0], s: [LEN * 0.55, 0.44, D], color: gCol, alpha: 0.85, id: "gate" }, { k: "box", c: [0, -H / 2 - 0.22, 0], s: [LEN * 0.55, 0.44, D], color: gCol, alpha: 0.85, id: "gate" });
    for (let i = 0; i < slices; i++) {
      const x0 = -LEN * 0.275 + (i + 0.5) * (LEN * 0.55) / slices, xf = i / (slices - 1), open = chan(xf), dep = H / 2 - open;
      if (dep > 0.01) { prims.push({ k: "box", c: [x0, H / 2 - dep / 2, 0], s: [(LEN * 0.55) / slices + 0.002, dep, D * 0.98], color: DEP, alpha: 0.5, edge: false, id: "dep" }, { k: "box", c: [x0, -H / 2 + dep / 2, 0], s: [(LEN * 0.55) / slices + 0.002, dep, D * 0.98], color: DEP, alpha: 0.5, edge: false, id: "dep" }); }
    }
    for (const d of dots.current) { const xf = (d.x + LEN * 0.275) / (LEN * 0.55), inG = Math.abs(d.x) < LEN * 0.275; const o = inG ? chan(xf) : H / 2 - 0.05; prims.push({ k: "sphere", p: [d.x, d.y * Math.max(0.02, o - 0.06), d.z * (D / 2 - 0.1)], r: 0.07, color: carCol, hole: isP }); }
    prims.push({ k: "box", c: [-LEN / 2 - 0.12, 0, 0], s: [0.24, H, D], color: METAL, id: "S" }, { k: "box", c: [LEN / 2 + 0.12, 0, 0], s: [0.24, H, D], color: METAL, id: "D" });
    prims.push({ k: "text", p: [-LEN / 2 - 0.2, H / 2 + 0.5, 0], text: "S source" }, { k: "text", p: [LEN / 2 + 0.2, H / 2 + 0.5, 0], text: "D drain" }, { k: "text", p: [0, H / 2 + 0.75, 0], text: `G gate (${isP ? "N+" : "P+"})` }, { k: "text", p: [0, -H / 2 - 0.7, 0], text: `G (${isP ? "N+" : "P+"}), joined to the top gate`, size: 11, bold: false });
  } else {
    // MOSFET: P substrate, N+ wells, oxide, gate
    prims.push({ k: "box", c: [0, -0.55, 0], s: [LEN + 0.6, 1.1, D + 0.3], color: P, alpha: 0.4, id: "sub" });
    prims.push({ k: "box", c: [-LEN / 2 + 0.55, -0.22, 0], s: [1.1, 0.44, D], color: "#60a5fa", alpha: 0.75, id: "S" }, { k: "box", c: [LEN / 2 - 0.55, -0.22, 0], s: [1.1, 0.44, D], color: "#60a5fa", alpha: 0.75, id: "D" });
    prims.push({ k: "box", c: [0, 0.07, 0], s: [LEN - 2.2, 0.14, D], color: OX, alpha: 0.7, id: "ox" });
    prims.push({ k: "box", c: [0, 0.27, 0], s: [LEN - 2.3, 0.26, D * 0.95], color: METAL, alpha: 0.5, id: "gate" });
    const L0 = -LEN / 2 + 1.1, L1 = LEN / 2 - 1.1;
    if (mode === "dmos") { /* built-in channel always drawn faintly */ prims.push({ k: "box", c: [0, -0.06, 0], s: [L1 - L0, 0.1, D * 0.96], color: N, alpha: 0.25, edge: false }); }
    for (let i = 0; i < slices; i++) {
      const x0 = L0 + (i + 0.5) * (L1 - L0) / slices, th = chan(i / (slices - 1));
      if (th > 0.005) prims.push({ k: "box", c: [x0, -th / 2, 0], s: [(L1 - L0) / slices + 0.002, th, D * 0.96], color: "#2563eb", alpha: 0.55, edge: false, id: "chan" });
    }
    for (const d of dots.current) { const xf = (d.x - L0) / (L1 - L0); const th = xf >= 0 && xf <= 1 ? chan(xf) : 0.3; prims.push({ k: "sphere", p: [d.x, -Math.max(0.03, th) * (0.5 + 0.4 * d.y * 0.5) - (xf < 0 || xf > 1 ? 0.1 : 0), d.z * (D / 2 - 0.1)], r: 0.06, color: carCol }); }
    prims.push({ k: "text", p: [-LEN / 2 + 0.3, 0.35, 0.4], text: "S (N+)" }, { k: "text", p: [LEN / 2 - 0.3, 0.35, 0.4], text: "D (N+)" }, { k: "text", p: [0, 1.05, 0], text: "G metal gate on SiO₂" }, { k: "text", p: [0, -1.35, 0], text: "P-type substrate", size: 11, bold: false });
    if (g > 0) for (let i = 0; i < 5; i++) prims.push({ k: "text", p: [-1 + i * 0.5, 0.48, D / 2], text: "+", color: "#7c3aed", size: 13 });
  }

  const PARTS: Record<string, [string, string]> = jfet ? {
    ch: [`${isP ? "P" : "N"}-type channel`, `A bar of ${isP ? "P" : "N"}-type silicon. ${isP ? "Holes" : "Electrons"} (the majority carriers) flow along it from source to drain. That's why a FET is unipolar.`],
    gate: [`Gate (${isP ? "N+" : "P+"} regions)`, `Heavily doped regions on both sides, joined together. The gate-source junction is always reverse biased (V_GS ${isP ? "≥" : "≤"} 0), so almost no gate current flows: the FET is voltage controlled.`],
    dep: ["Depletion regions", "They grow into the channel when the gate is reverse biased. They are wider near the drain, because the drain end is more reverse biased. When they almost touch, the channel is pinched off."],
    S: ["Source", "Where the carriers enter the channel."], D: ["Drain", "Where the carriers leave the channel."],
  } : {
    sub: ["P-type substrate", "Lightly doped base of the device, usually connected to the source."],
    S: ["Source (N+)", "Heavily doped N+ region. Electrons enter the channel here."], D: ["Drain (N+)", "Heavily doped N+ region. Electrons leave here."],
    ox: ["SiO₂ layer", "A thin insulator between the gate and the channel. Because of it, gate current is practically zero (very high input resistance)."],
    gate: ["Metal gate", "Its voltage controls the channel through the oxide, like one plate of a capacitor."],
    chan: ["N channel", mode === "emos" ? "Induced (created) by the gate: above V_T the positive gate pulls electrons up to the surface and forms a thin N-type inversion layer." : "Built in during manufacture. A negative gate pushes electrons out of it (depletion mode); a positive gate pulls more in (enhancement mode)."],
  };

  const ranges: Record<Mode, { g: [number, number]; d: [number, number] }> = { njfet: { g: [-5, 0], d: [0, 12] }, pjfet: { g: [0, 5], d: [-12, 0] }, emos: { g: [0, 8], d: [0, 12] }, dmos: { g: [-5, 3], d: [0, 12] } };
  const rg = ranges[mode];
  const setMode2 = (m: Mode) => { setMode(m); setVgs(m === "emos" ? 4 : 0); setVds(m === "pjfet" ? -6 : 6); dots.current = []; setSel(null); };

  // transfer curve mini-graph (n terms)
  const tc = (gg: number) => mode === "emos" ? (gg <= 2 ? 0 : 0.5 * (gg - 2) ** 2) : mode === "dmos" ? (gg <= -4 ? 0 : 6 * (1 + gg / 4) ** 2) : jfetID(gg, 99, 10, -4);
  const gmin = jfet ? -4.5 : mode === "emos" ? 0 : -4.5, gmax = jfet ? 0 : mode === "emos" ? 8 : 3;
  const imax = mode === "emos" ? 18 : mode === "dmos" ? 25 : 10.5;
  const X = (gg: number) => 20 + ((gg - gmin) / (gmax - gmin)) * 200, Y = (i: number) => 116 - (Math.min(i, imax) / imax) * 100;
  let curve = ""; for (let k = 0; k <= 80; k++) { const gg = gmin + (k / 80) * (gmax - gmin); curve += (k ? " L " : "M ") + X(gg).toFixed(1) + " " + Y(tc(gg)).toFixed(1); }

  const cap = id <= 1e-6
    ? { t: mode === "emos" ? "Below V_T: no channel yet" : "Cut-off: the channel is closed", d: mode === "emos" ? <>The gate is below the threshold voltage V<sub>T</sub> = 2 V, so not enough electrons gather under the oxide. Source and drain are just two back-to-back PN junctions: I<sub>D</sub> = 0.</> : <>The gate voltage has reached the cut-off value (V<sub>GS(off)</sub> = V<sub>P</sub>). The depletion regions have closed the channel completely, so I<sub>D</sub> = 0.</> }
    : pinched
      ? { t: "Pinch-off: the current levels off", d: <>The channel is squeezed almost shut at the drain end. Pushing V<sub>DS</sub> higher doesn't raise the current much any more: it stays near {id.toFixed(1)} mA. This is the saturation region.</> }
      : { t: "Ohmic region: the channel acts like a resistor", d: <>The channel is open along its length, so the current rises with V<sub>DS</sub>, almost in a straight line. Notice the channel is a little narrower near the drain.</> };

  return (
    <LabFrame title="FET channels" modes={[["njfet", "n-JFET"], ["pjfet", "p-JFET"], ["emos", "E-MOSFET"], ["dmos", "D-MOSFET"]]} mode={mode} onMode={(m) => setMode2(m as Mode)}>
      <Scene3D key={jfet ? "j" : "m"} prims={prims} height={320} selected={sel} onPick={setSel} pitch0={jfet ? 0.32 : 0.2} scale0={jfet ? 1 : 1.25} caption="3D field effect transistor with its channel" />
      <PartInfo parts={PARTS} sel={sel} onSel={setSel} />
      <Controls playing={playing} setPlaying={setPlaying} slow={slow} setSlow={setSlow} />
      <div className="lab-grid2">
        <Slider id="fet-vgs" label="Gate-source voltage V_GS" value={vgs} min={rg.g[0]} max={rg.g[1]} step={0.1} onChange={setVgs} fmt={(x) => `${x.toFixed(1)} V`} />
        <Slider id="fet-vds" label="Drain-source voltage V_DS" value={vds} min={rg.d[0]} max={rg.d[1]} step={0.1} onChange={setVds} fmt={(x) => `${x.toFixed(1)} V`} />
      </div>
      <div className="lab-grid2">
        <Meters items={[["Drain current I_D", `${id.toFixed(2)} mA`], ["Region", region], [mode === "emos" ? "Threshold V_T" : "Pinch-off V_P", mode === "emos" ? "2 V" : mode === "pjfet" ? "+4 V" : "−4 V"], ["Gate current", "≈ 0 (voltage controlled)"]]} />
        <figure className="lab-iv m-0">
          <svg viewBox="0 0 240 132" role="img" aria-label="Transfer characteristic with your point">
            <line x1={20} y1={116} x2={232} y2={116} stroke="#c9bcc6" /><line x1={X(0)} y1={10} x2={X(0)} y2={122} stroke="#c9bcc6" />
            <path d={curve} fill="none" stroke="#2563eb" strokeWidth={2} />
            <circle cx={X(g)} cy={Y(tc(g))} r={5} fill="#f59e0b" stroke="#fff" strokeWidth={1.5} />
            <text x={232} y={128} fontSize={9} textAnchor="end" fill="#6b5563">V_GS {isP ? "(shown as −V_GS)" : ""}</text><text x={X(0) + 4} y={14} fontSize={9} fill="#6b5563">I_D</text>
          </svg>
          <figcaption>Transfer characteristic (I_D in saturation)</figcaption>
        </figure>
      </div>
      <StepBox t={cap.t} d={cap.d} />
      <Stages
        see={<p>Watch the {isP ? "holes" : "electrons"} flow from source to drain{jfet ? ", and the yellow depletion regions eating into the channel from the gates" : ", in the blue channel under the gate"}.</p>}
        explore={jfet
          ? <ul><li>Keep V<sub>GS</sub> = 0 and slide V<sub>DS</sub> up: the depletion grows near the drain until it almost touches (pinch-off), and I<sub>D</sub> stops rising.</li><li>Now make V<sub>GS</sub> more {isP ? "positive" : "negative"}: the channel narrows everywhere and I<sub>D</sub> falls, down to 0 at V<sub>P</sub>.</li></ul>
          : mode === "emos"
            ? <ul><li>Start at V<sub>GS</sub> = 0: no channel at all. Raise it past 2 V and watch the channel appear.</li><li>Raise V<sub>DS</sub>: the channel thins at the drain end and the current levels off.</li></ul>
            : <ul><li>At V<sub>GS</sub> = 0 the channel is already there and I<sub>D</sub> = I<sub>DSS</sub> flows.</li><li>Go negative (depletion mode): the channel thins. Go positive (enhancement mode): it thickens and I<sub>D</sub> rises above I<sub>DSS</sub>.</li></ul>}
        understand={jfet
          ? <ul><li>The channel is a pipe; the gate squeezes it from both sides.</li><li>A reverse-biased gate makes "dead zones" (depletion) that block the carriers.</li><li>More reverse gate voltage = narrower pipe = less current. The gate takes almost no current, it just controls by voltage.</li></ul>
          : <ul><li>The gate is insulated, so it controls the channel like a capacitor plate: + on the gate pulls electrons towards it.</li><li>{mode === "emos" ? "An E-MOSFET has no pipe until the gate builds one (normally OFF)." : "A D-MOSFET already has a pipe (normally ON); the gate can shrink or widen it."}</li></ul>}
        science={jfet
          ? <ul><li>Unipolar, voltage controlled; gate-source junction reverse biased.</li><li>I<sub>D</sub> = I<sub>DSS</sub>(1 − V<sub>GS</sub>/V<sub>P</sub>)² (Shockley's equation).</li><li>Pinch-off: depletion regions almost touch; beyond V<sub>P</sub>, I<sub>D</sub> stays nearly constant at I<sub>DSS</sub> (for V<sub>GS</sub> = 0).</li></ul>
          : mode === "emos"
            ? <ul><li>V<sub>GS</sub> &gt; V<sub>T</sub> forms an N-type inversion layer.</li><li>I<sub>D</sub> = k(V<sub>GS</sub> − V<sub>T</sub>)²; symbol has a broken channel line.</li></ul>
            : <ul><li>Depletion mode (V<sub>GS</sub> &lt; 0) and enhancement mode (V<sub>GS</sub> &gt; 0).</li><li>I<sub>D</sub> = I<sub>DSS</sub>(1 − V<sub>GS</sub>/V<sub>P</sub>)², on both sides of V<sub>GS</sub> = 0; symbol has a solid channel line.</li></ul>}
        exam={<ul>
          {jfet && <li><b>U5 SA 1</b> (pinch-off): describe the moment the depletion regions almost touch, as seen here.</li>}
          {mode === "njfet" && <li><b>U5 Essay 1</b> (n-channel JFET): structure from the 3D model → operation with V<sub>GS</sub> = 0 then V<sub>GS</sub> negative → output and transfer characteristics.</li>}
          {mode === "pjfet" && <li><b>U5 Essay 6</b> (p-channel JFET): same as n-channel with every polarity flipped and holes as carriers.</li>}
          {mode === "emos" && <li><b>U5 SA 4, Essay 2</b> (E-MOSFET): structure → V<sub>GS</sub> = 0 no channel → V<sub>GS</sub> &gt; V<sub>T</sub> inversion layer → characteristics.</li>}
          {mode === "dmos" && <li><b>U5 Essay 7</b> (D-MOSFET) and <b>Essay 3</b> (E vs D comparison): normally ON vs normally OFF, both modes vs one.</li>}
        </ul>}
      />
<RealCheck rows={[["Channel length", "a long bar", "about 1 μm (old JFETs) down to tens of nm (MOSFETs)"], ["Electron speed", "a gentle stream, faster where the channel is narrow", "up to the saturation velocity, about 10⁵ m/s"], ["Gate current", "shown as ≈ 0", "picoamps to nanoamps: practically zero"], ["Holes (p-channel)", "slower dots", "same: p-channel devices are slower because holes are"]]} />
      <Note>a simple bar model; the depletion shape uses the square-root rule and the currents use the standard square-law equations with I_DSS = 10 mA, V_P = −4 V (JFET), V_T = 2 V (E-MOSFET) and I_DSS = 6 mA (D-MOSFET).</Note>
    </LabFrame>
  );
}
