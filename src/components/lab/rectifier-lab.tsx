"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { Coil, Controls, Diode, Flow, LabFrame, Meters, Note, Resistor, Slider, Stages, StepBox, Toggle, Wave, fmtV, useClock, RealCheck, type Cue } from "@/components/lab/lab-kit";

/*
 * Visual Lab · Rectifiers (half-wave, centre-tap full-wave, bridge).
 * Ideal diode = closed switch when forward biased, open when reverse biased. "Real diode" subtracts 0.7 V per conducting diode.
 * One input cycle takes 4 s at normal speed (the real mains is 50 Hz, i.e. 0.02 s; this is slowed so you can follow it).
 */

type Mode = "half" | "ct" | "bridge";
type P = [number, number];
const TAU = Math.PI * 2;

export function RectifierLab({ initial = "half", cue }: { initial?: Mode; cue?: Cue }) {
  const [mode, setMode] = React.useState<Mode>(initial);
  const [playing, setPlaying] = React.useState(true);
  const [slow, setSlow] = React.useState(false);
  const [vm, setVm] = React.useState(10);
  const [real, setReal] = React.useState(false);
  const [electrons, setElectrons] = React.useState(false);
  const [t, setT] = useClock(playing, slow, TAU / 4);
  const th = t; // radians

  const drop = real ? 0.7 : 0;
  const v = vm * Math.sin(th);
  const nD = mode === "bridge" ? 2 : 1;
  const posOn = v > nD * drop + 1e-9, negOn = -v > nD * drop + 1e-9;
  const outF = (x: number) => { const s = vm * Math.sin(x); if (mode === "half") return Math.max(0, s - drop); return Math.max(0, Math.abs(s) - nD * drop); };
  const vout = outF(th);
  const vdc = mode === "half" ? (vm - drop) / Math.PI : (2 * (vm - nD * drop)) / Math.PI;
  const phase = Math.abs(v) < Math.max(0.15, nD * drop) && !(posOn || (mode !== "half" && negOn)) ? "zero" : v > 0 ? "pos" : "neg";

  React.useEffect(() => { if (!cue) return; if (cue.mode) setMode(cue.mode as Mode); if (cue.step === "pos") { setPlaying(false); setT(Math.PI / 2); } else if (cue.step === "neg") { setPlaying(false); setT(1.5 * Math.PI); } else setPlaying(true); if (typeof cue.electrons === "boolean") setElectrons(cue.electrons); }, [cue]); // eslint-disable-line react-hooks/exhaustive-deps
  const next = () => { setPlaying(false); const k = Math.floor((th - Math.PI / 2) / Math.PI + 1e-6) + 1; setT(k * Math.PI + Math.PI / 2); };

  const on: Record<string, boolean> = mode === "half" ? { D: posOn } : mode === "ct" ? { D1: posOn, D2: negOn } : { D1: posOn, D3: posOn, D2: negOn, D4: negOn };
  const onList = Object.entries(on).filter(([, b]) => b).map(([k]) => k);

  const cap = CAPTIONS[mode][phase];
  const paths = flowPaths(mode, posOn, negOn);

  return (
    <LabFrame title="Rectifiers" modes={[["half", "Half-wave"], ["ct", "Centre-tap"], ["bridge", "Bridge"]]} mode={mode} onMode={(m) => setMode(m as Mode)}>
      <div className={cn("lab-canvas lab-svgbox", !playing && "is-paused", slow && "is-slow")}>
        <svg viewBox={`0 0 520 ${mode === "half" ? 240 : 290}`} role="img" aria-label={`${mode} rectifier circuit with the conducting path highlighted`}>
          <Circuit mode={mode} on={on} v={v} vout={vout} />
          {paths.map((p, i) => <Flow key={mode + i + electrons} pts={electrons ? [...p].reverse() : p} electrons={electrons} />)}
        </svg>
      </div>

      <div className="lab-legend">
        <span><i className="lab-k cc" /> {electrons ? "electron flow (opposite to conventional current)" : "conventional current (+ to −)"}</span>
        <span><b className="text-[#b45309]">ON</b> forward biased = closed switch</span>
        <span><b className="text-[#8a7a85]">OFF</b> reverse biased = open switch</span>
      </div>

      <Controls playing={playing} setPlaying={setPlaying} onReset={() => { setT(0); setPlaying(true); }} slow={slow} setSlow={setSlow} onStep={next} stepLabel="Next half-cycle">
        <Toggle on={real} onClick={() => setReal((r) => !r)}>⚡ Real diode (0.7 V)</Toggle>
        <Toggle on={electrons} onClick={() => setElectrons((e) => !e)}>🔵 Show electron flow</Toggle>
      </Controls>

      <Slider id="rect-vm" label={mode === "ct" ? "Peak voltage of each half-winding, Vₘ" : "Peak input voltage, Vₘ"} value={vm} min={2} max={20} step={0.5} onChange={setVm} fmt={(x) => fmtV(x)} />

      <Wave vmax={vm} cursor={th} title="Input (dashed) and output across the load" fns={[["input vᵢ", "#a78bfa", (x) => vm * Math.sin(x), true], ["output vₒ", "#d97706", outF]]} hline={[[vdc, "#059669", `V_dc ≈ ${vdc.toFixed(2)} V`]]} />

      <Meters items={[
        ["Input now", fmtV(v)],
        ["Output now", fmtV(vout)],
        ["Diodes ON", onList.length ? onList.join(" + ") : "none"],
        ["DC output V_dc", `${vdc.toFixed(2)} V`],
        ["Ripple factor γ", mode === "half" ? "1.21" : "0.482"],
        ["PIV per diode", mode === "ct" ? `2Vₘ = ${(2 * vm).toFixed(0)} V` : `Vₘ = ${vm.toFixed(0)} V`],
      ]} />

      <StepBox t={cap[0]} d={cap[1]} />

      <Stages
        see={<p>Press play and watch for one full wave. Follow the glowing orange path: it only lights up while current flows. Watch the orange output line grow under the purple input.</p>}
        explore={<ul><li>Press <b>Next half-cycle</b> to stop at each peak. Trace the path with your finger: which diode is ON?</li><li>Switch between <b>Half-wave</b>, <b>Centre-tap</b> and <b>Bridge</b>. How many humps does the output have per wave?</li><li>Turn on <b>Real diode</b>. Why does the output now start a little late and sit a little lower?</li><li>Turn on <b>electron flow</b>: the dots move the opposite way, but it is the same current.</li></ul>}
        understand={UNDERSTAND[mode]}
        science={SCIENCE[mode]}
        exam={EXAM[mode]}
      />
<RealCheck rows={[["One input cycle", "4 seconds", "20 ms (50 Hz mains): about 200 times faster"], ["Diode switching ON/OFF", "instant", "a few nanoseconds: still instant compared with 20 ms"], ["Current around the loop", "moving dashes", "starts everywhere at once; the electrons themselves only drift about 0.1 mm/s"], ["Output shape", "exact formulas", "same shape on an oscilloscope, a little lower because of the 0.7 V diode drop"]]} />
      <Note>ideal diodes (or a fixed 0.7 V drop), an ideal transformer and a resistive load with no filter capacitor. The wave is slowed from 50 Hz to one cycle every 4 seconds. V_dc, γ and PIV use the standard formulas from your answers.</Note>
    </LabFrame>
  );
}

