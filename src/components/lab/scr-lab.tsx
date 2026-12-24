"use client";

import * as React from "react";
import { Controls, LabFrame, Meters, Note, Slider, Stages, StepBox, useClock, RealCheck, type Cue } from "@/components/lab/lab-kit";
import { PartInfo, Prim, Scene3D } from "@/components/lab/scene3d";
import { Plot, range } from "@/components/lab/plot";

/*
 * Visual Lab · SCR (U4 Essay 1).
 * Model: forward break-over V_BO = 400 V with the gate open, falling as gate current rises (to about 20 V at I_G = 2 mA);
 * ON-state drop 1 V; holding current I_H = 10 mA; reverse breakdown V_RBO = −450 V. Load: 1 kΩ in series with the supply.
 */

const RL = 1000, IH = 0.01, VRBO = -450, VON = 1;
const vbo = (ig: number) => Math.max(20, 400 - 190 * Math.min(2, ig));

export function ScrLab({ cue }: { cue?: Cue } = {}) {
  const [vs, setVs] = React.useState(100);
  const [ig, setIg] = React.useState(0);
  const [on, setOn] = React.useState(false);
  const [pulse, setPulse] = React.useState(0);
  const [sel, setSel] = React.useState<string | null>(null);
  const [playing, setPlaying] = React.useState(true); const [slow, setSlow] = React.useState(false);
  const [t] = useClock(playing, slow);
  const dots = React.useRef<{ x: number; y: number; z: number }[]>([]); const last = React.useRef(0);

  React.useEffect(() => { if (!cue) return; if (typeof cue.vs === "number") setVs(cue.vs); if (typeof cue.ig === "number") setIg(cue.ig); if (typeof cue.sel === "string") setSel(cue.sel); if (cue.off) setOn(false); }, [cue]);
  const igNow = pulse > 0 ? 2.5 : ig;
  React.useEffect(() => { if (pulse <= 0) return; const id = setTimeout(() => setPulse(0), 600); return () => clearTimeout(id); }, [pulse]);

  // state machine
  const iOn = vs > VON ? (vs - VON) / RL : 0;
  React.useEffect(() => {
    if (!on && vs >= vbo(igNow)) setOn(true);
    if (on && iOn < IH) setOn(false);
  }, [vs, igNow, on, iOn]);
  const revBreak = vs <= VRBO;
  const va = on ? VON : vs;

  // carriers when ON
  const dt = Math.max(0, Math.min(0.05, t - last.current)); last.current = t;
  if (dt > 0) {
    if (on) { const rate = 10 + 40 * Math.min(1, iOn / 0.4); for (let k = 0; k < rate * dt; k++) dots.current.push({ x: -2.6, y: (Math.random() - 0.5) * 0.9, z: (Math.random() - 0.5) * 0.9 }); }
    for (const d of dots.current) d.x += dt * 2.4;
    dots.current = dots.current.filter((d) => d.x < 2.6).slice(-160);
    if (!on) dots.current = [];
  }

  const L = [["P1", -1.95, "#f9a8d4"], ["N1", -0.65, "#93c5fd"], ["P2", 0.65, "#f9a8d4"], ["N2", 1.95, "#93c5fd"]] as const;
  const prims: Prim[] = L.map(([id, x, c]) => ({ k: "box", c: [x, 0, 0], s: [1.3, 1.2, 1.2], color: c, alpha: 0.42, id }));
  const fwd = vs > 0;
  const jcol = (blocking: boolean) => (blocking ? "#ef4444" : "#facc15");
  // J1, J3 forward and J2 reverse in forward blocking; J1, J3 reverse in reverse blocking
  prims.push({ k: "box", c: [-1.3, 0, 0], s: [0.1, 1.24, 1.24], color: jcol(!fwd), alpha: 0.6, id: "J1", edge: false });
  prims.push({ k: "box", c: [0, 0, 0], s: [on ? 0.06 : fwd ? 0.34 : 0.1, 1.24, 1.24], color: jcol(fwd && !on), alpha: 0.6, id: "J2", edge: false });
  prims.push({ k: "box", c: [1.3, 0, 0], s: [0.1, 1.24, 1.24], color: jcol(!fwd), alpha: 0.6, id: "J3", edge: false });
  prims.push({ k: "box", c: [-2.75, 0, 0], s: [0.2, 1.2, 1.2], color: "#9ca3af" }, { k: "box", c: [2.75, 0, 0], s: [0.2, 1.2, 1.2], color: "#9ca3af" }, { k: "box", c: [0.9, 0.95, 0], s: [0.25, 0.7, 0.3], color: "#9ca3af", id: "G" });
  prims.push({ k: "text", p: [-3.1, 0.95, 0], text: "A anode" }, { k: "text", p: [3.1, 0.95, 0], text: "K cathode" }, { k: "text", p: [0.9, 1.6, 0], text: `G gate${igNow > 0 ? ` ${igNow.toFixed(1)} mA` : ""}`, color: igNow > 0 ? "#b45309" : "#1f2937" });
  for (const [id, x] of L) prims.push({ k: "text", p: [x, -0.95, 0.7], text: id, size: 11.5 });
  for (const [n, x] of [["J1", -1.3], ["J2", 0], ["J3", 1.3]] as const) prims.push({ k: "text", p: [x, 0.95, 0.7], text: n, size: 10.5, color: "#854d0e" });
  for (const d of dots.current) prims.push({ k: "sphere", p: [d.x, d.y, d.z], r: 0.07, color: "#1d4ed8" });
  if (pulse > 0) prims.push({ k: "arrow", a: [0.9, 2.2, 0], b: [0.9, 1.35, 0], color: "#d97706", w: 3 });

  const PARTS: Record<string, [string, string]> = {
    P1: ["P1 (anode side)", "The outer P layer. The anode terminal connects here."], N1: ["N1", "Inner N layer."],
    P2: ["P2 (gate layer)", "Inner P layer. The gate terminal connects here, so a small gate current can start conduction."], N2: ["N2 (cathode side)", "The outer N layer. The cathode connects here."],
    J1: ["Junction J1", fwd ? "Forward biased when the anode is positive." : "Reverse biased when the cathode is positive: blocks."],
    J2: ["Junction J2: the key", on ? "Broken down: the SCR is ON and J2 no longer blocks." : fwd ? "Reverse biased in forward blocking. It is the one junction stopping current, until break-over or a gate trigger." : "Forward biased in reverse blocking."],
    J3: ["Junction J3", fwd ? "Forward biased when the anode is positive." : "Reverse biased when the cathode is positive: blocks."],
    G: ["Gate (G)", "A small gate current lowers the break-over voltage. Once the SCR is ON, the gate loses control: it stays ON even if the gate current is removed (latching)."],
  };

  const igs = [0, 1, 2];
  const curves = igs.map((g) => ({ pts: [...range(0, vbo(g), 40).map((v) => [v, 0.02 + (v / vbo(g)) * 0.03] as [number, number]), [vbo(g), 0.05] as [number, number]], color: "#d97706", label: `I_G=${g}`, hi: Math.abs(g - igNow) < 0.5 }));
  curves.push({ pts: [[0, 0], [VON, 0.012], [VON + 0.5, 0.5]], color: "#059669", label: "ON", hi: true });
  curves.push({ pts: [[0, 0], [-440, -0.02], [-452, -0.4]], color: "#7c3aed", label: "", hi: true });

  const cap: [string, React.ReactNode] = revBreak ? ["Reverse breakdown: danger", <>The reverse voltage passed V<sub>RBO</sub>, so J1 and J3 broke down (avalanche). A real SCR could be damaged here.</>]
    : vs < 0 ? ["Reverse blocking", <>The cathode is positive. J1 and J3 are reverse biased (red), so only a tiny leakage flows. The gate can't turn it ON in this direction.</>]
      : on ? ["ON: forward conduction", <>J2 has broken down, so all four layers conduct. The SCR drops only about 1 V and the load sets the current: {(iOn * 1e3).toFixed(0)} mA. <b>Remove the gate current: it stays ON</b> (latching). It turns OFF only if the current falls below the holding current I<sub>H</sub> = 10 mA.</>]
        : ["Forward blocking (OFF)", <>The anode is positive, but J2 is reverse biased (red) and blocks. Only a tiny leakage flows until V<sub>AK</sub> reaches the break-over voltage V<sub>BO</sub> = {vbo(igNow).toFixed(0)} V. A gate current lowers V<sub>BO</sub>.</>];

  return (
    <LabFrame title="SCR (thyristor)">
      <Scene3D prims={prims} height={300} selected={sel} onPick={setSel} caption="3D four-layer PNPN SCR" />
      <PartInfo parts={PARTS} sel={sel} onSel={setSel} />
      <div className="lab-legend"><span>🟥 junction blocking (reverse biased)</span><span>🟨 junction passing (forward biased)</span><span><i className="lab-k e" /> current carriers (only when ON)</span></div>
      <Controls playing={playing} setPlaying={setPlaying} slow={slow} setSlow={setSlow}>
        <button type="button" className="lab-btn is-go" onClick={() => setPulse((p) => p + 1)}>⚡ Pulse the gate</button>
        <button type="button" className="lab-btn" onClick={() => { setVs(0); }}>Cut the supply to 0 V</button>
      </Controls>
      <div className="lab-grid2">
        <Slider id="scr-v" label="Supply voltage (anode to cathode)" value={vs} min={-500} max={500} step={1} onChange={setVs} fmt={(x) => `${x} V`} />
        <Slider id="scr-ig" label="Gate current I_G (steady)" value={ig} min={0} max={2} step={0.05} onChange={setIg} fmt={(x) => `${x.toFixed(2)} mA`} />
      </div>
      <div className="lab-grid2">
        <Plot title="V-I characteristics (current not to scale)" xr={[-500, 450]} yr={[-0.45, 0.55]} xl="V_AK (V)" yl="I_A" curves={curves} dot={[on ? VON : Math.max(-460, vs), on ? Math.min(0.5, 0.02 + iOn) : vs >= 0 ? 0.02 + (vs / vbo(igNow)) * 0.03 : revBreak ? -0.4 : -0.02 * (-vs / 450)]} marks={[{ x: vbo(igNow), label: `V_BO ${vbo(igNow).toFixed(0)} V`, color: "#d97706" }, { x: VRBO, label: "V_RBO", color: "#7c3aed" }]} />
        <Meters items={[["State", on ? "ON (latched)" : vs >= 0 ? "OFF (forward blocking)" : revBreak ? "reverse breakdown" : "OFF (reverse blocking)"], ["Anode current", on ? `${(iOn * 1e3).toFixed(0)} mA` : revBreak ? "large" : "≈ μA leakage"], ["V across SCR", on ? "≈ 1 V" : `${va} V`], ["Break-over V_BO", `${vbo(igNow).toFixed(0)} V`], ["Holding current I_H", "10 mA"]]} />
      </div>
      <StepBox t={cap[0]} d={cap[1]} />
      <Stages
        see={<p>Set the supply to +100 V: OFF. Press <b>Pulse the gate</b>: it snaps ON and stays ON after the pulse ends.</p>}
        explore={<ul><li>With the gate at 0, slide the supply up to 400 V: it turns ON by itself (break-over).</li><li>Raise the steady gate current: V<sub>BO</sub> drops, so it turns ON at a lower voltage.</li><li>While ON, slowly lower the supply. At about 11 V the current falls below 10 mA and it turns OFF.</li><li>Go negative: reverse blocking, and the gate can't help.</li></ul>}
        understand={<ul><li>Four layers, three junctions. In the forward direction, the middle junction J2 is the "lock".</li><li>Either push really hard (break-over) or give a small kick at the gate, and the lock breaks.</li><li>Once ON, it holds itself ON like a latch, until the current is starved below the holding current.</li></ul>}
        science={<ul><li>Reverse blocking: J1, J3 reverse; small leakage; avalanche at V<sub>RBO</sub>.</li><li>Forward blocking: J1, J3 forward, J2 reverse; small leakage until V<sub>BO</sub>.</li><li>Forward conduction: at V<sub>BO</sub> (or with gate trigger), J2 breaks down; voltage falls to about 1 V; current limited by the load.</li><li>Higher I<sub>G</sub> → lower V<sub>BO</sub>. Holding current I<sub>H</sub>: minimum anode current to stay ON. Latching current I<sub>L</sub>: minimum to latch at turn-on.</li></ul>}
        exam={<p><b>U4 Essay 1</b>: structure (PNPN, J1-J2-J3, A-K-G) → V-I graph like the one here → (i) reverse blocking, (ii) forward blocking, (iii) forward conduction, with V<sub>BO</sub>, effect of I<sub>G</sub>, I<sub>H</sub> and I<sub>L</sub>.</p>}
      />
<RealCheck rows={[["Turn-on time", "instant", "a few microseconds"], ["Break-over voltage", "400 V", "tens of volts to several kV, depending on the SCR"], ["Holding current", "10 mA", "a few mA to tens of mA"], ["Layers", "equal sizes", "the layers have different thicknesses and doping"]]} />
      <Note>a bar model of the four layers; the V-I graph is drawn with a squeezed current scale so the μA leakage and the mA ON current both show; V_BO, I_H and V_RBO are typical values.</Note>
    </LabFrame>
  );
}
