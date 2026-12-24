"use client";

import * as React from "react";
import { Controls, LabFrame, Meters, Note, Slider, Stages, StepBox, Toggle, useClock, RealCheck, type Cue } from "@/components/lab/lab-kit";
import { PartInfo, Prim, Scene3D, V3 } from "@/components/lab/scene3d";

/*
 * Visual Lab · Inside the transistor (U2 SA 1, Essays 1, 6, 7).
 * A 3D NPN/PNP bar: emitter (heavily doped, medium size), base (very thin, lightly doped), collector (largest, moderately doped).
 * Active region: E-B junction forward biased, C-B junction reverse biased. I_C = β I_B, I_E = I_B + I_C, α = I_C / I_E.
 * Carriers drawn: roughly one in 20 recombines in the base so you can see it; in a real transistor with β = 100 it is about one in 100.
 */

type Kind = "npn" | "pnp";
type Car = { x: number; y: number; z: number; s: number; rec: boolean; up: number };

const N_COL = "#93c5fd", P_COL = "#f9a8d4", METAL = "#9ca3af";
const EX: [number, number] = [-3.2, -0.9], BX: [number, number] = [-0.9, -0.45], CX: [number, number] = [-0.45, 3.2];

export function BjtLab({ cue }: { cue?: Cue } = {}) {
  const [kind, setKind] = React.useState<Kind>("npn");
  const [ib, setIb] = React.useState(20); // μA
  const [beta, setBeta] = React.useState(100);
  const [playing, setPlaying] = React.useState(true);
  const [slow, setSlow] = React.useState(false);
  const [sel, setSel] = React.useState<string | null>(null);
  const [showDep, setShowDep] = React.useState(true);
  const [t] = useClock(playing, slow);
  const cars = React.useRef<Car[]>([]); const last = React.useRef(0); const acc = React.useRef(0); const flashes = React.useRef<{ p: V3; t: number }[]>([]);

  React.useEffect(() => { if (!cue) return; if (cue.kind) setKind(cue.kind as Kind); if (typeof cue.ib === "number") setIb(cue.ib); if (typeof cue.beta === "number") setBeta(cue.beta); if (typeof cue.sel === "string") setSel(cue.sel); if (typeof cue.dep === "boolean") setShowDep(cue.dep); }, [cue]);
  const ic = (beta * ib) / 1000, ie = ic + ib / 1000, alpha = ic / ie; // mA
  const npn = kind === "npn";
  const carCol = npn ? "#1d4ed8" : "#db2777";

  // particle update
  const dt = Math.max(0, Math.min(0.05, t - last.current)); last.current = t;
  if (dt > 0) {
    acc.current += (ib / 50) * 14 * dt;
    while (acc.current >= 1) {
      acc.current -= 1;
      cars.current.push({ x: EX[0] + 0.1, y: (Math.random() - 0.5) * 0.9, z: (Math.random() - 0.5) * 0.9, s: 1.6 + Math.random() * 0.4, rec: Math.random() < 1 / 20, up: 0 });
    }
    for (const c of cars.current) {
      if (c.rec && c.x > BX[0] + 0.15) { if (c.up === 0) flashes.current.push({ p: [c.x, c.y, c.z], t: 0 }); c.up += dt; c.x = (BX[0] + BX[1]) / 2; c.y += dt * 1.6; continue; }
      const inDep = c.x > BX[1] - 0.05 && c.x < CX[0] + 0.5; // swept across the C-B junction
      const inBase = c.x > BX[0] && c.x <= BX[1] - 0.05;
      const mu = npn ? 1 : 0.4; // holes are slower than electrons
      c.x += dt * c.s * mu * (inDep ? 2.6 : inBase ? 0.45 : 1);
      if (inBase) { c.y = Math.max(-0.5, Math.min(0.5, c.y + (Math.random() - 0.5) * 0.12)); c.z = Math.max(-0.5, Math.min(0.5, c.z + (Math.random() - 0.5) * 0.12)); } // diffusion: a random walk
    }
    cars.current = cars.current.filter((c) => c.x < CX[1] - 0.05 && c.y < 1.6).slice(-160);
    flashes.current.forEach((f) => (f.t += dt)); flashes.current = flashes.current.filter((f) => f.t < 0.5);
  }

  const reg = (k: "E" | "B" | "C"): string => (k === "B" ? (npn ? P_COL : N_COL) : npn ? N_COL : P_COL);
  const prims: Prim[] = [
    { k: "box", c: [(EX[0] + EX[1]) / 2, 0, 0], s: [EX[1] - EX[0], 1.2, 1.2], color: reg("E"), alpha: 0.42, id: "E" },
    { k: "box", c: [(BX[0] + BX[1]) / 2, 0, 0], s: [BX[1] - BX[0], 1.2, 1.2], color: reg("B"), alpha: 0.42, id: "B" },
    { k: "box", c: [(CX[0] + CX[1]) / 2, 0, 0], s: [CX[1] - CX[0], 1.2, 1.2], color: reg("C"), alpha: 0.42, id: "C" },
    // leads
    { k: "box", c: [-2.4, 0.95, 0], s: [0.35, 0.7, 0.35], color: METAL }, { k: "box", c: [-0.675, 0.95, 0], s: [0.22, 0.7, 0.3], color: METAL }, { k: "box", c: [2.2, 0.95, 0], s: [0.35, 0.7, 0.35], color: METAL },
    { k: "text", p: [-2.4, 1.6, 0], text: "E  emitter", color: "#1f2937" }, { k: "text", p: [-0.675, 1.95, 0], text: "B  base", color: "#1f2937" }, { k: "text", p: [2.2, 1.6, 0], text: "C  collector", color: "#1f2937" },
    { k: "text", p: [-2.05, -0.95, 0.7], text: npn ? "N+ (heavy)" : "P+ (heavy)", size: 11, bold: false }, { k: "text", p: [-0.675, -0.95, 0.7], text: npn ? "P (thin, light)" : "N (thin, light)", size: 11, bold: false }, { k: "text", p: [1.4, -0.95, 0.7], text: npn ? "N (moderate)" : "P (moderate)", size: 11, bold: false },
  ];
  if (showDep) {
    prims.push({ k: "box", c: [BX[0], 0, 0], s: [0.12, 1.24, 1.24], color: "#facc15", alpha: 0.55, id: "JE", edge: false });
    prims.push({ k: "box", c: [BX[1] + 0.25, 0, 0], s: [0.5, 1.24, 1.24], color: "#facc15", alpha: 0.45, id: "JC", edge: false });
  }
  for (const c of cars.current) prims.push({ k: "sphere", p: [c.x, c.y, c.z], r: 0.08, color: carCol, hole: !npn });
  for (const f of flashes.current) prims.push({ k: "sphere", p: f.p, r: 0.09 + f.t * 0.4, color: "#facc15", glow: true });
  // conventional current arrows on the leads
  const arr = (x: number, into: boolean, w: number, label: string): Prim[] => [{ k: "arrow", a: [x, into ? 2.6 : 1.35, 0], b: [x, into ? 1.35 : 2.6, 0], color: "#d97706", w }, { k: "text", p: [x + 0.55, 2.2, 0], text: label, color: "#b45309", size: 11.5 }];
  prims.push(...arr(-2.4, !npn, 2 + ie * 0.5, `I_E ${ie.toFixed(2)} mA`), ...arr(-0.675, npn, 1.5, `I_B ${ib} μA`), ...arr(2.2, npn, 2 + ic * 0.5, `I_C ${ic.toFixed(2)} mA`));

  const PARTS: Record<string, [string, string]> = {
    E: ["Emitter", `Heavily doped (${npn ? "N+" : "P+"}) and medium-sized. Its job is to SEND lots of majority carriers (${npn ? "electrons" : "holes"}) into the base. The E-B junction is forward biased.`],
    B: ["Base", `Very thin and lightly doped (${npn ? "P" : "N"}). Because it is thin and has few ${npn ? "holes" : "electrons"}, almost every carrier from the emitter crosses it before it can recombine. The few that do recombine make the small base current I_B.`],
    C: ["Collector", "The largest region, moderately doped. It COLLECTS the carriers that cross the base, and it is big so it can get rid of the heat. The C-B junction is reverse biased."],
    JE: ["E-B junction (forward biased)", "Thin depletion layer, low barrier. Carriers from the emitter are pushed across it into the base."],
    JC: ["C-B junction (reverse biased)", `Wide depletion layer with a strong field. Any ${npn ? "electron" : "hole"} that reaches it is swept straight into the collector. That's why I_C is almost as big as I_E.`],
  };

  const capT = ib === 0 ? "No base current: the transistor is OFF" : "Transistor action: a small I_B controls a big I_C";
  const capD = ib === 0
    ? <>With I<sub>B</sub> = 0 the E-B junction isn't forward biased enough to inject carriers, so almost no collector current flows (cut-off).</>
    : <>The emitter injects {npn ? "electrons" : "holes"} into the thin base. About 1 in {beta} recombines there (the flashes, drawn more often here), which is I<sub>B</sub>. The rest reach the reverse-biased C-B junction and are swept into the collector: I<sub>C</sub> = β I<sub>B</sub> = {beta} × {ib} μA = {ic.toFixed(2)} mA.</>;

  return (
    <LabFrame title="Inside the transistor" modes={[["npn", "NPN"], ["pnp", "PNP"]]} mode={kind} onMode={(m) => setKind(m as Kind)}>
      <Scene3D prims={prims} height={320} selected={sel} onPick={setSel} caption="3D NPN or PNP transistor with carriers flowing" />
      <PartInfo parts={PARTS} sel={sel} onSel={setSel} />
      <div className="lab-legend">
        {npn ? <span><i className="lab-k e" /> electron (majority carrier from the N emitter)</span> : <span><i className="lab-k h" /> hole (majority carrier from the P emitter)</span>}
        <span>🟡 flash = recombines in the base (I_B)</span><span><i className="lab-k cc" /> conventional current</span>
      </div>
      <Controls playing={playing} setPlaying={setPlaying} slow={slow} setSlow={setSlow}>
        <Toggle on={showDep} onClick={() => setShowDep((d) => !d)}>🟨 Depletion layers</Toggle>
      </Controls>
      <div className="lab-grid2">
        <Slider id="bjt-ib" label="Base current I_B" value={ib} min={0} max={50} step={1} onChange={setIb} fmt={(x) => `${x} μA`} />
        <Slider id="bjt-beta" label="Current gain β" value={beta} min={20} max={300} step={5} onChange={setBeta} />
      </div>
      <Meters items={[["I_B (small)", `${ib} μA`], ["I_C = β I_B", `${ic.toFixed(2)} mA`], ["I_E = I_B + I_C", `${ie.toFixed(2)} mA`], ["α = I_C / I_E", alpha ? alpha.toFixed(3) : "—"], ["β = α/(1−α)", String(beta)]]} />
      <StepBox t={capT} d={capD} />
      <Stages
        see={<p>Watch the {npn ? "blue dots" : "pink rings"} pour out of the emitter, race across the thin base and get swept into the collector. Spot the few that flash in the base.</p>}
        explore={<ul><li>Drag the model to turn it; tap each region to read about it.</li><li>Slide I<sub>B</sub> from 0 to 50 μA. Watch I<sub>C</sub>: it is about {beta}× bigger every time.</li><li>Change β: a better transistor (bigger β) gets more collector current from the same base current.</li><li>Switch to <b>PNP</b>: the same story with holes, and every current arrow flips.</li></ul>}
        understand={<ul><li>Think of the base as a very thin gate between two rooms. The emitter pushes a crowd in; the base is so thin that almost everyone walks straight through into the collector.</li><li>Only a few get caught in the base. That small "leak" is the base current, and it controls how many cross.</li><li>So a <b>small current at the base controls a big current at the collector</b>. That's transistor action.</li></ul>}
        science={<ul><li>Active region: E-B forward biased, C-B reverse biased.</li><li>I<sub>E</sub> = I<sub>B</sub> + I<sub>C</sub>; α = I<sub>C</sub>/I<sub>E</sub> (0.95–0.995); β = I<sub>C</sub>/I<sub>B</sub> (20–300).</li><li>β = α/(1 − α) and α = β/(1 + β).</li><li>Doping: emitter heaviest, base lightest and thinnest, collector moderate and largest.</li></ul>}
        exam={<ul><li><b>U2 SA 1</b> (draw NPN and label): the three regions here, E-B-C, with the symbol arrow on the emitter pointing out for NPN.</li><li><b>U2 Essay 1 / Essay 6</b> (construction and operation): regions and doping → biasing → carrier flow exactly as animated → I<sub>E</sub> = I<sub>B</sub> + I<sub>C</sub>.</li><li><b>U2 Essay 7</b> (α, β): use the meters to check β = α/(1−α).</li></ul>}
      />
<RealCheck rows={[["Base width", "about ⅙ of the bar", "about 1 μm, more than 100 times thinner than the collector"], ["Carrier path in the base", "wobbly (diffusion)", "diffusion: a random walk with a drift towards the collector"], ["Speed across the C-B junction", "a burst of speed", "swept by a strong field at up to ~10⁵ m/s"], ["Recombining in the base", "1 in 20", "about 1 in β (1 in 100 for β = 100)"], ["Holes vs electrons", "PNP holes move slower", "same: holes are about 3 times slower, so NPN transistors are faster"]]} />
      <Note>a 1-D bar instead of a real planar transistor; the base is drawn thicker than it really is so you can see inside it; about 1 carrier in 20 recombines on screen instead of 1 in β.</Note>
    </LabFrame>
  );
}
