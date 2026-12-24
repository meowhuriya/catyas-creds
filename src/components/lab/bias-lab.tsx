"use client";

import * as React from "react";
import { Controls, Diode, LabFrame, Meters, Note, Resistor, Slider, Stages, StepBox, Toggle, useClock, RealCheck, type Cue } from "@/components/lab/lab-kit";
import { Plot, range } from "@/components/lab/plot";

/*
 * Visual Lab · Biasing (U3 SA 2, SA 3, Essays 1–8).
 * Temperature model: β = 100 at 25 °C rising 0.8 %/°C; I_CO doubles every 10 °C (I_CO = 1 μA at 25 °C, germanium-like so the effect is visible);
 * V_BE falls 2.5 mV/°C. Each bias circuit is solved exactly with I_C = βI_B + (1 + β)I_CO.
 */

type Mode = "load" | "fixed" | "cb" | "vd" | "runaway" | "diode";
const VCC = 12;
const betaT = (T: number) => 100 * (1 + 0.008 * (T - 25));
const icoT = (T: number, base = 0.1e-6) => base * Math.pow(2, (T - 25) / 10);
const vbeT = (T: number) => 0.7 - 0.0025 * (T - 25);
const ceIC = (ib: number, vce: number) => (100 * ib / 1000) * (1 + vce / 100) * (1 - Math.exp(-Math.max(0, vce) / 0.09));

type Sol = { ib: number; ic: number; vce: number; S: number };
function solve(mode: "fixed" | "cb" | "vd", T: number): Sol {
  const b = betaT(T), ico = icoT(T), vbe = vbeT(T);
  if (mode === "fixed") { const RB = 470e3, RC = 2e3; const ib = (VCC - vbe) / RB; let ic = b * ib + (1 + b) * ico; ic = Math.min(ic, VCC / RC); return { ib, ic, vce: Math.max(0.2, VCC - ic * RC), S: 1 + b }; }
  if (mode === "cb") { const RB = 200e3, RC = 2e3; const ib = (VCC - vbe - (1 + b) * ico * RC) / (RB + (1 + b) * RC); const ic = b * ib + (1 + b) * ico; return { ib, ic, vce: Math.max(0.2, VCC - (ic + ib) * RC), S: (1 + b) / (1 + (b * RC) / (RC + RB)) }; }
  const R1 = 40e3, R2 = 10e3, RC = 2e3, RE = 1e3, VT = (VCC * R2) / (R1 + R2), RT = (R1 * R2) / (R1 + R2);
  const ib = (VT - vbe - (1 + b) * ico * RE) / (RT + (1 + b) * RE); const ic = b * ib + (1 + b) * ico;
  return { ib, ic, vce: Math.max(0.2, VCC - ic * RC - (ic + ib) * RE), S: ((1 + b) * (1 + RT / RE)) / (1 + b + RT / RE) };
}

const W2 = { stroke: "#4b3a46", strokeWidth: 2.2, fill: "none" } as const;
function Npn({ x, y }: { x: number; y: number }) {
  // base lead enters at (x, y); collector leaves at (x+34, y-34); emitter at (x+34, y+34)
  return (
    <g>
      <circle cx={x + 24} cy={y} r={22} fill="#fff" stroke="#d8ccd4" />
      <line x1={x} y1={y} x2={x + 16} y2={y} {...W2} /><line x1={x + 16} y1={y - 14} x2={x + 16} y2={y + 14} stroke="#4b3a46" strokeWidth={3} />
      <polyline points={`${x + 16},${y - 7} ${x + 34},${y - 20} ${x + 34},${y - 34}`} {...W2} />
      <polyline points={`${x + 16},${y + 7} ${x + 34},${y + 20} ${x + 34},${y + 34}`} {...W2} />
      <polygon points={`${x + 34},${y + 20} ${x + 25},${y + 20} ${x + 30},${y + 13}`} fill="#4b3a46" />
    </g>
  );
}
const T = (x: number, y: number, s: string, c = "#4b3a46", a: "start" | "middle" | "end" = "start", fw = 600) => <text x={x} y={y} fontSize={11} fill={c} textAnchor={a} fontWeight={fw} className="lab-svgt">{s}</text>;

