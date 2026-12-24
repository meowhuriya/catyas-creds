"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { Controls, LabFrame, Meters, Note, Slider, Stages, StepBox, Toggle, useClock, RealCheck, type Cue } from "@/components/lab/lab-kit";
import { PartInfo, Prim, Scene3D } from "@/components/lab/scene3d";

/*
 * Visual Lab · FinFET, CNTFET and CMOS (U5 Essays 4, 5, 8).
 * FinFET: gate wraps the fin on three sides; drive current ∝ number of fins; OFF leakage much lower than planar (illustrative 1 nA vs 100 nA).
 * CNTFET: a single semiconducting carbon nanotube (1–2 nm) bridges source and drain; carriers move near-ballistically (no scattering).
 * CMOS inverter: pMOS to V_DD, nMOS to ground; exactly one is ON in each steady state, so almost no static current flows.
 */

type Mode = "fin" | "cnt" | "cmos";

export function NanoLab({ initial = "fin", cue }: { initial?: Mode; cue?: Cue }) {
  const [mode, setMode] = React.useState<Mode>(initial);
  const [vg, setVg] = React.useState(1);
  const [fins, setFins] = React.useState(2);
  const [peel, setPeel] = React.useState(false);
  const [planar, setPlanar] = React.useState(false);
  const [gate, setGate] = React.useState<"back" | "top" | "gaa">("gaa");
  const [vin, setVin] = React.useState<0 | 1>(0);
  const [blip, setBlip] = React.useState(0);
  const [sel, setSel] = React.useState<string | null>(null);
  const [playing, setPlaying] = React.useState(true); const [slow, setSlow] = React.useState(false);
  const [t] = useClock(playing, slow);
  const dots = React.useRef<{ x: number; f: number; y: number; z: number }[]>([]); const last = React.useRef(0); const acc = React.useRef(0);
  React.useEffect(() => { if (!blip) return; const id = setTimeout(() => setBlip(0), 700); return () => clearTimeout(id); }, [blip]);

  React.useEffect(() => { if (!cue) return; if (cue.mode) { setMode(cue.mode as Mode); dots.current = []; } if (typeof cue.vg === "number") setVg(cue.vg); if (typeof cue.peel === "boolean") setPeel(cue.peel); if (typeof cue.planar === "boolean") setPlanar(cue.planar); if (typeof cue.fins === "number") setFins(cue.fins); if (cue.gate) setGate(cue.gate as "back" | "top" | "gaa"); if (typeof cue.sel === "string") setSel(cue.sel); }, [cue]);
  const VT = 0.35;
  const onF = Math.max(0, vg - VT) / (1 - VT);
  const nFin = planar ? 1 : fins;
  const drive = mode === "fin" ? (planar ? 0.55 : 1) * nFin * onF ** 1.3 : mode === "cnt" ? onF ** 1.2 * (gate === "gaa" ? 1 : gate === "top" ? 0.8 : 0.6) : 0;

  const dt = Math.max(0, Math.min(0.05, t - last.current)); last.current = t;
  if (dt > 0 && mode !== "cmos") {
    acc.current += drive * 12 * dt;
    while (acc.current >= 1) { acc.current -= 1; dots.current.push({ x: -2.4, f: Math.floor(Math.random() * nFin), y: Math.random(), z: Math.random() - 0.5 }); }
    for (const d of dots.current) d.x += dt * (mode === "cnt" ? 4.2 : 2.2) * (1 + 0.4 * d.y);
    dots.current = dots.current.filter((d) => d.x < 2.4).slice(-150);
  }

  const prims: Prim[] = [];
  let PARTS: Record<string, [string, string]> = {};
  if (mode === "fin") {
    prims.push({ k: "box", c: [0, -0.5, 0], s: [5, 0.4, 3.2], color: "#cbd5e1", alpha: 0.6, id: "sub" });
    prims.push({ k: "box", c: [0, -0.22, 0], s: [5, 0.16, 3.2], color: "#e5e7eb", alpha: 0.5, id: "ox" });
    const zs = planar ? [0] : Array.from({ length: fins }, (_, k) => (k - (fins - 1) / 2) * 0.9);
    zs.forEach((z, k) => {
      const h = planar ? 0.12 : 1.1, w = planar ? 2.6 : 0.26;
      prims.push({ k: "box", c: [0, -0.14 + h / 2, z], s: [4.6, h, w], color: "#93c5fd", alpha: 0.5, id: "fin" });
      if (onF > 0) prims.push({ k: "box", c: [0, -0.14 + h / 2, z], s: [1.6, h * 0.98, w * 0.98], color: "#2563eb", alpha: 0.2 + 0.4 * onF, edge: false, id: "chan" });
      prims.push({ k: "box", c: [-1.9, -0.14 + h / 2, z], s: [0.8, h + 0.02, w + 0.02], color: "#60a5fa", alpha: 0.75, id: "sd" }, { k: "box", c: [1.9, -0.14 + h / 2, z], s: [0.8, h + 0.02, w + 0.02], color: "#60a5fa", alpha: 0.75, id: "sd" });
      if (k === 0) prims.push({ k: "text", p: [-1.9, h + 0.25, z], text: "source" }, { k: "text", p: [1.9, h + 0.25, z], text: "drain" });
    });
    if (!peel) {
      const spanZ = planar ? 2.7 : (fins - 1) * 0.9 + 0.7, h = planar ? 0.12 : 1.1;
      prims.push({ k: "box", c: [0, -0.14 + h + 0.12, 0], s: [1.6, 0.22, spanZ], color: "#9ca3af", alpha: 0.65, id: "gate" });
      if (!planar) zs.forEach((z) => { prims.push({ k: "box", c: [0, -0.14 + h / 2, z - 0.25], s: [1.6, h, 0.18], color: "#9ca3af", alpha: 0.55, id: "gate" }, { k: "box", c: [0, -0.14 + h / 2, z + 0.25], s: [1.6, h, 0.18], color: "#9ca3af", alpha: 0.55, id: "gate" }); });
      prims.push({ k: "text", p: [0, h + 0.55, 0], text: planar ? "gate (top side only)" : "gate wraps 3 sides" });
    }
    for (const d of dots.current) { const z = zs[Math.min(zs.length - 1, d.f)] ?? 0, h = planar ? 0.12 : 1.1; prims.push({ k: "sphere", p: [d.x, -0.14 + (planar ? 0.06 : 0.12 + d.y * (h - 0.24)), z + d.z * (planar ? 2 : 0.12)], r: 0.06, color: "#1d4ed8" }); }
    PARTS = { fin: ["Silicon fin (the channel)", "A thin, tall wall of silicon standing up from the substrate. Its two ends are the source and drain."], gate: ["Gate", planar ? "In a planar MOSFET the gate sits only on top of the channel." : "Wraps over the top and both sides of the fin (tri-gate), so it controls the channel from three sides: a 3D transistor."], chan: ["Channel", "Forms inside the fin when the gate voltage passes the threshold."], sd: ["Source and drain", "The two ends of the fin."], ox: ["Gate dielectric / insulating layer", "A thin high-k oxide between the gate and the fin."], sub: ["Substrate", "Bulk silicon or SOI the fins stand on."] };
  } else if (mode === "cnt") {
    prims.push({ k: "box", c: [-2.2, 0, 0], s: [0.8, 0.8, 1.2], color: "#d4a373", id: "sd" }, { k: "box", c: [2.2, 0, 0], s: [0.8, 0.8, 1.2], color: "#d4a373", id: "sd" });
    prims.push({ k: "text", p: [-2.2, 0.75, 0], text: "source" }, { k: "text", p: [2.2, 0.75, 0], text: "drain" });
    // nanotube: rings of carbon atoms
    const R = 0.26, rings = 22, per = 9;
    for (let i = 0; i < rings; i++) for (let j = 0; j < per; j++) { const th = (j / per) * Math.PI * 2 + (i % 2) * (Math.PI / per); prims.push({ k: "sphere", p: [-1.8 + (i * 3.6) / (rings - 1), R * Math.cos(th), R * Math.sin(th)], r: 0.035, color: onF > 0 ? "#334155" : "#64748b" }); }
    prims.push({ k: "prism", a: [-1.8, 0, 0], b: [1.8, 0, 0], r: R * 0.98, n: 12, color: "#1f2937", alpha: 0.12, id: "cnt" });
    if (gate === "back") prims.push({ k: "box", c: [0, -0.72, 0], s: [5, 0.3, 1.6], color: "#9ca3af", alpha: 0.7, id: "gate" }, { k: "box", c: [0, -0.46, 0], s: [5, 0.2, 1.6], color: "#e5e7eb", alpha: 0.5, id: "ox" });
    if (gate === "top") prims.push({ k: "box", c: [0, 0.55, 0], s: [1.8, 0.3, 1], color: "#9ca3af", alpha: 0.7, id: "gate" }, { k: "box", c: [0, 0.34, 0], s: [1.8, 0.1, 1], color: "#e5e7eb", alpha: 0.5, id: "ox" });
    if (gate === "gaa") prims.push({ k: "prism", a: [-0.9, 0, 0], b: [0.9, 0, 0], r: 0.5, n: 16, color: "#9ca3af", alpha: 0.38, id: "gate" });
    prims.push({ k: "text", p: [0, gate === "back" ? -1.1 : 0.95, 0], text: gate === "back" ? "back gate (substrate)" : gate === "top" ? "top gate" : "gate all around" });
    for (const d of dots.current) prims.push({ k: "sphere", p: [d.x, (d.y - 0.5) * 0.18, d.z * 0.18], r: 0.055, color: "#2563eb" });
    PARTS = { cnt: ["Carbon nanotube channel", "A sheet of graphene rolled into a tube about 1–2 nm across, semiconducting. Carriers race along it almost without bumping into anything (near-ballistic)."], gate: ["Gate", gate === "gaa" ? "Wraps right around the tube: the best control." : gate === "top" ? "Sits on top of the tube." : "The substrate below acts as the gate."], ox: ["Gate dielectric", "SiO₂ or a high-k layer between the gate and the nanotube."], sd: ["Source and drain contacts", "Metal contacts at the two ends of the tube."] };
  }

  let body: React.ReactNode = null; let cap: [string, React.ReactNode] = ["", ""]; let stages: React.ReactNode = null;
  if (mode === "fin") {
    const leak = planar ? 100 : 1;
    body = (
      <>
        <Controls playing={playing} setPlaying={setPlaying} slow={slow} setSlow={setSlow}>
          <Toggle on={peel} onClick={() => setPeel((p) => !p)}>🧅 Peel off the gate</Toggle>
          <Toggle on={planar} onClick={() => setPlanar((p) => !p)}>▭ Compare with planar MOSFET</Toggle>
        </Controls>
        <div className="lab-grid2">
          <Slider id="fin-vg" label="Gate voltage" value={vg} min={0} max={1} step={0.01} onChange={setVg} fmt={(x) => `${x.toFixed(2)} V`} />
          {!planar && <Slider id="fin-n" label="Number of fins" value={fins} min={1} max={3} step={1} onChange={setFins} />}
        </div>
        <Meters items={[["State", vg > VT ? "ON (channel formed)" : "OFF"], ["Drive current", `${(drive * 0.5).toFixed(2)} mA`], ["OFF leakage", `${leak} nA`], ["Gate control", planar ? "1 side" : "3 sides"]]} />
      </>
    );
    cap = vg <= VT ? ["OFF: below the threshold", <>The gate isn't high enough to form a channel. Because the gate grips the thin fin from three sides, it shuts the channel off firmly: leakage is about {planar ? "100×" : "100× lower than"} {planar ? "higher than a FinFET" : "a planar MOSFET"}.</>]
      : ["ON: a channel forms inside the fin", <>Above the threshold the gate forms a channel in the fin and electrons flow from source to drain. More fins in parallel = more current. The fin stands up, so the transistor is built in three dimensions: a 3D transistor.</>];
    stages = <Stages
      see={<p>Turn the model to look along the fins. Then press <b>Peel off the gate</b> to see the fins underneath.</p>}
      explore={<ul><li>Switch to <b>planar</b>: the gate is only on top and the leakage is 100× higher.</li><li>Add fins: the drive current goes up.</li></ul>}
      understand={<ul><li>A normal transistor is flat; its gate only presses on the top of the channel.</li><li>A FinFET stands the channel up like a wall and wraps the gate around it, so the gate has a much stronger grip.</li><li>Stronger grip = it turns OFF properly even when the transistor is tiny.</li></ul>}
      science={<ul><li>Multi-gate (tri-gate) MOSFET; thin vertical fin; high-k gate dielectric; on bulk Si or SOI.</li><li>Advantages: reduced short-channel effects, low leakage and power, high drive current, scales below 22 nm.</li><li>Applications: modern processors (CPUs, GPUs, mobile SoCs).</li></ul>}
      exam={<p><b>U5 Essay 4</b>: structure (fin, source/drain at its ends, dielectric, gate over three sides, multiple fins) → why "3D" (the channel stands up, gate surrounds it) → operation (threshold, channel in the fin, strong control) → advantages over planar → applications.</p>} />;
  } else if (mode === "cnt") {
    body = (
      <>
        <Controls playing={playing} setPlaying={setPlaying} slow={slow} setSlow={setSlow}>
          {(["back", "top", "gaa"] as const).map((g) => <Toggle key={g} on={gate === g} onClick={() => setGate(g)}>{g === "back" ? "Back-gated" : g === "top" ? "Top-gated" : "Gate-all-around"}</Toggle>)}
        </Controls>
        <Slider id="cnt-vg" label="Gate voltage" value={vg} min={0} max={1} step={0.01} onChange={setVg} fmt={(x) => `${x.toFixed(2)} V`} />
        <Meters items={[["State", vg > VT ? "ON" : "OFF"], ["Tube diameter", "≈ 1–2 nm"], ["Carrier motion", "near-ballistic (no scattering)"], ["Gate control", gate === "gaa" ? "best (all around)" : gate === "top" ? "good" : "weakest"]]} />
      </>
    );
    cap = vg <= VT ? ["OFF", <>Below the threshold the gate keeps the nanotube non-conducting, so no current flows between source and drain.</>]
      : ["ON: carriers race along the tube", <>The gate voltage lets carriers into the nanotube. They travel almost without collisions (ballistic transport), so the CNTFET is very fast and needs little power.</>];
    stages = <Stages
      see={<p>Zoom in on the tube: each grey dot is a carbon atom. Raise the gate voltage and watch the carriers shoot across.</p>}
      explore={<ul><li>Switch between the three gate types. Which one wraps the tube completely?</li></ul>}
      understand={<ul><li>Instead of a block of silicon, the channel is one tiny rolled-up sheet of carbon.</li><li>It's so thin and clean that carriers barely bump into anything, so they move very fast.</li></ul>}
      science={<ul><li>Single-walled CNT (rolled graphene, 1–2 nm, semiconducting) between metal source and drain; gate dielectric SiO₂ or high-k.</li><li>Types: back-gated, top-gated, gate-all-around.</li><li>Advantages over planar MOSFET: very high mobility, near-ballistic transport, high speed, low power, excellent electrostatic control, smaller size.</li><li>Challenges: making identical tubes, separating metallic from semiconducting tubes.</li></ul>}
      exam={<p><b>U5 Essay 8</b>: structure (CNT channel, contacts, dielectric, gate types from the toggles) → operation (gate controls carriers, threshold, ballistic transport) → advantages over planar MOSFETs → challenges/applications.</p>} />;
  } else {
    const nOn = vin === 1, pOn = vin === 0, out = vin === 1 ? 0 : 1;
    body = (
      <>
        <div className="lab-canvas lab-svgbox">
          <svg viewBox="0 0 420 262" role="img" aria-label="CMOS inverter" style={{ maxWidth: 460, margin: "0 auto" }}>
            <line x1={200} y1={20} x2={200} y2={50} stroke="#4b3a46" strokeWidth={2.2} /><text x={210} y={22} fontSize={12} fontWeight={700} fill="#7c3aed">V_DD</text>
            <line x1={160} y1={20} x2={240} y2={20} stroke="#4b3a46" strokeWidth={2.2} />
            <rect x={180} y={50} width={40} height={60} rx={6} fill={pOn ? "#dcfce7" : "#f1f5f9"} stroke={pOn ? "#16a34a" : "#94a3b8"} strokeWidth={2} />
            <text x={200} y={78} textAnchor="middle" fontSize={11.5} fontWeight={700} fill="#1f2937">pMOS</text><text x={200} y={94} textAnchor="middle" fontSize={10.5} fontWeight={700} fill={pOn ? "#16a34a" : "#64748b"}>{pOn ? "ON" : "OFF"}</text>
            <line x1={200} y1={110} x2={200} y2={150} stroke="#4b3a46" strokeWidth={2.2} />
            <circle cx={200} cy={130} r={4} fill="#4b3a46" /><line x1={200} y1={130} x2={330} y2={130} stroke="#4b3a46" strokeWidth={2.2} />
            <text x={338} y={126} fontSize={12} fontWeight={700} fill="#b45309">OUT = {out}</text>
            <rect x={180} y={150} width={40} height={60} rx={6} fill={nOn ? "#dcfce7" : "#f1f5f9"} stroke={nOn ? "#16a34a" : "#94a3b8"} strokeWidth={2} />
            <text x={200} y={178} textAnchor="middle" fontSize={11.5} fontWeight={700} fill="#1f2937">nMOS</text><text x={200} y={194} textAnchor="middle" fontSize={10.5} fontWeight={700} fill={nOn ? "#16a34a" : "#64748b"}>{nOn ? "ON" : "OFF"}</text>
            <line x1={200} y1={210} x2={200} y2={240} stroke="#4b3a46" strokeWidth={2.2} /><line x1={180} y1={240} x2={220} y2={240} stroke="#4b3a46" strokeWidth={2.2} /><line x1={188} y1={246} x2={212} y2={246} stroke="#4b3a46" strokeWidth={2} /><line x1={196} y1={252} x2={204} y2={252} stroke="#4b3a46" strokeWidth={2} />
            <line x1={60} y1={130} x2={150} y2={130} stroke="#4b3a46" strokeWidth={2.2} /><line x1={150} y1={80} x2={150} y2={180} stroke="#4b3a46" strokeWidth={2.2} /><line x1={150} y1={80} x2={180} y2={80} stroke="#4b3a46" strokeWidth={2.2} /><line x1={150} y1={180} x2={180} y2={180} stroke="#4b3a46" strokeWidth={2.2} />
            <text x={20} y={126} fontSize={12} fontWeight={700} fill="#2563eb">IN = {vin}</text>
            {pOn && <path d="M 200 28 L 200 50 M 200 110 L 200 130 L 320 130" fill="none" stroke="#fcd34d" strokeWidth={7} opacity={0.6} />}
            {nOn && <path d="M 320 130 L 200 130 L 200 150 M 200 210 L 200 236" fill="none" stroke="#fcd34d" strokeWidth={7} opacity={0.6} />}
            {blip > 0 && <path d="M 200 24 L 200 236" fill="none" stroke="#f97316" strokeWidth={4} strokeDasharray="3 6" className="lab-flow" />}
            <text x={210} y={260} fontSize={10.5} fill="#8a7a85" textAnchor="middle">{blip > 0 ? "brief current only while switching" : "no path from V_DD to ground: almost no static current"}</text>
          </svg>
        </div>
        <Controls><button type="button" className="lab-btn is-go" onClick={() => { setVin((v) => (v ? 0 : 1)); setBlip((b) => b + 1); }}>🔁 Flip the input (now {vin})</button></Controls>
        <Meters items={[["Input", vin ? "1 (high)" : "0 (low)"], ["pMOS", pOn ? "ON" : "OFF"], ["nMOS", nOn ? "ON" : "OFF"], ["Output", `${out} (${out ? "pulled up to V_DD" : "pulled down to ground"})`], ["Static power", "≈ 0"]]} />
      </>
    );
    cap = ["CMOS: one ON, one OFF", <>A 0 at the input turns the pMOS ON and the nMOS OFF, so the output is pulled up to 1. A 1 does the opposite. In either steady state one transistor is OFF, so there is no path from V<sub>DD</sub> to ground: very low static power. Current flows only for a moment while switching.</>];
    stages = <Stages
      see={<p>Flip the input a few times and watch which transistor lights up green.</p>}
      explore={<ul><li>Is there ever a path straight from V<sub>DD</sub> to ground in the steady state?</li></ul>}
      understand={<ul><li>CMOS pairs a pull-up (pMOS) and a pull-down (nMOS) that always do the opposite thing.</li><li>That's why phones can hold millions of them without melting: they barely use power while standing still.</li></ul>}
      science={<ul><li>CMOS (planar): complementary n- and p-MOSFETs; mature and cheap; low static power, but leakage rises sharply at small nodes.</li><li>FinFET: 3D fin, gate on three sides; lower leakage, fewer short-channel effects, higher drive; more complex and costly to make.</li><li>CNTFET: nanotube channel; very high mobility, near-ballistic, lowest power, very fast; still hard to manufacture at scale.</li></ul>}
      exam={<p><b>U5 Essay 5</b> (CMOS vs FinFET vs CNTFET): use the three tabs of this lab for the structure row, then compare operation, advantages, power consumption, scalability and applications in a table.</p>} />;
  }

  return (
    <LabFrame title="Nano transistors" modes={[["fin", "FinFET"], ["cnt", "CNTFET"], ["cmos", "CMOS"]]} mode={mode} onMode={(x) => { setMode(x as Mode); dots.current = []; setSel(null); }}>
      {mode !== "cmos" && <><Scene3D key={mode} prims={prims} height={320} selected={sel} onPick={setSel} pitch0={0.45} scale0={mode === "cnt" ? 1.25 : 1} caption={`3D ${mode === "fin" ? "FinFET" : "CNTFET"} model`} /><PartInfo parts={PARTS} sel={sel} onSel={setSel} /></>}
      <div className={cn("grid gap-3")}>{body}</div>
      <StepBox t={cap[0]} d={cap[1]} />
      {stages}
<RealCheck rows={[["Fin size", "chunky blocks", "about 5–10 nm wide and 40–50 nm tall"], ["Nanotube", "a tube you can see", "1–2 nm across: about 50,000 times thinner than a hair"], ["Ballistic carriers", "fast straight dots", "real: they cross 100s of nm without scattering"], ["Leakage numbers", "1 nA vs 100 nA", "illustrative: the real gap depends on the process node"]]} />
      <Note>{mode === "cmos" ? "an ideal inverter with switch-like transistors." : "geometry is not to scale (real fins and nanotubes are a few nanometres wide); current and leakage values are illustrative."}</Note>
    </LabFrame>
  );
}
