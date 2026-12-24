"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { Controls, LabFrame, Meters, Note, Slider, Stages, StepBox, useClock, RealCheck, type Cue } from "@/components/lab/lab-kit";
import { PartInfo, Prim, Scene3D } from "@/components/lab/scene3d";
import { Plot, range } from "@/components/lab/plot";

/*
 * Visual Lab · LED, photodiode and solar cell (U4 SA 2, Essays 4, 6, 7).
 * LED: photon energy ≈ E_g, λ(μm) = 1.24 / E_g(eV); turns on when V reaches about E_g/q.
 * Photodiode: reverse current = dark current + photocurrent ∝ light intensity, nearly independent of reverse voltage.
 * Solar cell: I = I_SC − I_0(e^(V/V_T) − 1) with I_SC ∝ light (30 mA at full sun), V_OC ≈ 0.55 V; load line V = I·R.
 */

type Mode = "led" | "photo" | "solar";
const MATS = [
  { id: "gaas", name: "GaAs", eg: 1.43, color: "#7f1d1d", note: "infrared (remote controls)" },
  { id: "gaasp", name: "GaAsP", eg: 1.9, color: "#ef4444", note: "red" },
  { id: "gap", name: "GaP", eg: 2.2, color: "#22c55e", note: "green" },
  { id: "ingan", name: "InGaN / GaN", eg: 2.7, color: "#3b82f6", note: "blue (white LEDs use blue + phosphor)" },
] as const;
type Ph = { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number };
type Pair = { x: number; y: number; z: number; ex: number; hx: number; t: number };