function BiasCircuit({ mode, s }: { mode: "fixed" | "cb" | "vd"; s: Sol }) {
  const ma = (a: number) => `${(a * 1e3).toFixed(2)} mA`, ua = (a: number) => `${(a * 1e6).toFixed(1)} μA`;
  return (
    <svg viewBox="0 0 360 250" role="img" aria-label={`${mode} bias circuit with its currents`}>
      <polyline points="30,20 330,20" {...W2} />{T(30, 14, "+V_CC = 12 V", "#7c3aed", "start", 700)}
      <polyline points="30,232 330,232" {...W2} />{T(30, 246, "ground", "#8a7a85")}
      {/* collector branch */}
      <polyline points="230,20 230,46" {...W2} /><Resistor x={230} y={76} label="R_C" /><polyline points="230,106 230,116 218,116 218,120" {...W2} />
      <Npn x={150} y={154} />
      {T(240, 128, "I_C " + ma(s.ic), "#b45309")}
      {mode === "fixed" && <><polyline points="110,20 110,46" {...W2} /><Resistor x={110} y={76} label="R_B 470k" /><polyline points="110,106 110,154 150,154" {...W2} /><polyline points="184,188 184,232" {...W2} />{T(28, 150, "I_B " + ua(s.ib), "#2563eb")}</>}
      {mode === "cb" && <><polyline points="184,120 184,116 230,116" {...W2} /><polyline points="200,116 110,116 110,124" {...W2} /><Resistor x={110} y={140} len={30} label="R_B 200k" /><polyline points="110,155 110,154 150,154" {...W2} /><polyline points="184,188 184,232" {...W2} />{T(20, 180, "I_B " + ua(s.ib), "#2563eb")}{T(240, 112, "R_C carries I_C + I_B", "#8a7a85", "start", 500)}</>}
      {mode === "vd" && <><polyline points="80,20 80,46" {...W2} /><Resistor x={80} y={76} label="R₁ 40k" /><polyline points="80,106 80,154 150,154" {...W2} /><polyline points="80,154 80,170" {...W2} /><Resistor x={80} y={196} len={46} label="R₂ 10k" /><polyline points="80,219 80,232" {...W2} />
        <polyline points="184,188 184,192" {...W2} /><Resistor x={184} y={210} len={36} label="R_E 1k" /><polyline points="184,228 184,232" {...W2} />{T(20, 146, "I_B " + ua(s.ib), "#2563eb")}</>}
      <polyline points="184,120 184,116 230,116" {...W2} />
      {T(250, 160, "V_CE " + s.vce.toFixed(2) + " V", "#059669", "start", 700)}
    </svg>
  );
}

