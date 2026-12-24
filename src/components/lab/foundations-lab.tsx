"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { Controls, Flow, LabFrame, Meters, Note, Resistor, Slider, Stages, StepBox, Toggle, useClock, RealCheck, type Cue } from "@/components/lab/lab-kit";
import { Plot, range } from "@/components/lab/plot";

/*
 * Visual Lab · foundations (Lessons 1–4).
 * CircuitLab: a battery, a switch and two resistors in series. I = V/(R1 + R2); V1 = I·R1, V2 = I·R2; KVL: V − V1 − V2 = 0.
 * SemiconductorLab: a silicon lattice; heat breaks bonds (electron-hole pairs), doping adds donors or acceptors.
 * AverageLab: the area-under-the-hump idea behind V_dc = V_m/π (half-wave) and 2V_m/π (full-wave).
 */

export function CircuitLab({ cue }: { cue?: Cue } = {}) {
  const [v, setV] = React.useState(9);
  const [r1, setR1] = React.useState(1);
  const [r2, setR2] = React.useState(2);
  const [closed, setClosed] = React.useState(true);
  const [electrons, setElectrons] = React.useState(false);
  const [playing, setPlaying] = React.useState(true); const [slow, setSlow] = React.useState(false);
  React.useEffect(() => { if (!cue) return; if (typeof cue.closed === "boolean") setClosed(cue.closed); if (typeof cue.electrons === "boolean") setElectrons(cue.electrons); if (typeof cue.r2 === "number") setR2(cue.r2); }, [cue]);
  const i = closed ? v / (r1 + r2) : 0; // mA with kΩ
  const v1 = i * r1, v2 = i * r2;
  const path: [number, number][] = [[80, 116], [80, 40], [440, 40], [440, 200], [80, 200], [80, 128]];
  return (
    <LabFrame title="A simple circuit and KVL">
      <div className={cn("lab-canvas lab-svgbox", !playing && "is-paused", slow && "is-slow")}>
        <svg viewBox="0 0 520 240" role="img" aria-label="Battery, switch and two resistors in a loop">
          {/* battery */}
          <line x1={80} y1={150} x2={80} y2={128} stroke="#4b3a46" strokeWidth={2.2} /><line x1={62} y1={116} x2={98} y2={116} stroke="#4b3a46" strokeWidth={2.5} /><line x1={70} y1={128} x2={90} y2={128} stroke="#4b3a46" strokeWidth={5} /><line x1={80} y1={116} x2={80} y2={40} stroke="#4b3a46" strokeWidth={2.2} />
          <text x={104} y={126} fontSize={12} fontWeight={700} fill="#7c3aed" className="lab-svgt">{v} V</text>
          <text x={48} y={120} fontSize={14} fontWeight={800} fill="#7c3aed">+</text><text x={48} y={138} fontSize={14} fontWeight={800} fill="#7c3aed">−</text>
          {/* switch */}
          <line x1={80} y1={40} x2={150} y2={40} stroke="#4b3a46" strokeWidth={2.2} /><circle cx={150} cy={40} r={3.5} fill="#4b3a46" /><circle cx={200} cy={40} r={3.5} fill="#4b3a46" />
          <line x1={150} y1={40} x2={closed ? 200 : 192} y2={closed ? 40 : 14} stroke="#4b3a46" strokeWidth={2.6} />
          <text x={175} y={64} fontSize={11} textAnchor="middle" fill="#8a7a85" className="lab-svgt">switch {closed ? "closed" : "open"}</text>
          <line x1={200} y1={40} x2={240} y2={40} stroke="#4b3a46" strokeWidth={2.2} /><Resistor x={275} y={40} vertical={false} len={70} label={`R1 ${r1} kΩ`} /><line x1={310} y1={40} x2={440} y2={40} stroke="#4b3a46" strokeWidth={2.2} />
          <line x1={440} y1={40} x2={440} y2={85} stroke="#4b3a46" strokeWidth={2.2} /><Resistor x={440} y={120} label={`R2 ${r2} kΩ`} len={70} /><line x1={440} y1={155} x2={440} y2={200} stroke="#4b3a46" strokeWidth={2.2} />
          <line x1={440} y1={200} x2={80} y2={200} stroke="#4b3a46" strokeWidth={2.2} /><line x1={80} y1={200} x2={80} y2={150} stroke="#4b3a46" strokeWidth={2.2} />
          {closed && <Flow pts={electrons ? [...path].reverse() : path} electrons={electrons} />}
          {closed && <><text x={275} y={84} fontSize={11.5} fontWeight={700} textAnchor="middle" fill="#dc2626" className="lab-svgt">drop {v1.toFixed(2)} V</text><text x={420} y={124} fontSize={11.5} fontWeight={700} textAnchor="end" fill="#dc2626" className="lab-svgt">drop {v2.toFixed(2)} V</text></>}
          <text x={260} y={228} fontSize={12} fontWeight={700} textAnchor="middle" fill="#059669" className="lab-svgt">{closed ? `KVL: +${v} − ${v1.toFixed(2)} − ${v2.toFixed(2)} = ${(v - v1 - v2).toFixed(2)} V` : "Open circuit: no closed loop, so no current anywhere"}</text>
        </svg>
      </div>
      <Controls playing={playing} setPlaying={setPlaying} slow={slow} setSlow={setSlow}>
        <Toggle on={closed} onClick={() => setClosed((c) => !c)}>{closed ? "🔌 Open the switch" : "🔌 Close the switch"}</Toggle>
        <Toggle on={electrons} onClick={() => setElectrons((e) => !e)}>🔵 Show electron flow</Toggle>
      </Controls>
      <div className="lab-grid2">
        <Slider id="c-v" label="Battery voltage" value={v} min={1} max={12} step={0.5} onChange={setV} fmt={(x) => `${x} V`} />
        <Slider id="c-r1" label="R1" value={r1} min={0.5} max={5} step={0.1} onChange={setR1} fmt={(x) => `${x.toFixed(1)} kΩ`} />
        <Slider id="c-r2" label="R2" value={r2} min={0.5} max={5} step={0.1} onChange={setR2} fmt={(x) => `${x.toFixed(1)} kΩ`} />
      </div>
      <Meters items={[["Current I = V/(R1+R2)", `${i.toFixed(2)} mA`], ["Drop across R1 = I·R1", `${v1.toFixed(2)} V`], ["Drop across R2 = I·R2", `${v2.toFixed(2)} V`], ["Rises − drops", `${(v - v1 - v2).toFixed(2)} V`]]} />
      <StepBox t={closed ? (electrons ? "Electron flow: − to +, the opposite way" : "Conventional current: + to −") : "Open circuit"} d={closed ? <>{electrons ? "Electrons are pushed out of the − terminal and pulled towards +. It's the same current, just described the other way." : "The battery pushes current out of its + terminal, round the loop and back into −."} The battery gives {v} V of push; R1 uses {v1.toFixed(2)} V and R2 uses {v2.toFixed(2)} V. All of it is used up by the time you're back at the start: that is <b>KVL</b>.</> : <>The loop is broken, so nothing flows and nothing drops: the whole {v} V sits across the open switch.</>} />
      <Stages
        see={<p>Watch the orange current go round the loop. Open the switch: everything stops.</p>}
        explore={<ul><li>Make R2 bigger: the current falls, and R2 takes a bigger share of the voltage.</li><li>Raise the battery: both drops grow, and they still add up to the battery voltage.</li><li>Turn on electron flow: dots go the opposite way.</li></ul>}
        understand={<ul><li>A circuit needs a <b>closed loop</b>. The battery is the pump, the wires are pipes, resistors are narrow bits.</li><li>Every resistor "uses up" some of the push: that's its voltage drop.</li><li>Walk round the loop: battery = stairs up, each resistor = stairs down. You end where you started, so ups = downs.</li></ul>}
        science={<ul><li>Ohm's law: V = IR.</li><li>KVL: the sum of voltage rises and drops round any closed loop is zero.</li><li>Series resistors share one current: I = V/(R1 + R2).</li></ul>}
        exam={<p>No question of its own, but every biasing answer in Unit III starts with KVL round a loop, exactly like the green line here: e.g. V<sub>CC</sub> − I<sub>B</sub>R<sub>B</sub> − V<sub>BE</sub> = 0.</p>}
      />
<RealCheck rows={[["Electron speed in the wire","dots moving round", "only about 0.1 mm per second (drift velocity)"], ["When current starts", "with the dots", "everywhere in the loop at almost the same instant"], ["Current direction", "+ to − (conventional)", "electrons really go − to +; both describe the same current"]]} />
      <Note>ideal wires and battery; the flow speed shows how big the current is, not how fast electrons really move (that's very slow).</Note>
    </LabFrame>
  );
}

type Site = { kind: "si" | "donor" | "acceptor"; broken: boolean };
export function SemiconductorLab({ initial = "pure", cue }: { initial?: "pure" | "n" | "p"; cue?: Cue }) {
  const [dope, setDope] = React.useState<"pure" | "n" | "p">(initial);
  const [temp, setTemp] = React.useState(300);
  const [playing, setPlaying] = React.useState(true);
  const [t] = useClock(playing, false);
  React.useEffect(() => { if (!cue) return; if (cue.dope) setDope(cue.dope as "pure" | "n" | "p"); if (typeof cue.temp === "number") setTemp(cue.temp); }, [cue]);
  const C = 9, Rw = 5;
  const sites = React.useMemo<Site[]>(() => {
    const out: Site[] = [];
    for (let k = 0; k < C * Rw; k++) out.push({ kind: dope === "n" && (k === 11 || k === 24 || k === 37) ? "donor" : dope === "p" && (k === 12 || k === 25 || k === 33) ? "acceptor" : "si", broken: false });
    return out;
  }, [dope]);
  // thermal pairs: more at higher temperature (illustrative exponential)
  const nPairs = Math.min(8, Math.round(1.2 * Math.exp((temp - 300) / 45)));
  const pairsAt = Array.from({ length: nPairs }, (_, k) => (k * 17 + 5) % (C * Rw));
  const X = (k: number) => 40 + (k % C) * 52, Y = (k: number) => 36 + Math.floor(k / C) * 46;
  const wob = (k: number) => Math.sin(t * 2 + k) * 14;
  const nFree = nPairs + (dope === "n" ? 3 : 0), nHoles = nPairs + (dope === "p" ? 3 : 0);
  return (
    <LabFrame title="Inside silicon" modes={[["pure", "Pure silicon"], ["n", "N-type (add donors)"], ["p", "P-type (add acceptors)"]]} mode={dope} onMode={(m) => setDope(m as "pure" | "n" | "p")}>
      <div className="lab-canvas lab-svgbox">
        <svg viewBox="0 0 500 250" role="img" aria-label="Silicon crystal lattice">
          {sites.map((s, k) => <g key={"b" + k}>{k % C < C - 1 && <line x1={X(k)} y1={Y(k)} x2={X(k + 1)} y2={Y(k + 1)} stroke="#cbd5e1" strokeWidth={3} />}{k + C < C * Rw && <line x1={X(k)} y1={Y(k)} x2={X(k + C)} y2={Y(k + C)} stroke="#cbd5e1" strokeWidth={3} />}</g>)}
          {sites.map((s, k) => <g key={k}><circle cx={X(k)} cy={Y(k)} r={14} fill={s.kind === "donor" ? "#bfdbfe" : s.kind === "acceptor" ? "#fbcfe8" : "#f1f5f9"} stroke={s.kind === "donor" ? "#2563eb" : s.kind === "acceptor" ? "#db2777" : "#94a3b8"} strokeWidth={1.6} /><text x={X(k)} y={Y(k) + 4} fontSize={10} textAnchor="middle" fontWeight={700} fill="#334155">{s.kind === "donor" ? "P⁺" : s.kind === "acceptor" ? "B⁻" : "Si"}</text></g>)}
          {pairsAt.map((k, i) => <g key={"p" + i}><circle cx={X(k) + 26} cy={Y(k)} r={5} fill="#fff" stroke="#db2777" strokeWidth={2} /><circle cx={X(k) + 26 + wob(k) * 1.6} cy={Y(k) - 18 + wob(k + 2) * 0.6} r={5} fill="#2563eb" /></g>)}
          {dope === "n" && [11, 24, 37].map((k) => <circle key={"d" + k} cx={X(k) + wob(k) * 2} cy={Y(k) + 22 + wob(k + 1) * 0.5} r={5} fill="#2563eb" />)}
          {dope === "p" && [12, 25, 33].map((k) => <circle key={"a" + k} cx={X(k) + 26 + wob(k)} cy={Y(k)} r={5} fill="#fff" stroke="#db2777" strokeWidth={2} />)}
        </svg>
      </div>
      <div className="lab-legend"><span><i className="lab-k e" /> free electron</span><span><i className="lab-k h" /> hole (missing electron in a bond)</span>{dope === "n" && <span>P⁺ donor ion (fixed)</span>}{dope === "p" && <span>B⁻ acceptor ion (fixed)</span>}</div>
      <Controls playing={playing} setPlaying={(f) => setPlaying(f)} />
      <Slider id="s-t" label="Temperature" value={temp} min={200} max={420} step={5} onChange={setTemp} fmt={(x) => `${x} K (${x - 273} °C)`} />
      <Meters items={[["Free electrons", String(nFree)], ["Holes", String(nHoles)], ["Majority carrier", dope === "n" ? "electrons" : dope === "p" ? "holes" : "none (equal)"], ["Minority carrier", dope === "n" ? "holes" : dope === "p" ? "electrons" : "none (equal)"]]} />
      <StepBox t={dope === "pure" ? "Pure silicon: bonds and a few broken ones" : dope === "n" ? "N-type: donors give spare electrons" : "P-type: acceptors leave holes"} d={dope === "pure" ? <>Every Si atom shares its 4 outer electrons with 4 neighbours (the grey bonds). Heat breaks a few bonds: each one makes <b>one free electron and one hole</b>. Hotter → more pairs → conducts more.</> : dope === "n" ? <>Each phosphorus atom has 5 outer electrons: 4 make bonds and the 5th wanders off free. The atom left behind is a fixed + ion. So electrons are the <b>majority</b>; the few heat-made holes are the <b>minority</b>.</> : <>Each boron atom has only 3 outer electrons, so one bond is missing an electron: a hole. When it's filled, the atom becomes a fixed − ion. Holes are the <b>majority</b>; heat-made electrons are the <b>minority</b>.</>} />
      <Stages
        see={<p>Heat the crystal and count the broken bonds. Then switch to N-type and P-type.</p>}
        explore={<ul><li>In pure silicon, electrons and holes always come in equal numbers. Why?</li><li>In N-type, raise the temperature: which number grows, majority or minority?</li></ul>}
        understand={<ul><li>Atoms hold hands (bonds) with their neighbours. A free electron is one that let go; the empty hand is a hole.</li><li>Doping adds a few "odd" atoms: one with a spare electron (N) or one with a missing one (P).</li></ul>}
        science={<ul><li>Covalent bonds; intrinsic (pure) vs extrinsic (doped).</li><li>Donor (5 valence electrons) → N-type; acceptor (3) → P-type.</li><li>Minority carriers come from heat; more heat → more minority carriers (that's why leakage rises with temperature).</li></ul>}
        exam={<p>Used in almost every answer: "majority carriers", "minority carriers", "heavily / lightly doped", "reverse saturation current due to minority carriers".</p>}
      />
<RealCheck rows={[["Broken bonds", "1 to 8", "about 10¹⁰ per cm³ in pure Si at room temperature, out of 5×10²² atoms"], ["Doping", "3 atoms in 45", "about 1 in a million (or less)"], ["Crystal", "a flat grid", "a 3D diamond lattice; each atom has 4 neighbours"]]} />
      <Note>a flat 2D picture of a 3D crystal; real doping is about 1 atom in a million, drawn here as 3 in 45.</Note>
    </LabFrame>
  );
}

export function AverageLab({ cue }: { cue?: Cue } = {}) {
  const [full, setFull] = React.useState(false);
  const [vm, setVm] = React.useState(10);
  React.useEffect(() => { if (cue && typeof cue.full === "boolean") setFull(cue.full); }, [cue]);
  const vdc = full ? (2 * vm) / Math.PI : vm / Math.PI;
  const f = (x: number) => { const s = vm * Math.sin(x); return full ? Math.abs(s) : Math.max(0, s); };
  return (
    <LabFrame title="Average = area ÷ base" modes={[["half", "Half-wave"], ["full", "Full-wave"]]} mode={full ? "full" : "half"} onMode={(m) => setFull(m === "full")}>
      <div className="lab-narrow"><Plot h={220} title={full ? "Two humps in one cycle (base 2π, or one hump per π)" : "One hump, then a gap (base 2π)"} xr={[0, 2 * Math.PI]} yr={[0, vm * 1.1]} xl="ωt" yl="v" bands={full ? undefined : [{ x0: Math.PI, x1: 2 * Math.PI, color: "rgba(148,163,184,.15)", label: "gap: area 0" }]} curves={[{ pts: range(0, 2 * Math.PI, 200).map((x) => [x, f(x)] as [number, number]), color: "#d97706" }, { pts: [[0, vdc], [2 * Math.PI, vdc]], color: "#059669", label: `V_dc = ${vdc.toFixed(2)} V`, dash: true }]} marks={[{ x: Math.PI, label: "π" }]} /></div>
      <Slider id="av-vm" label="Peak V_m" value={vm} min={2} max={20} step={0.5} onChange={setVm} fmt={(x) => `${x} V`} />
      <Meters items={[["Area of one hump", `2V_m = ${(2 * vm).toFixed(1)}`], ["Humps per 2π", full ? "2" : "1"], ["Average = area ÷ 2π", full ? `2·2V_m/2π = 2V_m/π` : `2V_m/2π = V_m/π`], ["V_dc", `${vdc.toFixed(2)} V (${full ? "0.636" : "0.318"} V_m)`]]} />
      <StepBox t="The green line has the same area as the humps" d={<>Imagine melting the humps and spreading them flat over the whole base. The height you get is the average, V<sub>dc</sub>. One hump has area 2V<sub>m</sub> (that's the "(1 + 1)" step). Half-wave spreads one hump over 2π → V<sub>m</sub>/π. Full-wave has two humps → 2V<sub>m</sub>/π.</>} />
      <Stages see={<p>Compare the green line in both tabs: full-wave's is exactly twice as high.</p>} explore={<p>Double V<sub>m</sub>: V<sub>dc</sub> doubles too.</p>} understand={<p>Average = total ÷ how many, just like test marks. For a wave, "total" is the area and "how many" is the length of the base.</p>} science={<ul><li>V<sub>dc</sub> = (1/2π)∫<sub>0</sub><sup>π</sup> V<sub>m</sub> sin ωt d(ωt) = V<sub>m</sub>/π.</li><li>∫<sub>0</sub><sup>π</sup> sin θ dθ = [−cos θ] = 1 + 1 = 2.</li></ul>} exam={<p>The V<sub>dc</sub> steps of U1 Essay 4 and Essay 6.</p>} />
      <Note>ideal rectified sine waves.</Note>
    </LabFrame>
  );
}