export function LightLab({ initial = "led", cue }: { initial?: Mode; cue?: Cue }) {
  const [mode, setMode] = React.useState<Mode>(initial);
  const [mat, setMat] = React.useState(1);
  const [vf, setVf] = React.useState(2.1);
  const [light, setLight] = React.useState(60);
  const [vr, setVr] = React.useState(5);
  const [rload, setRload] = React.useState(18);
  const [sel, setSel] = React.useState<string | null>(null);
  const [playing, setPlaying] = React.useState(true); const [slow, setSlow] = React.useState(false);
  const [t] = useClock(playing, slow);
  const phs = React.useRef<Ph[]>([]); const pairs = React.useRef<Pair[]>([]); const last = React.useRef(0); const acc = React.useRef(0);

  React.useEffect(() => { if (!cue) return; if (cue.mode) { setMode(cue.mode as Mode); phs.current = []; pairs.current = []; } if (typeof cue.mat === "number") setMat(cue.mat); if (typeof cue.vf === "number") setVf(cue.vf); if (typeof cue.light === "number") setLight(cue.light); if (typeof cue.sel === "string") setSel(cue.sel); }, [cue]);
  const m = MATS[mat];
  const lam = 1.24 / m.eg; // μm
  const ledI = Math.max(0, (vf - (m.eg - 0.15)) / 0.025) * 1; // mA, ~25 Ω dynamic
  const ledImA = Math.min(30, ledI);
  const dark = 0.005, photoI = dark + 0.8 * (light / 100) * (1 + 0.002 * vr); // μA·10 scale → shown as μA
  const isc = 30 * (light / 100), i0 = 30 * Math.exp(-0.55 / 0.026);
  const sI = (v: number) => Math.max(0, isc - i0 * (Math.exp(v / 0.026) - 1));
  // operating point of the solar cell with load R (Ω): solve I = sI(V), V = I R/1000 (I in mA)
  let vOp = 0; for (let k = 0; k < 60; k++) { const vv = (sI(vOp) * rload) / 1000; vOp = vOp + (vv - vOp) * 0.5; }
  const iOp = sI(vOp), pOp = vOp * iOp;
  const voc = 0.026 * Math.log(1 + isc / i0);
  const mpp = range(0, Math.max(0.01, voc), 200).reduce((b, v) => (v * sI(v) > b[0] ? [v * sI(v), v] : b), [0, 0]);

  // particles
  const dt = Math.max(0, Math.min(0.05, t - last.current)); last.current = t;
  if (dt > 0) {
    if (mode === "led") {
      acc.current += ledImA * 1.2 * dt;
      while (acc.current >= 1) { acc.current -= 1; const x = (Math.random() - 0.5) * 2.6, z = (Math.random() - 0.5) * 1.6; const a = Math.random() * Math.PI * 2, s = 0.5 + Math.random() * 0.8; phs.current.push({ x, y: 0.42, z, vx: Math.cos(a) * 0.5, vy: 1.6 + Math.random(), vz: Math.sin(a) * s * 0.5, life: 0 }); }
      for (const p of phs.current) { p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.life += dt; }
      phs.current = phs.current.filter((p) => p.life < 1.3).slice(-120);
    } else {
      acc.current += (light / 100) * 9 * dt;
      while (acc.current >= 1) { acc.current -= 1; const x = (Math.random() - 0.5) * 3, z = (Math.random() - 0.5) * 1.6; phs.current.push({ x, y: 2.4, z, vx: 0, vy: -3, vz: 0, life: 0 }); }
      const jy = mode === "solar" ? 0.35 : 0;
      for (const p of phs.current) { p.y += p.vy * dt; p.life += dt; if (p.y < jy) { pairs.current.push({ x: p.x, y: jy, z: p.z, ex: 0, hx: 0, t: 0 }); p.life = 99; } }
      phs.current = phs.current.filter((p) => p.life < 3).slice(-80);
      for (const q of pairs.current) q.t += dt;
      pairs.current = pairs.current.filter((q) => q.t < 1.1).slice(-80);
    }
  }

  const prims: Prim[] = [];
  let PARTS: Record<string, [string, string]> = {};
  if (mode === "led") {
    prims.push({ k: "box", c: [0, -0.4, 0], s: [3, 1.2, 1.8], color: "#93c5fd", alpha: 0.5, id: "n" });
    prims.push({ k: "box", c: [0, 0.32, 0], s: [3, 0.24, 1.8], color: "#f9a8d4", alpha: 0.6, id: "p" });
    prims.push({ k: "box", c: [0, 0.2, 0], s: [3.02, 0.06, 1.82], color: "#facc15", alpha: 0.7, id: "j", edge: false });
    prims.push({ k: "box", c: [0, 0.5, 0], s: [0.5, 0.12, 0.5], color: "#9ca3af", id: "top" }, { k: "box", c: [0, -1.06, 0], s: [3, 0.12, 1.8], color: "#9ca3af", id: "bot" });
    prims.push({ k: "prism", a: [0, -1.1, 0], b: [0, 2.2, 0], r: 2.1, n: 18, color: "#e0f2fe", alpha: 0.12, id: "dome" });
    for (const p of phs.current) prims.push({ k: "sphere", p: [p.x, p.y, p.z], r: 0.07, color: m.color, glow: true });
    prims.push({ k: "text", p: [0, 0.95, 0], text: "anode (+)" }, { k: "text", p: [1.9, 0.32, 0.9], text: "thin P layer", size: 11 }, { k: "text", p: [1.9, -0.4, 0.9], text: "N substrate", size: 11 }, { k: "text", p: [0, -1.45, 0], text: "cathode (−)" });
    PARTS = { p: ["Thin P layer", "Grown thin on top of the N substrate so that light made at the junction can escape."], n: ["N-type substrate", "Supplies electrons that are injected across the junction."], j: ["Junction (where light is made)", "Electrons fall into holes here (recombination) and each gives out a photon with energy about E_g."], top: ["Anode contact", "Small, so it doesn't block the light."], bot: ["Cathode contact", "Full metal contact underneath."], dome: ["Epoxy dome lens", "Transparent cover that protects the chip and focuses the light."] };
  } else if (mode === "photo") {
    prims.push({ k: "box", c: [0, 0.45, 0], s: [3.2, 0.5, 1.8], color: "#f9a8d4", alpha: 0.5, id: "p" }, { k: "box", c: [0, -0.55, 0], s: [3.2, 1, 1.8], color: "#93c5fd", alpha: 0.5, id: "n" });
    prims.push({ k: "box", c: [0, -0.02, 0], s: [3.22, 0.18 + vr * 0.025, 1.82], color: "#facc15", alpha: 0.45, edge: false, id: "dep" });
    prims.push({ k: "box", c: [0, 1.05, 0], s: [3.2, 0.06, 1.8], color: "#e0f2fe", alpha: 0.35, id: "win" });
    for (const p of phs.current) prims.push({ k: "sphere", p: [p.x, p.y, p.z], r: 0.06, color: "#facc15", glow: true });
    for (const q of pairs.current) { prims.push({ k: "sphere", p: [q.x, q.y - q.t * 0.9, q.z], r: 0.07, color: "#1d4ed8" }, { k: "sphere", p: [q.x, q.y + q.t * 0.5, q.z], r: 0.07, color: "#db2777", hole: true }); }
    prims.push({ k: "text", p: [0, 1.5, 0], text: "light in through the window" }, { k: "text", p: [2.1, 0.45, 0.9], text: "P", size: 12 }, { k: "text", p: [2.1, -0.6, 0.9], text: "N", size: 12 });
    PARTS = { win: ["Window / lens", "Lets light fall on the junction."], p: ["P region", "Holes made by light are swept here."], n: ["N region", "Electrons made by light are swept here."], dep: ["Depletion region", "Reverse bias widens it. Light makes electron-hole pairs here, and the field sweeps them across: that's the photocurrent."] };
  } else {
    prims.push({ k: "box", c: [0, -0.5, 0], s: [3.4, 1.4, 2], color: "#f9a8d4", alpha: 0.45, id: "p" }, { k: "box", c: [0, 0.35, 0], s: [3.4, 0.3, 2], color: "#93c5fd", alpha: 0.55, id: "n" });
    prims.push({ k: "box", c: [0, 0.2, 0], s: [3.42, 0.08, 2.02], color: "#facc15", alpha: 0.6, edge: false, id: "j" });
    prims.push({ k: "box", c: [0, 0.54, 0], s: [3.4, 0.06, 2], color: "#1e3a8a", alpha: 0.35, id: "ar" });
    for (let k = -3; k <= 3; k++) prims.push({ k: "box", c: [k * 0.5, 0.62, 0], s: [0.06, 0.06, 2], color: "#9ca3af", id: "grid" });
    prims.push({ k: "box", c: [0, 0.62, -0.9], s: [3.4, 0.07, 0.12], color: "#9ca3af", id: "grid" });
    prims.push({ k: "box", c: [0, -1.26, 0], s: [3.4, 0.12, 2], color: "#9ca3af", id: "back" });
    for (const p of phs.current) prims.push({ k: "sphere", p: [p.x, p.y, p.z], r: 0.06, color: "#facc15", glow: true });
    for (const q of pairs.current) { prims.push({ k: "sphere", p: [q.x, q.y + q.t * 0.25, q.z], r: 0.07, color: "#1d4ed8" }, { k: "sphere", p: [q.x, q.y - q.t * 1.2, q.z], r: 0.07, color: "#db2777", hole: true }); }
    prims.push({ k: "text", p: [0, 2.6, 0], text: `sunlight ${light}%` }, { k: "text", p: [2.3, 0.35, 1], text: "thin N layer", size: 11 }, { k: "text", p: [2.3, -0.5, 1], text: "P base", size: 11 });
    PARTS = { grid: ["Finger grid (top contact)", "Thin metal fingers collect electrons but leave gaps so light gets in."], ar: ["Anti-reflection coating", "Stops light bouncing off the top, so more of it gets in."], n: ["Thin N layer", "Kept thin so light reaches the junction. Electrons collect here (−)."], j: ["PN junction", "Its built-in field separates the pairs: electrons to N, holes to P. No battery needed."], p: ["P base", "Holes collect here (+)."], back: ["Back contact", "A full metal sheet: the + terminal."] };
  }

  let body: React.ReactNode = null; let cap: [string, React.ReactNode] = ["", ""]; let stages: React.ReactNode = null;
  if (mode === "led") {
    body = (
      <>
        <div className="lab-controls">{MATS.map((x, k) => <button key={x.id} type="button" className={cn("lab-btn", mat === k && "is-on")} onClick={() => { setMat(k); setVf(Math.max(vf, x.eg + 0.25)); }}><i className="lab-swatch" style={{ background: x.color }} /> {x.name}</button>)}</div>
        <Slider id="led-v" label="Forward voltage" value={vf} min={0} max={3.5} step={0.01} onChange={setVf} fmt={(x) => `${x.toFixed(2)} V`} />
        <Meters items={[["Band gap E_g", `${m.eg} eV`], ["Wavelength λ = 1.24/E_g", `${(lam * 1000).toFixed(0)} nm`], ["Colour", m.note], ["Current", `${ledImA.toFixed(1)} mA`]]} />
      </>
    );
    cap = ledImA <= 0 ? ["Below turn-on: no light", <>The forward voltage hasn't reached about E<sub>g</sub>/q ({(m.eg - 0.15).toFixed(2)} V), so almost no electrons are injected and nothing recombines.</>]
      : ["Electroluminescence", <>Forward bias injects electrons from N and holes from P into the junction. Each electron <b>falls</b> from the conduction band into a hole in the valence band and gives out its energy (≈ E<sub>g</sub> = {m.eg} eV) as a photon of λ ≈ {(lam * 1000).toFixed(0)} nm. More current → more recombinations → brighter.</>];
    stages = <Stages
      see={<p>Raise the voltage until photons start flying out of the junction. Then switch materials and watch the colour change.</p>}
      explore={<ul><li>Bigger band gap → bluer light (shorter λ) and it needs a higher voltage to switch on.</li><li>GaAs gives infrared: invisible to us, used in TV remotes.</li></ul>}
      understand={<ul><li>An electron at a high step drops to a low step and lets go of the energy as a tiny flash of light.</li><li>The size of the drop (the band gap) decides the colour.</li><li>Silicon mostly gives the energy as heat; materials like GaAs and GaP give light.</li></ul>}
      science={<ul><li>Electroluminescence in a forward-biased PN junction of direct band-gap material.</li><li>λ = hc/E<sub>g</sub>, λ(μm) ≈ 1.24/E<sub>g</sub>(eV).</li><li>Materials: GaAs (IR), GaAsP (red/yellow), GaP (red/green), GaN/InGaN (blue/white).</li><li>Advantages over lamps: low power, high efficiency, long life (50,000–100,000 h), fast switching, small, rugged.</li></ul>}
      exam={<ul><li><b>U4 SA 2</b>: two advantages: low power + high efficiency; long life (also fast, small, rugged).</li><li><b>U4 Essay 4</b>: construction (thin P on N substrate, contacts, epoxy dome, from the 3D model) → working (injection, recombination, photon) → λ = 1.24/E<sub>g</sub> → materials and colours → advantages, applications.</li></ul>} />;
  } else if (mode === "photo") {
    const curves = [0, 25, 50, 75, 100].map((L) => ({ pts: range(0, 20, 40).map((x) => [x, dark + 0.8 * (L / 100) * (1 + 0.002 * x)] as [number, number]), color: "#d97706", label: L ? `${L}%` : "dark", hi: Math.abs(L - light) < 13 }));
    body = (
      <>
        <div className="lab-grid2">
          <div className="grid gap-2">
            <Slider id="pd-l" label="Light intensity" value={light} min={0} max={100} step={1} onChange={setLight} fmt={(x) => `${x}%`} />
            <Slider id="pd-v" label="Reverse voltage" value={vr} min={0} max={20} step={0.5} onChange={setVr} fmt={(x) => `${x} V`} />
            <Meters items={[["Reverse current", `${(photoI * 100).toFixed(1)} μA`], ["Dark current", `${(dark * 100).toFixed(1)} μA`], ["Proportional to", "light intensity"]]} />
          </div>
          <Plot title="Reverse current vs reverse voltage" xr={[0, 20]} yr={[0, 0.9]} xl="reverse V (V)" yl="I (×100 μA)" curves={curves} dot={[vr, photoI]} />
        </div>
      </>
    );
    cap = light === 0 ? ["In the dark: only dark current", <>With no light, only the tiny reverse saturation current flows (the <b>dark current</b>).</>]
      : ["Light makes the current", <>Each photon with energy ≥ E<sub>g</sub> breaks a bond in or near the depletion region, making an electron-hole pair. The reverse-bias field sweeps electrons to N and holes to P, so the reverse current rises. <b>Double the light, double the current</b>; the voltage hardly matters (flat lines).</>];
    stages = <Stages
      see={<p>Turn the light from 0 to 100% and watch pairs appear in the yellow layer and split apart.</p>}
      explore={<ul><li>Change the reverse voltage: the current barely moves. Change the light: it moves a lot.</li></ul>}
      understand={<ul><li>The junction is held in reverse, so normally nothing flows.</li><li>Light knocks out new carriers right where the field is, and the field grabs them. More light = more current.</li></ul>}
      science={<ul><li>Operated in reverse bias; dark current a few nA/μA.</li><li>Photocurrent I<sub>λ</sub> ∝ light intensity, almost independent of V<sub>R</sub>.</li><li>Fast response, high sensitivity; uses: light meters, optical communication receivers, smoke detectors, barcode scanners.</li></ul>}
      exam={<p><b>U4 Essay 7</b>: construction (PN/PIN, window or lens, large junction) → in darkness (dark current) → with light (pairs, swept by the reverse field, current rises) → I ∝ intensity → characteristic curves like these → applications.</p>} />;
  } else {
    const ff = mpp[0] / Math.max(1e-6, voc * isc);
    body = (
      <>
        <div className="lab-grid2">
          <div className="grid gap-2">
            <Slider id="sc-l" label="Sunlight" value={light} min={0} max={100} step={1} onChange={setLight} fmt={(x) => `${x}%`} />
            <Slider id="sc-r" label="Load resistance" value={rload} min={1} max={200} step={1} onChange={setRload} fmt={(x) => `${x} Ω`} />
            <Meters items={[["Open-circuit V_OC", `${voc.toFixed(2)} V`], ["Short-circuit I_SC", `${isc.toFixed(1)} mA`], ["At your load", `${vOp.toFixed(2)} V, ${iOp.toFixed(1)} mA`], ["Power", `${pOp.toFixed(1)} mW (max ${mpp[0].toFixed(1)})`], ["Fill factor", ff ? ff.toFixed(2) : "—"]]} />
          </div>
          <Plot title="I-V curve and your load line" xr={[0, 0.65]} yr={[0, 32]} xl="V (V)" yl="I (mA)" curves={[{ pts: range(0, 0.65, 200).map((v) => [v, sI(v)] as [number, number]), color: "#d97706", label: "cell" }]} line={[0, 0, 0.65, (0.65 * 1000) / rload, "#7c3aed", "load"]} dot={[vOp, iOp]} marks={[{ x: mpp[1], label: "max power", color: "#059669" }]} />
        </div>
      </>
    );
    cap = light === 0 ? ["No light, no power", <>Without photons there are no new pairs, so no current and no voltage.</>]
      : ["Photovoltaic effect", <>Photons break bonds near the junction, making electron-hole pairs. The junction's <b>built-in field</b> pushes electrons up into the N layer and holes down into the P base, so a voltage appears ({voc.toFixed(2)} V open circuit). Connect a load and current flows: {iOp.toFixed(1)} mA, {pOp.toFixed(1)} mW.</>];
    stages = <Stages
      see={<p>Watch sunlight hit the cell: each photon makes a pair, electrons go up (blue), holes go down (pink).</p>}
      explore={<ul><li>More sunlight → much more current (I<sub>SC</sub>), but only a little more voltage.</li><li>Move the load until the dot sits on the green "max power" line.</li></ul>}
      understand={<ul><li>A solar cell is a photodiode with no battery: the junction's own field does the separating.</li><li>Electrons piling up on top and holes at the bottom make the top − and the bottom +, like a battery.</li></ul>}
      science={<ul><li>Large-area Si (or GaAs, CdTe) junction; thin N on P base; finger grid, anti-reflection coating, back contact.</li><li>V<sub>OC</sub> ≈ 0.5–0.6 V for Si; I<sub>SC</sub> ∝ light; fill factor FF = P<sub>max</sub>/(V<sub>OC</sub>I<sub>SC</sub>); efficiency η = P<sub>max</sub>/P<sub>in</sub>.</li><li>Uses: calculators, satellites, solar panels, street lights.</li></ul>}
      exam={<p><b>U4 Essay 6</b>: definition (light → electricity, photovoltaic effect) → construction (labelled from the 3D model) → working (pairs, built-in field separates, V<sub>OC</sub>, load current) → V-I characteristic with V<sub>OC</sub>, I<sub>SC</sub>, max power point → applications.</p>} />;
  }

  return (
    <LabFrame title="Light and junctions" modes={[["led", "LED"], ["photo", "Photodiode"], ["solar", "Solar cell"]]} mode={mode} onMode={(x) => { setMode(x as Mode); phs.current = []; pairs.current = []; setSel(null); }}>
      <Scene3D key={mode} prims={prims} height={300} selected={sel} onPick={setSel} pitch0={0.35} caption={`3D ${mode} model`} />
      <PartInfo parts={PARTS} sel={sel} onSel={setSel} />
      <div className="lab-legend">{mode === "led" ? <span><i className="lab-k" style={{ background: m.color }} /> photon ({m.note})</span> : <><span>🟡 photon</span><span><i className="lab-k e" /> electron</span><span><i className="lab-k h" /> hole</span></>}</div>
      <Controls playing={playing} setPlaying={setPlaying} slow={slow} setSlow={setSlow} />
      {body}
      <StepBox t={cap[0]} d={cap[1]} />
      {stages}
<RealCheck rows={[["Photons", "slow glowing dots", "travel at the speed of light (3×10⁸ m/s)"], ["Colour vs E_g", "λ = 1.24/E_g", "real: red ≈ 650 nm, green ≈ 565 nm, blue ≈ 460 nm"], ["Photocurrent", "tens of μA", "nA to mA depending on area and light"], ["Solar cell V_OC", "≈ 0.55 V", "0.5–0.6 V per silicon cell: real"]]} />
      <Note>{mode === "led" ? "photons drawn as dots; turn-on is taken as about E_g − 0.15 V with a 25 Ω series resistance." : mode === "photo" ? "a few dots stand in for many pairs; the current scale is illustrative." : "an ideal one-diode cell model with I_SC = 30 mA at full sun and V_OC ≈ 0.55 V."}</Note>
    </LabFrame>
  );
}