export function BiasLab({ initial = "load", cue }: { initial?: Mode; cue?: Cue }) {
  const [mode, setMode] = React.useState<Mode>(initial);
  const [temp, setTemp] = React.useState(25);
  // load line
  const [vcc, setVcc] = React.useState(12); const [rc, setRc] = React.useState(2); const [ibq, setIbq] = React.useState(30); const [amp, setAmp] = React.useState(10);
  // runaway
  const [rcR, setRcR] = React.useState(0); const [theta, setTheta] = React.useState(250); const [tj, setTj] = React.useState(25); const [hist, setHist] = React.useState<number[]>([]);
  // diode compensation
  const [comp, setComp] = React.useState(true);
  const [playing, setPlaying] = React.useState(true); const [slow, setSlow] = React.useState(false);
  const [t] = useClock(playing, slow, Math.PI * 2 / 3);

  React.useEffect(() => { if (!cue) return; if (cue.mode) setMode(cue.mode as Mode); if (typeof cue.temp === "number") setTemp(cue.temp); if (typeof cue.ibq === "number") setIbq(cue.ibq); if (typeof cue.amp === "number") setAmp(cue.amp); if (typeof cue.comp === "boolean") setComp(cue.comp); if (cue.restart) { setTj(25); setHist([]); setPlaying(true); } }, [cue]);
  // thermal runaway model (kept at top level so hooks run in the same order every render)
  const run = (() => { const RB = 2.2e6, rcO = rcR * 1e3, imax = rcO > 0 ? VCC / rcO : 1; const ic = Math.min(imax, 100 * ((VCC - 0.7) / RB) + 101 * icoT(tj, 30e-6)); const vce = Math.max(0.2, VCC - ic * rcO); const ic0 = Math.min(imax, 100 * ((VCC - 0.7) / RB) + 101 * 30e-6); return { ic, vce, P: vce * ic, burnt: tj >= 150, vce0: Math.max(0.2, VCC - ic0 * rcO) }; })();
  const lastT = React.useRef(t);
  React.useEffect(() => {
    const dt = Math.max(0, Math.min(0.1, t - lastT.current)); lastT.current = t;
    if (mode !== "runaway" || dt <= 0 || run.burnt) return;
    const target = 25 + theta * run.P;
    setTj((x) => Math.min(150, x + ((target - x) / 1.2) * dt * 3));
    setHist((h) => [...h.slice(-160), tj]);
  }, [t]); // eslint-disable-line react-hooks/exhaustive-deps
  let body: React.ReactNode = null; let cap: [string, React.ReactNode] = ["", ""]; let stages: React.ReactNode = null;

  if (mode === "load") {
    const icSat = vcc / rc; const icOf = (i: number) => Math.max(0, Math.min(icSat * 0.985, (100 * i) / 1000));
    const ibNow = ibq + amp * Math.sin(t), icNow = icOf(ibNow), vceNow = Math.max(0.2, vcc - icNow * rc);
    const icQ = icOf(ibq), vceQ = vcc - icQ * rc;
    const pos = vceQ < 0.35 * vcc ? "near saturation" : vceQ > 0.65 * vcc ? "near cut-off" : "near the middle";
    const satClip = (100 * (ibq + amp)) / 1000 > icSat * 0.985, cutClip = ibq - amp < 0;
    const tt = range(0, 4 * Math.PI, 160);
    body = (
      <>
        <div className="lab-grid2">
          <Plot title="DC load line on the output characteristics" xr={[0, 15.5]} yr={[0, 12.5]} xl="V_CE (V)" yl="I_C (mA)" curves={[10, 20, 30, 40, 50, 60, 70, 80].map((b) => ({ pts: range(0, 15.5, 120).map((x) => [x, ceIC(b, x)] as [number, number]), color: "#e9c39b", label: `${b} μA` }))} line={[0, icSat, vcc, 0, "#7c3aed", "load line"]} dot={[vceNow, icNow]} marks={[{ x: vceQ, label: "Q", color: "#059669" }, { x: vcc, label: "V_CC (cut-off)", color: "#64748b" }]} />
          <div className="grid gap-2">
            <Plot h={118} title="Base current (input)" xr={[0, 4 * Math.PI]} yr={[0, 90]} xl="time" yl="μA" curves={[{ pts: tt.map((x) => [x, ibq + amp * Math.sin(x)] as [number, number]), color: "#2563eb" }]} dot={[t % (4 * Math.PI), ibNow]} />
            <Plot h={118} title="Output V_CE" xr={[0, 4 * Math.PI]} yr={[0, 15.5]} xl="time" yl="V" curves={[{ pts: tt.map((x) => [x, Math.max(0.2, vcc - icOf(ibq + amp * Math.sin(x)) * rc)] as [number, number]), color: "#d97706" }]} dot={[t % (4 * Math.PI), vceNow]} />
          </div>
        </div>
        <Controls playing={playing} setPlaying={setPlaying} slow={slow} setSlow={setSlow}>
          <button type="button" className="lab-btn" onClick={() => setIbq(Math.round((vcc / 2 / rc) * 10))}>🎯 Put Q in the middle</button>
        </Controls>
        <div className="lab-grid2">
          <Slider id="ll-ib" label="Bias base current I_BQ" value={ibq} min={0} max={80} step={1} onChange={setIbq} fmt={(x) => `${x} μA`} />
          <Slider id="ll-amp" label="Signal swing in I_B" value={amp} min={0} max={40} step={1} onChange={setAmp} fmt={(x) => `±${x} μA`} />
          <Slider id="ll-vcc" label="V_CC" value={vcc} min={6} max={15} step={0.5} onChange={setVcc} fmt={(x) => `${x} V`} />
          <Slider id="ll-rc" label="R_C" value={rc} min={1} max={4} step={0.1} onChange={setRc} fmt={(x) => `${x.toFixed(1)} kΩ`} />
        </div>
        <Meters items={[["Q-point", `${icQ.toFixed(2)} mA, ${vceQ.toFixed(2)} V`], ["Saturation end", `I_C = V_CC/R_C = ${icSat.toFixed(2)} mA`], ["Cut-off end", `V_CE = V_CC = ${vcc} V`], ["Q is", pos]]} />
      </>
    );
    cap = satClip ? ["Clipping at saturation", <>The Q-point is too close to saturation for this swing: the top of I<sub>C</sub> (and the bottom of V<sub>CE</sub>) gets flattened. Move Q towards the middle.</>]
      : cutClip ? ["Clipping at cut-off", <>The base current tries to go below zero, so I<sub>C</sub> is flattened at 0 and V<sub>CE</sub> at V<sub>CC</sub>. Move Q up the load line.</>]
        : ["Clean swing", <>The dot slides along the load line and the output is a clean, bigger copy of the input. Keeping Q in the <b>middle</b> of the load line gives the biggest swing before either end clips.</>];
    stages = <Stages
      see={<p>The purple line joins V<sub>CC</sub>/R<sub>C</sub> on the I<sub>C</sub> axis to V<sub>CC</sub> on the V<sub>CE</sub> axis. Wherever you are, the transistor must sit somewhere on it.</p>}
      explore={<ul><li>Raise I<sub>BQ</sub> until the output's bottom goes flat (saturation). Lower it until the top goes flat (cut-off).</li><li>Press <b>Put Q in the middle</b>, then raise the swing: now it clips on both ends at about the same time.</li><li>Change R<sub>C</sub>: the line pivots around V<sub>CC</sub>, because its slope is −1/R<sub>C</sub>.</li></ul>}
      understand={<ul><li>The load line is just KVL for the collector loop: whatever current flows, V<sub>CE</sub> is what's left of V<sub>CC</sub> after R<sub>C</sub> takes its share.</li><li>The Q-point is where the transistor rests with no signal. The signal moves it back and forth along the line.</li><li>Too high or too low, and one side of the wave runs out of room.</li></ul>}
      science={<ul><li>V<sub>CC</sub> − I<sub>C</sub>R<sub>C</sub> − V<sub>CE</sub> = 0 → I<sub>C</sub> = −(1/R<sub>C</sub>)V<sub>CE</sub> + V<sub>CC</sub>/R<sub>C</sub> (y = mx + c).</li><li>End points: A(0, V<sub>CC</sub>/R<sub>C</sub>) saturation; B(V<sub>CC</sub>, 0) cut-off. Slope −1/R<sub>C</sub>.</li><li>Q-point = load line ∩ characteristic for I<sub>BQ</sub>; best at the centre of the load line.</li></ul>}
      exam={<p><b>U3 Essay 2</b> (DC load line, Q-point selection) and <b>Essay 6</b> (stabilisation of Q): KVL → equation → two end points → draw the line on the curves → Q at the centre → what happens near saturation / cut-off (the clipped waves here). <b>Essay 1</b>: this clipping is why biasing is needed.</p>} />;
  }

  if (mode === "fixed" || mode === "cb" || mode === "vd") {
    const s0 = solve(mode, 25), s = solve(mode, temp);
    const drift = ((s.ic - s0.ic) / s0.ic) * 100;
    const all = (["fixed", "cb", "vd"] as const).map((m) => { const a = solve(m, 25), b = solve(m, temp); return [m, ((b.ic - a.ic) / a.ic) * 100] as const; });
    const RCeff = mode === "vd" ? 3 : 2; const icSat = VCC / RCeff;
    body = (
      <>
        <div className="lab-grid2">
          <div className="lab-canvas lab-svgbox"><BiasCircuit mode={mode} s={s} /></div>
          <Plot title="Q-point at 25 °C (green) and now (orange)" xr={[0, 12.5]} yr={[0, 7]} xl="V_CE (V)" yl="I_C (mA)" curves={[]} line={[0, icSat, VCC, 0, "#7c3aed", "load line"]} dot={[s.vce, s.ic * 1e3]} marks={[{ x: s0.vce, label: "Q at 25 °C", color: "#059669" }]} />
        </div>
        <Slider id="b-temp" label="Temperature" value={temp} min={25} max={100} step={1} onChange={setTemp} fmt={(x) => `${x} °C`} />
        <Meters items={[["I_B", `${(s.ib * 1e6).toFixed(1)} μA`], ["I_C", `${(s.ic * 1e3).toFixed(2)} mA`], ["V_CE", `${s.vce.toFixed(2)} V`], ["Stability factor S", s.S.toFixed(1)], ["I_C change since 25 °C", `${drift >= 0 ? "+" : ""}${drift.toFixed(1)} %`]]} />
        <div className="lab-race">{all.map(([m, d]) => <div key={m} className={m === mode ? "is-on" : ""}><span>{m === "fixed" ? "Fixed" : m === "cb" ? "Collector-base" : "Voltage divider"}</span><i style={{ width: `${Math.min(100, Math.abs(d) * 1.2)}%` }} /><b>{d >= 0 ? "+" : ""}{d.toFixed(0)}%</b></div>)}<p>How much I<sub>C</sub> drifts at {temp} °C in each circuit</p></div>
      </>
    );
    const C: Record<string, [string, React.ReactNode]> = {
      fixed: ["Fixed bias: nothing pulls I_C back", <>I<sub>B</sub> = (V<sub>CC</sub> − V<sub>BE</sub>)/R<sub>B</sub> is fixed, so when heat raises β and I<sub>CO</sub>, I<sub>C</sub> just rises with them. S = 1 + β ≈ {s.S.toFixed(0)}: poor stability. The Q-point slides towards saturation.</>],
      cb: ["Collector-to-base bias: negative feedback", <>If I<sub>C</sub> rises, the drop across R<sub>C</sub> rises, the collector voltage falls, so less voltage is left across R<sub>B</sub>, and <b>I<sub>B</sub> falls</b> (watch it). That pulls I<sub>C</sub> back. S ≈ {s.S.toFixed(0)}, better than fixed bias.</>],
      vd: ["Voltage divider: the most stable", <>R<sub>1</sub> and R<sub>2</sub> fix the base voltage. If I<sub>C</sub> rises, V<sub>E</sub> = I<sub>E</sub>R<sub>E</sub> rises, so V<sub>BE</sub> = V<sub>B</sub> − V<sub>E</sub> falls and I<sub>B</sub> drops. S ≈ {s.S.toFixed(1)}: close to 1, the best.</>],
    };
    cap = C[mode];
    const EX: Record<string, React.ReactNode> = {
      fixed: <p><b>U3 Essay 3</b>: circuit → KVL in the base loop: I<sub>B</sub> = (V<sub>CC</sub> − V<sub>BE</sub>)/R<sub>B</sub> → I<sub>C</sub> = βI<sub>B</sub> → V<sub>CE</sub> = V<sub>CC</sub> − I<sub>C</sub>R<sub>C</sub> → S = 1 + β (∂I<sub>B</sub>/∂I<sub>C</sub> = 0) → advantages (simple) and disadvantages (poor stability, Q depends on β).</p>,
      cb: <p><b>U3 Essay 4</b>: circuit (R<sub>B</sub> from collector to base) → KVL: I<sub>B</sub> = (V<sub>CC</sub> − V<sub>BE</sub>)/[R<sub>B</sub> + (1 + β)R<sub>C</sub>] → V<sub>CE</sub> = V<sub>CC</sub> − (I<sub>C</sub> + I<sub>B</sub>)R<sub>C</sub> → the feedback chain in the caption → S = (1 + β)/[1 + βR<sub>C</sub>/(R<sub>C</sub> + R<sub>B</sub>)].</p>,
      vd: <p><b>U3 Essay 5</b> and <b>SA 2</b>: circuit → V<sub>B</sub> = V<sub>CC</sub>R<sub>2</sub>/(R<sub>1</sub> + R<sub>2</sub>) → I<sub>E</sub> = (V<sub>B</sub> − V<sub>BE</sub>)/R<sub>E</sub> → Thevenin (R<sub>B</sub>, V<sub>T</sub>) → S = (1 + β)(1 + R<sub>B</sub>/R<sub>E</sub>)/(1 + β + R<sub>B</sub>/R<sub>E</sub>) → why it is the most stable (the bar race here). <b>U3 SA 3</b>: S = ∂I<sub>C</sub>/∂I<sub>CO</sub>; smaller S = more stable.</p>,
    };
    stages = <Stages
      see={<p>Heat the transistor from 25 °C to 100 °C and watch the orange Q-point move away from the green one.</p>}
      explore={<ul><li>Try all three circuits at 100 °C and compare the bars at the bottom.</li><li>In collector-base bias, watch I<sub>B</sub> go <b>down</b> as it heats: that's the feedback working.</li></ul>}
      understand={<ul><li>Heat makes a transistor conduct more (more leakage I<sub>CO</sub>, bigger β, smaller V<sub>BE</sub>).</li><li>A good bias circuit notices I<sub>C</sub> rising and turns the base current down to fight it.</li><li>Fixed bias can't do that; collector-base does it a bit; voltage divider with R<sub>E</sub> does it best.</li></ul>}
      science={<ul><li>S = ∂I<sub>C</sub>/∂I<sub>CO</sub> = (1 + β)/[1 − β(∂I<sub>B</sub>/∂I<sub>C</sub>)]; smaller S = more stable.</li><li>Fixed: S = 1 + β. Collector-base: S = (1 + β)/[1 + βR<sub>C</sub>/(R<sub>C</sub> + R<sub>B</sub>)]. Voltage divider: S = (1 + β)(1 + R<sub>B</sub>/R<sub>E</sub>)/(1 + β + R<sub>B</sub>/R<sub>E</sub>), close to 1 when R<sub>B</sub>/R<sub>E</sub> is small.</li><li>Causes of instability: I<sub>CO</sub> doubles every 10 °C, V<sub>BE</sub> falls 2.5 mV/°C, β varies.</li></ul>}
      exam={EX[mode]} />;
  }

  if (mode === "runaway") {
    const { ic, vce, P, burnt, vce0 } = run;
    const stableCond = vce0 < VCC / 2;
    const steps = ["Temperature ↑", "I_CO ↑", "I_C ↑", "P_C = V_CE I_C ↑"];
    const hot = Math.floor(t * 1.2) % 4;
    body = (
      <>
        <div className="lab-grid2">
          <div className="lab-loop">{steps.map((s, i) => <div key={s} className={!burnt && P > 0.01 && i === hot ? "is-on" : ""}>{s}</div>)}<span>↻ the loop feeds itself</span></div>
          <Plot title="Junction temperature over time" xr={[0, 160]} yr={[0, 160]} xl="time" yl="T_j (°C)" curves={[{ pts: hist.map((v, i) => [i, v] as [number, number]), color: burnt ? "#dc2626" : "#d97706" }]} marks={[{ y: 150, label: "150 °C: burns out", color: "#dc2626" }]} />
        </div>
        <Controls>
          <button type="button" className="lab-btn is-go" onClick={() => { setTj(25); setHist([]); setPlaying(true); }}>🔁 Start again at 25 °C</button>
          <Toggle on={playing} onClick={() => setPlaying((p) => !p)}>{playing ? "⏸ Pause" : "▶ Run"}</Toggle>
        </Controls>
        <div className="lab-grid2">
          <Slider id="tr-rc" label="Collector resistor R_C" value={rcR} min={0} max={3} step={0.05} onChange={(v) => { setRcR(v); }} fmt={(x) => (x === 0 ? "0 Ω (transformer-coupled)" : `${(x * 1000).toFixed(0)} Ω`)} />
          <Slider id="tr-th" label="Thermal resistance θ (poor heat sink = high)" value={theta} min={50} max={400} step={10} onChange={setTheta} fmt={(x) => `${x} °C/W`} />
        </div>
        <Meters items={[["Junction temp T_j", `${tj.toFixed(0)} °C`], ["I_C", `${(ic * 1e3).toFixed(1)} mA`], ["V_CE", `${vce.toFixed(2)} V`], ["P_C = V_CE I_C", `${(P * 1e3).toFixed(0)} mW`], ["Design check: V_CEQ < V_CC/2 ?", `${vce0.toFixed(1)} V → ${stableCond ? "yes: stable" : "no: can run away"}`]]} />
      </>
    );
    cap = burnt ? ["Thermal runaway: the transistor burnt out", <>Each rise in temperature raised I<sub>CO</sub> and I<sub>C</sub>, which raised the power and the temperature again. The loop never stopped. Press Start again and try a bigger R<sub>C</sub> or a better heat sink (lower θ).</>]
      : stableCond ? ["Stable: V_CEQ is below V_CC/2", <>The resting point sits below half of V<sub>CC</sub>. Now when I<sub>C</sub> rises, V<sub>CE</sub> falls fast enough that the power V<sub>CE</sub>I<sub>C</sub> stops growing. The temperature settles instead of running away.</>]
        : ["Watch the loop", <>With V<sub>CE</sub> above V<sub>CC</sub>/2, more current means <b>more</b> heat: the temperature keeps climbing. Unless the heat sink (θ) can get rid of it, this ends in thermal runaway.</>];
    stages = <Stages
      see={<p>Press <b>Start again</b> with R<sub>C</sub> = 0 (a transformer-coupled stage, so V<sub>CE</sub> ≈ V<sub>CC</sub>) and watch the temperature curve. Then set R<sub>C</sub> to 2000 Ω and start again.</p>}
      explore={<ul><li>Find the R<sub>C</sub> where V<sub>CE</sub> drops below V<sub>CC</sub>/2. Does it still run away?</li><li>Lower θ (a better heat sink) and try again.</li></ul>}
      understand={<ul><li>A transistor that gets warm leaks more current. More current makes it warmer. That's a loop.</li><li>If the loop wins, the temperature climbs until the transistor is destroyed: thermal runaway.</li><li>It can't run away if extra current makes less heat, which happens when V<sub>CE</sub> is under half of V<sub>CC</sub>.</li></ul>}
      science={<ul><li>T<sub>j</sub> − T<sub>A</sub> = θP<sub>D</sub>, θ in °C/W.</li><li>Stability: ∂P<sub>C</sub>/∂T<sub>j</sub> &lt; 1/θ, i.e. [V<sub>CC</sub> − 2I<sub>C</sub>(R<sub>C</sub> + R<sub>E</sub>)] · S · 0.07I<sub>CO</sub> &lt; 1/θ.</li><li>Always satisfied if V<sub>CC</sub> &lt; 2I<sub>C</sub>(R<sub>C</sub> + R<sub>E</sub>) → <b>V<sub>CE</sub> &lt; V<sub>CC</sub>/2</b>.</li></ul>}
      exam={<p><b>U3 Essay 7</b>: define thermal runaway with the loop (T → I<sub>CO</sub> → I<sub>C</sub> → P<sub>C</sub> → T) → thermal resistance θ → condition ∂P<sub>C</sub>/∂T<sub>j</sub> &lt; 1/θ → P<sub>C</sub> for voltage-divider bias → differentiate → V<sub>CE</sub> &lt; V<sub>CC</sub>/2.</p>} />;
  }

  if (mode === "diode") {
    const RE = 800, VTn = 1.5, VTc = 0.8; // V_T without and with the diode, both give 1 mA at 25 °C
    const vbe = vbeT(temp), vd = vbeT(temp);
    const icNo = (VTn - vbe) / RE, icYes = (VTc - vbe + vd) / RE;
    const ic0 = (VTn - 0.7) / RE;
    body = (
      <>
        <div className="lab-grid2">
          <div className="lab-canvas lab-svgbox">
            <svg viewBox="0 0 360 250" role="img" aria-label="Diode compensation circuit">
              <polyline points="30,20 330,20" {...W2} />{T(30, 14, "+V_CC", "#7c3aed", "start", 700)}
              <polyline points="230,20 230,46" {...W2} /><Resistor x={230} y={76} label="R_C" /><polyline points="230,106 230,116 184,116 184,120" {...W2} />
              <polyline points="80,20 80,46" {...W2} /><Resistor x={80} y={76} label="R₁" /><polyline points="80,106 80,154 150,154" {...W2} /><polyline points="80,154 80,170" {...W2} /><Resistor x={80} y={196} len={46} label="R₂" /><polyline points="80,219 80,232 330,232" {...W2} />
              <Npn x={150} y={154} />
              <polyline points="184,188 184,190" {...W2} /><Resistor x={184} y={204} len={28} label="R_E" />
              {comp ? <><Diode x1={184} y1={218} x2={184} y2={232} on /><polyline points="184,226 300,226 300,200" {...W2} />{T(304, 196, "R_D to V_DD", "#8a7a85", "start", 500)}{T(200, 246, "D keeps forward biased", "#b45309", "start", 600)}</> : <polyline points="184,218 184,232" {...W2} />}
              {T(240, 160, `V_BE ${vbe.toFixed(3)} V`, "#2563eb", "start", 700)}
              {comp && T(240, 176, `V_D ${vd.toFixed(3)} V`, "#b45309", "start", 700)}
            </svg>
          </div>
          <Plot title="Collector current as it heats up" xr={[25, 100]} yr={[0.9, 1.3]} xl="temperature (°C)" yl="I_C (mA)" curves={[{ pts: range(25, 100).map((T2) => [T2, ((VTn - vbeT(T2)) / RE) * 1e3] as [number, number]), color: "#dc2626", label: "no diode" }, { pts: range(25, 100).map((T2) => [T2, 1.0] as [number, number]), color: "#059669", label: "with diode" }]} dot={[temp, (comp ? icYes : icNo) * 1e3]} />
        </div>
        <Controls><Toggle on={comp} onClick={() => setComp((c) => !c)}>{comp ? "✅ Diode in the circuit" : "➕ Add the diode"}</Toggle></Controls>
        <Slider id="dc-t" label="Temperature" value={temp} min={25} max={100} step={1} onChange={setTemp} fmt={(x) => `${x} °C`} />
        <Meters items={[["V_BE", `${vbe.toFixed(3)} V (−2.5 mV/°C)`], ["V_D", comp ? `${vd.toFixed(3)} V (−2.5 mV/°C)` : "—"], ["I_C now", `${((comp ? icYes : icNo) * 1e3).toFixed(3)} mA`], ["Change since 25 °C", `${((((comp ? icYes : icNo) - ic0) / ic0) * 100).toFixed(1)} %`]]} />
      </>
    );
    cap = comp ? ["Compensated: V_BE and V_D cancel", <>Both the transistor's V<sub>BE</sub> and the diode's V<sub>D</sub> fall by 2.5 mV/°C, because they are the same material. In I<sub>C</sub> ≈ (V<sub>T</sub> − V<sub>BE</sub> + V<sub>D</sub>)/R<sub>E</sub> their changes cancel, so I<sub>C</sub> stays flat.</>]
      : ["Without the diode, I_C creeps up", <>As it heats, V<sub>BE</sub> falls, so more of V<sub>T</sub> is left across R<sub>E</sub> and I<sub>C</sub> = (V<sub>T</sub> − V<sub>BE</sub>)/R<sub>E</sub> rises.</>];
    stages = <Stages
      see={<p>Heat it to 100 °C without the diode, then add the diode and heat it again. Compare the red and green lines.</p>}
      explore={<ul><li>Watch the two voltage meters: V<sub>BE</sub> and V<sub>D</sub> change together, step for step.</li></ul>}
      understand={<ul><li>The diode is a "twin" of the transistor's base-emitter junction: same material, so heat changes it the same way.</li><li>It is placed so its voltage works against V<sub>BE</sub>. When one changes, the other cancels it.</li></ul>}
      science={<ul><li>(a) V<sub>BE</sub> compensation: V<sub>T</sub> = I<sub>B</sub>R<sub>B</sub> + V<sub>BE</sub> + I<sub>E</sub>R<sub>E</sub> − V<sub>D</sub> → I<sub>C</sub> ≈ (V<sub>T</sub> − V<sub>BE</sub> + V<sub>D</sub>)/R<sub>E</sub>.</li><li>(b) I<sub>CO</sub> compensation: a reverse-biased diode from base to ground; its leakage I<sub>O</sub> ≈ I<sub>CO</sub>, so I<sub>C</sub> = βI − βI<sub>O</sub> + (1 + β)I<sub>CO</sub> ≈ βI.</li><li>Used in ICs and class-B push-pull biasing.</li></ul>}
      exam={<p><b>U3 Essay 8</b>: what diode compensation is (same material) → (a) V<sub>BE</sub> compensation with the circuit and the I<sub>C</sub> equation → "both fall 2.5 mV/°C, difference constant" → (b) I<sub>CO</sub> compensation → advantages.</p>} />;
  }

  return (
    <LabFrame title="Biasing and stability" modes={[["load", "Load line & Q"], ["fixed", "Fixed bias"], ["cb", "Collector-base"], ["vd", "Voltage divider"], ["runaway", "Thermal runaway"], ["diode", "Diode compensation"]]} mode={mode} onMode={(m) => setMode(m as Mode)}>
      {body}
      <StepBox t={cap[0]} d={cap[1]} />
      {stages}
<RealCheck rows={[["V_BE change", "−2.5 mV/°C", "−2.5 mV/°C: real"], ["I_CO growth", "doubles every 10 °C", "doubles every 10 °C: real (about 7% per °C)"], ["I_CO size", "0.1 μA (bias tabs)", "nA for silicon, μA for germanium: shown bigger so you can see it"], ["Heating up", "seconds", "seconds to minutes, depending on the heat sink (θ)"]]} />
      <Note>{mode === "runaway" ? "a fixed-bias stage with a germanium power transistor's large leakage (30 μA at 25 °C, doubling every 10 °C) and a simple heating model with a 1-second thermal lag." : "β = 100 rising 0.8 %/°C, I_CO = 0.1 μA at 25 °C doubling every 10 °C, V_BE falling 2.5 mV/°C; component values are typical textbook choices."}</Note>
    </LabFrame>
  );
}