function Circuit({ mode, on, v, vout }: { mode: Mode; on: Record<string, boolean>; v: number; vout: number }) {
  const W = { stroke: "#4b3a46", strokeWidth: 2.2, fill: "none" } as const;
  const pol = (x: number, y: number, s: string, c = "#7c3aed") => <text x={x} y={y} fontSize={15} fontWeight={800} fill={c} textAnchor="middle" className="lab-svgt">{s}</text>;
  const top = v >= 0 ? "+" : "−", bot = v >= 0 ? "−" : "+";
  if (mode === "half") return (
    <g>
      <Coil x={70} y1={50} y2={200} label="AC in (secondary)" />
      <polyline points="70,50 190,50" {...W} /><Diode x1={190} y1={50} x2={260} y2={50} on={on.D} label="D" />
      <polyline points="260,50 400,50 400,95" {...W} /><Resistor x={400} y={125} label="R_L" /><polyline points="400,155 400,200 70,200" {...W} />
      {Math.abs(v) > 0.2 && <>{pol(90, 40, top)}{pol(90, 192, bot)}</>}
      {vout > 0.05 && <>{pol(430, 92, "+", "#b45309")}{pol(430, 168, "−", "#b45309")}</>}
      <text x={470} y={130} fontSize={11.5} fill="#b45309" textAnchor="middle" fontWeight={700} className="lab-svgt">vₒ</text>
    </g>
  );
  if (mode === "ct") return (
    <g>
      <Coil x={70} y1={30} y2={230} label="" />
      <circle cx={70} cy={130} r={3.5} fill="#4b3a46" />
      <text x={86} y={146} fontSize={10.5} fill="#8a7a85" className="lab-svgt">centre tap</text>
      <text x={84} y={24} fontSize={11} fontWeight={700} fill="#4b3a46" className="lab-svgt">A</text>
      <text x={84} y={252} fontSize={11} fontWeight={700} fill="#4b3a46" className="lab-svgt">B</text>
      <polyline points="70,30 190,30" {...W} /><Diode x1={190} y1={30} x2={260} y2={30} on={on.D1} label="D1" />
      <polyline points="260,30 400,30 400,230 260,230" {...W} /><Diode x1={190} y1={230} x2={260} y2={230} on={on.D2} label="D2" />
      <polyline points="190,230 70,230" {...W} />
      <polyline points="70,130 215,130" {...W} /><Resistor x={252} y={130} vertical={false} len={74} label="R_L" /><polyline points="289,130 400,130" {...W} />
      <circle cx={400} cy={130} r={3.5} fill="#4b3a46" />
      {Math.abs(v) > 0.2 && <>{pol(110, 22, top)}{pol(110, 250, bot)}</>}
      {vout > 0.05 && <>{pol(304, 120, "+", "#b45309")}{pol(200, 120, "−", "#b45309")}</>}
    </g>
  );
  // bridge
  const T: P = [250, 40], R: P = [340, 130], B: P = [250, 220], L: P = [160, 130];
  return (
    <g>
      <Coil x={60} y1={40} y2={220} label="AC in (secondary)" />
      <polyline points={`60,40 ${T.join(",")}`} {...W} /><polyline points={`60,220 ${B.join(",")}`} {...W} />
      <Diode x1={T[0]} y1={T[1]} x2={R[0]} y2={R[1]} on={on.D1} />
      <Diode x1={B[0]} y1={B[1]} x2={R[0]} y2={R[1]} on={on.D2} />
      <Diode x1={L[0]} y1={L[1]} x2={B[0]} y2={B[1]} on={on.D3} />
      <Diode x1={L[0]} y1={L[1]} x2={T[0]} y2={T[1]} on={on.D4} />
      {([["D1", 330, 66, on.D1], ["D2", 330, 202, on.D2], ["D3", 170, 202, on.D3], ["D4", 170, 66, on.D4]] as [string, number, number, boolean][]).map(([n, x, y, o]) => <text key={n} x={x} y={y} fontSize={11.5} fontWeight={700} textAnchor="middle" fill={o ? "#b45309" : "#8a7a85"} className="lab-svgt">{n} {o ? "ON" : "OFF"}</text>)}
      {[T, R, B, L].map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r={3.5} fill="#4b3a46" />)}
      <polyline points={`${R.join(",")} 450,130 450,165`} {...W} /><Resistor x={450} y={195} label="R_L" /><polyline points={`450,225 450,265 120,265 120,130 ${L.join(",")}`} {...W} />
      {Math.abs(v) > 0.2 && <>{pol(84, 32, top)}{pol(84, 240, bot)}</>}
      {vout > 0.05 && <>{pol(478, 168, "+", "#b45309")}{pol(478, 230, "−", "#b45309")}</>}
    </g>
  );
}

function flowPaths(mode: Mode, pos: boolean, neg: boolean): P[][] {
  if (mode === "half") return pos ? [[[70, 50], [400, 50], [400, 200], [70, 200]]] : [];
  if (mode === "ct") {
    const out: P[][] = [];
    if (pos) out.push([[70, 30], [400, 30], [400, 130], [70, 130]]);
    if (neg) out.push([[70, 230], [400, 230], [400, 130], [70, 130]]);
    return out;
  }
  const load: P[] = [[340, 130], [450, 130], [450, 265], [120, 265], [120, 130], [160, 130]];
  if (pos) return [[[60, 40], [250, 40], ...load, [250, 220], [60, 220]]];
  if (neg) return [[[60, 220], [250, 220], ...load, [250, 40], [60, 40]]];
  return [];
}

const CAPTIONS: Record<Mode, Record<"pos" | "neg" | "zero", [string, React.ReactNode]>> = {
  half: {
    pos: ["Positive half: the diode is ON", <>The top of the coil is <b>+</b>, so the diode's anode (triangle side) is +. It is <b>forward biased</b>, so it acts like a closed switch. Current flows down through R<sub>L</sub>, and the output copies the input: v<sub>o</sub> = V<sub>m</sub> sin ωt.</>],
    neg: ["Negative half: the diode is OFF", <>Now the top of the coil is <b>−</b>. The diode is <b>reverse biased</b>, so it acts like an open switch. No current flows, so v<sub>o</sub> = 0. This half of the wave is simply lost.</>],
    zero: ["Crossing zero", <>The input is too small to push current through the diode, so the output is 0 for a moment. With a real diode this lasts until the input passes 0.7 V.</>],
  },
  ct: {
    pos: ["Positive half: D1 ON, D2 OFF", <>End <b>A is +</b> compared with the centre tap. D1 is forward biased (ON) and D2 is reverse biased (OFF). Current goes A → D1 → R<sub>L</sub> → centre tap. Only the top half of the coil is working.</>],
    neg: ["Negative half: D2 ON, D1 OFF", <>Now end <b>B is +</b>. D2 turns ON and D1 turns OFF. Current goes B → D2 → R<sub>L</sub> → centre tap. Look at R<sub>L</sub>: the current goes through it <b>the same way</b> as before, so the output is still positive.</>],
    zero: ["Crossing zero", <>Both diodes are OFF for an instant, so the output touches 0 between humps.</>],
  },
  bridge: {
    pos: ["Positive half: D1 and D3 ON", <>The top of the coil is <b>+</b>. D1 and D3 are forward biased (ON); D2 and D4 are reverse biased (OFF). Path: top → D1 → R<sub>L</sub> → D3 → bottom.</>],
    neg: ["Negative half: D2 and D4 ON", <>The bottom of the coil is now <b>+</b>. D2 and D4 turn ON; D1 and D3 turn OFF. Path: bottom → D2 → R<sub>L</sub> → D4 → top. The current through R<sub>L</sub> goes <b>the same way</b> again.</>],
    zero: ["Crossing zero", <>All four diodes are OFF for an instant. With real diodes the current must pass through two diodes, so it needs 1.4 V to start.</>],
  },
};

const UNDERSTAND: Record<Mode, React.ReactNode> = {
  half: <ul><li>A diode is a <b>one-way door</b>. It lets current through only when its triangle side is +.</li><li>So it lets the top half of each wave through and blocks the bottom half.</li><li>The output flows one way only, but it comes in bumps with gaps: <b>pulsating DC</b>.</li></ul>,
  ct: <ul><li>Two diodes take turns. Each one uses its own half of the coil.</li><li>Whichever end of the coil is + at that moment, its diode opens and sends current through R<sub>L</sub> in the same direction.</li><li>So there are no gaps: a hump in every half of the wave.</li></ul>,
  bridge: <ul><li>Four diodes, arranged like a diamond. In each half, exactly two of them line up to make a path.</li><li>Both paths go through R<sub>L</sub> the same way, so the output is always positive.</li><li>No centre tap is needed, and the whole coil works all the time.</li></ul>,
};

const SCIENCE: Record<Mode, React.ReactNode> = {
  half: <ul><li>Output: v<sub>o</sub> = V<sub>m</sub> sin ωt for 0 ≤ ωt ≤ π, and 0 for π ≤ ωt ≤ 2π.</li><li>V<sub>dc</sub> = V<sub>m</sub>/π = 0.318 V<sub>m</sub>; I<sub>rms</sub> = I<sub>m</sub>/2.</li><li>Ripple factor γ = 1.21; efficiency = 40.6%; PIV = V<sub>m</sub>; TUF = 0.287; ripple frequency = f.</li></ul>,
  ct: <ul><li>The output repeats every π, so V<sub>dc</sub> = 2V<sub>m</sub>/π = 0.636 V<sub>m</sub>; I<sub>rms</sub> = I<sub>m</sub>/√2.</li><li>γ = 0.482; efficiency = 81.2%; ripple frequency = 2f.</li><li>PIV = 2V<sub>m</sub>: the OFF diode faces both halves of the coil plus the output. TUF = 0.693.</li></ul>,
  bridge: <ul><li>Same output as centre-tap: V<sub>dc</sub> = 2V<sub>m</sub>/π, γ = 0.482, efficiency 81.2%, ripple frequency 2f.</li><li>PIV = V<sub>m</sub> per diode (lower than centre-tap). TUF = 0.812 (best).</li><li>Drawback: two diodes conduct at once, so with real diodes you lose 1.4 V.</li></ul>,
};

const EXAM: Record<Mode, React.ReactNode> = {
  half: <ul><li><b>U1 SA 3</b> (what is a rectifier, types): use this lab's three tabs as your list of types.</li><li><b>U1 Essay 4</b> (half-wave with V<sub>dc</sub>, V<sub>rms</sub>, γ): the "Positive half / Negative half" captions are your working explanation. Draw the circuit and the two waves you see here.</li></ul>,
  ct: <ul><li><b>U1 Essay 2</b> (centre-tap full-wave): describe each half exactly like the captions: which end is +, which diode is ON, the path, then "same direction through R<sub>L</sub>".</li><li><b>U1 Essay 6</b> (full-wave derivations): the output repeats every π. That is why you divide by π.</li><li><b>U1 Essay 3</b> (comparison table): read PIV, γ and ripple frequency off the meters for each tab.</li></ul>,
  bridge: <ul><li><b>U1 Essay 3</b> (comparison): bridge column = full-wave values + PIV V<sub>m</sub> + TUF 0.812 + 4 diodes + no centre tap.</li><li>If asked to explain a bridge: "D1, D3 conduct in the positive half; D2, D4 in the negative half; current through R<sub>L</sub> is in the same direction in both."</li></ul>,
};
