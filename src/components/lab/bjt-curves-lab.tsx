"use client";

import * as React from "react";
import { Controls, LabFrame, Meters, Note, Slider, Stages, StepBox, useClock, RealCheck, type Cue } from "@/components/lab/lab-kit";
import { Plot, range } from "@/components/lab/plot";

/*
 * Visual Lab · CB, CE and CC characteristics, and the CE amplifier (U2 SA 4, Essays 2, 3, 4, 5, 8).
 * Curves are smooth textbook-shaped models of a silicon NPN with β = 100, cut-in ≈ 0.6 V, early-effect slope added for realism.
 */

type Mode = "cb" | "ce" | "cc" | "amp";
const BETA = 100, ALPHA = BETA / (BETA + 1);

const inDiode = (v: number, k: number, vk = 0.55) => k * Math.max(0, v - vk) ** 2;
const cbIE = (veb: number, vcb: number) => inDiode(veb + 0.025 * (vcb / 10), 60); // mA; higher V_CB shifts left
const cbIC = (ie: number, vcb: number) => (vcb <= -0.6 ? 0 : ALPHA * ie * (1 - Math.exp(-(vcb + 0.6) / 0.1)) * (1 + 0.002 * Math.max(0, vcb)));
const ceIB = (vbe: number, vce: number) => inDiode(vbe - 0.03 * Math.min(1, vce / 10), 1100); // μA; higher V_CE shifts right
const ccIB = (vbc: number, vec: number) => 100 * Math.tanh(Math.max(0, vec - 0.6 - vbc) / 2.5); // μA; falls as V_BC rises
const ceIC = (ib: number, vce: number) => (BETA * ib / 1000) * (1 + vce / 100) * (1 - Math.exp(-Math.max(0, vce) / 0.09)) + 0.02 * (1 - Math.exp(-Math.max(0, vce) / 0.2)); // mA

function Symbol({ common }: { common: "B" | "E" | "C" }) {
  const hl = (t: "B" | "E" | "C") => (common === t ? "#7c3aed" : "#4b3a46");
  const inp = common === "B" ? "E" : "B", out = common === "C" ? "E" : "C";
  return (
    <svg viewBox="0 0 250 130" className="lab-sym" role="img" aria-label={`Common ${common} configuration`}>
      <circle cx={100} cy={65} r={36} fill="#fff" stroke="#d8ccd4" />
      <line x1={88} y1={40} x2={88} y2={90} stroke="#4b3a46" strokeWidth={3} />
      <line x1={40} y1={65} x2={88} y2={65} stroke={hl("B")} strokeWidth={common === "B" ? 4 : 2.2} />
      <line x1={88} y1={52} x2={118} y2={30} stroke={hl("C")} strokeWidth={common === "C" ? 4 : 2.2} /><line x1={118} y1={30} x2={118} y2={8} stroke={hl("C")} strokeWidth={common === "C" ? 4 : 2.2} />
      <line x1={88} y1={78} x2={118} y2={100} stroke={hl("E")} strokeWidth={common === "E" ? 4 : 2.2} /><line x1={118} y1={100} x2={118} y2={124} stroke={hl("E")} strokeWidth={common === "E" ? 4 : 2.2} />
      <polygon points="118,100 106,99 112,90" fill={hl("E")} />
      <text x={34} y={60} fontSize={12} fontWeight={700} fill={hl("B")} textAnchor="end">B</text><text x={128} y={14} fontSize={12} fontWeight={700} fill={hl("C")}>C</text><text x={128} y={124} fontSize={12} fontWeight={700} fill={hl("E")}>E</text>
      <text x={150} y={52} fontSize={10.5} fill="#2563eb" fontWeight={700}>input: {inp}</text>
      <text x={150} y={68} fontSize={10.5} fill="#d97706" fontWeight={700}>output: {out}</text>
      <text x={150} y={84} fontSize={10.5} fill="#7c3aed" fontWeight={700}>common: {common}</text>
    </svg>
  );
}

export function BjtCurvesLab({ initial = "ce", cue }: { initial?: Mode; cue?: Cue }) {
  const [mode, setMode] = React.useState<Mode>(initial);
  // CB
  const [ie, setIe] = React.useState(3); const [vcb, setVcb] = React.useState(5); const [veb, setVeb] = React.useState(0.75);
  // CE / CC
  const [ib, setIb] = React.useState(30); const [vce, setVce] = React.useState(6); const [vbe, setVbe] = React.useState(0.75);
  const [vbc, setVbc] = React.useState(1);
  // amplifier
  const [rc, setRc] = React.useState(2); const [ibq, setIbq] = React.useState(30); const [vin, setVin] = React.useState(10);
  const [playing, setPlaying] = React.useState(true); const [slow, setSlow] = React.useState(false);
  const [t] = useClock(playing, slow, Math.PI * 2 / 3);

  React.useEffect(() => { if (!cue) return; if (cue.mode) setMode(cue.mode as Mode); if (typeof cue.vce === "number") setVce(cue.vce); if (typeof cue.ib === "number") setIb(cue.ib); if (typeof cue.vcb === "number") setVcb(cue.vcb); if (typeof cue.ie === "number") setIe(cue.ie); if (typeof cue.vin === "number") setVin(cue.vin); if (typeof cue.ibq === "number") setIbq(cue.ibq); }, [cue]);
  let body: React.ReactNode = null, cap: [string, React.ReactNode] = ["", ""], stages: React.ReactNode = null;

  if (mode === "cb") {
    const ieIn = cbIE(veb, vcb), ic = cbIC(ie, vcb);
    const region = ie <= 0.01 ? "Cut-off" : vcb < 0 ? "Saturation" : "Active";
    body = (
      <>
        <div className="lab-grid2">
          <Plot title="Input: I_E vs V_EB" xr={[0, 0.9]} yr={[0, 5]} xl="V_EB (V)" yl="I_E (mA)" curves={[0, 10].map((v) => ({ pts: range(0, 0.9).map((x) => [x, cbIE(x, v)] as [number, number]), color: v === 0 ? "#93c5fd" : "#2563eb", label: `V_CB=${v} V`, hi: Math.abs(vcb - v) < 5 }))} dot={[veb, Math.min(5, ieIn)]} />
          <Plot title="Output: I_C vs V_CB" xr={[-1, 20]} yr={[0, 5.5]} xl="V_CB (V)" yl="I_C (mA)" bands={[{ x0: -1, x1: 0, color: "rgba(244,114,182,.12)", label: "saturation" }, { x0: 0, x1: 20, y1: 0.15, y0: 0, color: "rgba(148,163,184,.25)" }]} curves={[0, 1, 2, 3, 4, 5].map((e) => ({ pts: range(-1, 20, 120).map((x) => [x, cbIC(e, x)] as [number, number]), color: "#d97706", label: `I_E=${e} mA`, hi: Math.abs(e - ie) < 0.5 }))} dot={[vcb, ic]} />
        </div>
        <div className="lab-grid2">
          <Slider id="cb-veb" label="V_EB (input)" value={veb} min={0} max={0.9} step={0.01} onChange={setVeb} fmt={(x) => `${x.toFixed(2)} V`} />
          <Slider id="cb-vcb" label="V_CB (output)" value={vcb} min={-1} max={20} step={0.1} onChange={setVcb} fmt={(x) => `${x.toFixed(1)} V`} />
          <Slider id="cb-ie" label="I_E (for the output graph)" value={ie} min={0} max={5} step={0.1} onChange={setIe} fmt={(x) => `${x.toFixed(1)} mA`} />
        </div>
        <Meters items={[["I_E from input graph", `${ieIn.toFixed(2)} mA`], ["I_C = α I_E", `${ic.toFixed(2)} mA`], ["α", ALPHA.toFixed(3)], ["Region", region]]} />
      </>
    );
    cap = region === "Saturation" ? ["Saturation: V_CB is negative", <>Both junctions are now forward biased, so the collector no longer collects well and I<sub>C</sub> drops quickly to zero (left of the I<sub>C</sub> axis).</>]
      : region === "Cut-off" ? ["Cut-off: I_E = 0", <>No emitter current, so only the tiny leakage I<sub>CBO</sub> flows in the collector.</>]
        : ["Active: I_C ≈ I_E, flat lines", <>With J<sub>E</sub> forward and J<sub>C</sub> reverse biased, I<sub>C</sub> = αI<sub>E</sub> and hardly changes with V<sub>CB</sub>. The lines are flat, so the output resistance is very high. Raising V<sub>CB</sub> also shifts the input curve to the left (early effect).</>];
    stages = <Stages
      see={<p>Two graphs: the input looks like a diode curve; the output is a set of flat lines, one for each I<sub>E</sub>.</p>}
      explore={<ul><li>Slide V<sub>CB</sub> below 0: the dot falls off the flat line (saturation).</li><li>Change I<sub>E</sub>: each line sits at I<sub>C</sub> ≈ I<sub>E</sub>.</li><li>Watch the input curve move left as V<sub>CB</sub> goes up.</li></ul>}
      understand={<ul><li>In CB the input is at the emitter, the output at the collector, and the base is shared.</li><li>Almost every carrier the emitter sends reaches the collector, so I<sub>C</sub> is just a little less than I<sub>E</sub> (gain below 1).</li><li>But the collector doesn't care about V<sub>CB</sub>, so the lines are flat.</li></ul>}
      science={<ul><li>Input resistance r<sub>i</sub> = ΔV<sub>EB</sub>/ΔI<sub>E</sub>: low (20–100 Ω).</li><li>Output resistance r<sub>o</sub> = ΔV<sub>CB</sub>/ΔI<sub>C</sub>: very high (≈1 MΩ).</li><li>Current gain α = ΔI<sub>C</sub>/ΔI<sub>E</sub> &lt; 1. Regions: active, saturation (V<sub>CB</sub> &lt; 0), cut-off (I<sub>E</sub> = 0).</li><li>High-frequency use: low input capacitance and no phase inversion, so it suits RF amplifiers.</li></ul>}
      exam={<p><b>U2 Essay 2</b>: circuit (base common) → input characteristics (diode-like, shifts left with V<sub>CB</sub>, r<sub>i</sub>) → output characteristics (three regions, flat lines, r<sub>o</sub>, α) → why it is used at high frequency. <b>U2 SA 4</b>: the three configurations are the tabs of this lab.</p>} />;
  }

  if (mode === "ce" || mode === "cc") {
    const cc = mode === "cc";
    const ibIn = cc ? ccIB(vbc, vce) : ceIB(vbe, vce), ic = ceIC(ib, vce), iOut = cc ? ic + ib / 1000 : ic;
    const region = ib <= 0.5 ? "Cut-off" : vce < 0.3 ? "Saturation" : "Active";
    body = (
      <>
        <Symbol common={cc ? "C" : "E"} />
        <div className="lab-grid2">
          {cc
            ? <Plot title="Input: I_B vs V_BC" xr={[0, 8]} yr={[0, 100]} xl="V_BC (V)" yl="I_B (μA)" curves={[4, 8].map((ve) => ({ pts: range(0, 8, 160).map((x) => [x, ccIB(x, ve)] as [number, number]), color: ve === 4 ? "#93c5fd" : "#2563eb", label: `V_EC=${ve} V`, hi: Math.abs(vce - ve) < 2 }))} dot={[vbc, Math.min(100, ibIn)]} />
            : <Plot title="Input: I_B vs V_BE" xr={[0, 0.9]} yr={[0, 100]} xl="V_BE (V)" yl="I_B (μA)" curves={[1, 10].map((v) => ({ pts: range(0, 0.9).map((x) => [x, ceIB(x, v)] as [number, number]), color: v === 1 ? "#93c5fd" : "#2563eb", label: `V_CE=${v} V`, hi: Math.abs(vce - v) < 5 }))} dot={[vbe, Math.min(100, ibIn)]} />}
          <Plot title={cc ? "Output: I_E vs V_EC" : "Output: I_C vs V_CE"} xr={[0, 12]} yr={[0, 6.5]} xl={cc ? "V_EC (V)" : "V_CE (V)"} yl={cc ? "I_E (mA)" : "I_C (mA)"} bands={[{ x0: 0, x1: 0.3, color: "rgba(244,114,182,.16)", label: "sat" }, { x0: 0.3, x1: 12, y0: 0, y1: 0.12, color: "rgba(148,163,184,.3)" }]} marks={[{ y: 0.06, label: "cut-off (I_B = 0)", color: "#64748b" }]} curves={[0, 10, 20, 30, 40, 50].map((b) => ({ pts: range(0, 12, 140).map((x) => [x, ceIC(b, x) + (cc ? b / 1000 : 0)] as [number, number]), color: "#d97706", label: b ? `${b} μA` : "", hi: Math.abs(b - ib) < 5 }))} dot={[vce, iOut]} />
        </div>
        <div className="lab-grid2">
          {cc ? <Slider id="cc-vbc" label="V_BC (input)" value={vbc} min={0} max={8} step={0.05} onChange={setVbc} fmt={(x) => `${x.toFixed(2)} V`} />
            : <Slider id="ce-vbe" label="V_BE (input)" value={vbe} min={0} max={0.9} step={0.01} onChange={setVbe} fmt={(x) => `${x.toFixed(2)} V`} />}
          <Slider id="ce-vce" label={cc ? "V_EC (output)" : "V_CE (output)"} value={vce} min={0} max={12} step={0.05} onChange={setVce} fmt={(x) => `${x.toFixed(2)} V`} />
          <Slider id="ce-ib" label="I_B (for the output graph)" value={ib} min={0} max={50} step={1} onChange={setIb} fmt={(x) => `${x} μA`} />
        </div>
        <Meters items={cc
          ? [["I_B from input graph", `${ibIn.toFixed(1)} μA`], ["I_E = (1+β) I_B", `${iOut.toFixed(2)} mA`], ["Current gain γ = 1+β", String(BETA + 1)], ["Region", region]]
          : [["I_B from input graph", `${ibIn.toFixed(1)} μA`], ["I_C ≈ β I_B", `${ic.toFixed(2)} mA`], ["β", String(BETA)], ["Region", region]]} />
      </>
    );
    cap = region === "Saturation" ? ["Saturation: V_CE below about 0.3 V", <>Both junctions are forward biased. The collector is "full", so I<sub>C</sub> no longer follows β I<sub>B</sub>; it falls steeply as V<sub>CE</sub> → 0. The transistor acts like a closed switch.</>]
      : region === "Cut-off" ? ["Cut-off: I_B = 0", <>Both junctions are reverse biased. Only a tiny leakage I<sub>CEO</sub> flows: the transistor acts like an open switch.</>]
        : [cc ? "Active: I_E ≈ (1 + β) I_B" : "Active: I_C = β I_B", cc ? <>Output current is the emitter current, almost the same as I<sub>C</sub>, so the output graph looks just like CE. On the input side, raising V<sub>BC</sub> <b>lowers</b> I<sub>B</sub>, because V<sub>BE</sub> = V<sub>EC</sub> − V<sub>BC</sub> gets smaller.</> : <>J<sub>E</sub> forward, J<sub>C</sub> reverse. Each line sits at I<sub>C</sub> = β I<sub>B</sub> and rises only slightly with V<sub>CE</sub> (early effect). A higher V<sub>CE</sub> also shifts the input curve to the right.</>];
    stages = cc
      ? <Stages
        see={<p>Notice how different the CC input graph is: it falls as V<sub>BC</sub> rises. The output graph looks like CE.</p>}
        explore={<ul><li>Slide V<sub>BC</sub> towards V<sub>EC</sub>: I<sub>B</sub> drops to zero.</li><li>On the output graph, I<sub>E</sub> = (1 + β) I<sub>B</sub>.</li></ul>}
        understand={<ul><li>In CC the input is at the base and the output is at the emitter. The emitter simply <b>follows</b> the base, about 0.7 V lower.</li><li>So the voltage gain is about 1, with no phase change: an emitter follower.</li><li>It takes very little current from the input (high input resistance) and can drive a heavy load (low output resistance), so it is used as a buffer for impedance matching.</li></ul>}
        science={<ul><li>Current gain γ = ΔI<sub>E</sub>/ΔI<sub>B</sub> = 1 + β (high).</li><li>Voltage gain ≈ 1 (slightly less); phase shift 0°.</li><li>Input resistance very high (≈750 kΩ); output resistance very low (≈50 Ω).</li></ul>}
        exam={<ul><li><b>U2 Essay 5</b> (CC characteristics, emitter follower): input curve falls with V<sub>BC</sub> → output like CE → "the emitter follows the base" → impedance matching.</li><li><b>U2 Essay 4</b> (CB vs CE vs CC): use the three tabs. CB: r<sub>i</sub> low, r<sub>o</sub> high, α &lt; 1, 0°. CE: medium, medium, β, 180°, highest power gain. CC: r<sub>i</sub> very high, r<sub>o</sub> very low, 1 + β, A<sub>v</sub> ≈ 1, 0°.</li></ul>} />
      : <Stages
        see={<p>Input graph: a diode curve. Output graph: a set of almost-flat lines, one per base current, about 1 mA apart for every 10 μA.</p>}
        explore={<ul><li>Slide V<sub>CE</sub> under 0.3 V: the dot falls into the pink <b>saturation</b> band.</li><li>Set I<sub>B</sub> = 0: the dot drops to the grey <b>cut-off</b> strip.</li><li>Anywhere else is the <b>active</b> region, where I<sub>C</sub> = β I<sub>B</sub>.</li></ul>}
        understand={<ul><li>The base current is the "tap": each extra 10 μA at the base gives about 1 mA more at the collector.</li><li>Once V<sub>CE</sub> is more than a few tenths of a volt, the collector collects everything it can, so the lines go flat.</li></ul>}
        science={<ul><li>r<sub>i</sub> = ΔV<sub>BE</sub>/ΔI<sub>B</sub> (≈1 kΩ); r<sub>o</sub> = ΔV<sub>CE</sub>/ΔI<sub>C</sub> (≈10 kΩ); β = ΔI<sub>C</sub>/ΔI<sub>B</sub>.</li><li>Active: J<sub>E</sub> forward, J<sub>C</sub> reverse (amplifier). Saturation: both forward (switch ON). Cut-off: both reverse (switch OFF).</li></ul>}
        exam={<p><b>U2 Essay 3</b>: circuit (emitter common) → input characteristics (diode-like, shift right with V<sub>CE</sub>, r<sub>i</sub>) → output characteristics with the three regions shaded like here → r<sub>o</sub> and β.</p>} />;
  }

  if (mode === "amp") {
    const VCC = 12, ri = 1; // kΩ
    const ibNow = ibq + (vin / ri) * Math.sin(t); // μA (mV / kΩ = μA)
    const icSat = VCC / rc;
    const icOf = (i: number) => Math.max(0, Math.min(icSat * 0.985, (BETA * i) / 1000));
    const icNow = icOf(ibNow), vceNow = Math.max(0.2, VCC - icNow * rc), icQ = icOf(ibq), vceQ = VCC - icQ * rc;
    const av = (BETA * rc) / ri;
    const clipped = (BETA * (ibq + vin / ri)) / 1000 > icSat * 0.985 || ibq - vin / ri < 0;
    const tt = range(0, 4 * Math.PI, 160);
    body = (
      <>
        <div className="lab-grid2">
          <Plot title="Output characteristics with the load line" xr={[0, 12.5]} yr={[0, 8]} xl="V_CE (V)" yl="I_C (mA)" curves={[10, 20, 30, 40, 50, 60].map((b) => ({ pts: range(0, 12.5, 120).map((x) => [x, ceIC(b, x)] as [number, number]), color: "#e9c39b", label: `${b} μA` }))} line={[0, icSat, VCC, 0, "#7c3aed", "load line"]} dot={[vceNow, icNow]} marks={[{ x: vceQ, label: "Q", color: "#059669" }]} />
          <div className="grid gap-2">
            <Plot h={120} title="Input signal vᵢ (mV)" xr={[0, 4 * Math.PI]} yr={[-40, 40]} xl="time" yl="mV" curves={[{ pts: tt.map((x) => [x, vin * Math.sin(x)] as [number, number]), color: "#2563eb" }]} dot={[t % (4 * Math.PI), vin * Math.sin(t)]} />
            <Plot h={120} title="Output v_CE (V)" xr={[0, 4 * Math.PI]} yr={[0, 12]} xl="time" yl="V" curves={[{ pts: tt.map((x) => [x, Math.max(0.2, VCC - icOf(ibq + (vin / ri) * Math.sin(x)) * rc)] as [number, number]), color: "#d97706" }]} dot={[t % (4 * Math.PI), vceNow]} marks={[{ y: vceQ, label: "V_CEQ", color: "#059669" }]} />
          </div>
        </div>
        <Controls playing={playing} setPlaying={setPlaying} slow={slow} setSlow={setSlow} />
        <div className="lab-grid2">
          <Slider id="amp-vin" label="Input amplitude vᵢ" value={vin} min={0} max={40} step={1} onChange={setVin} fmt={(x) => `${x} mV`} />
          <Slider id="amp-ibq" label="Bias base current I_BQ" value={ibq} min={5} max={60} step={1} onChange={setIbq} fmt={(x) => `${x} μA`} />
          <Slider id="amp-rc" label="Collector resistor R_C" value={rc} min={1} max={4} step={0.1} onChange={setRc} fmt={(x) => `${x.toFixed(1)} kΩ`} />
        </div>
        <Meters items={[["Base current now", `${ibNow.toFixed(1)} μA`], ["Collector current now", `${icNow.toFixed(2)} mA`], ["v_CE now", `${vceNow.toFixed(2)} V`], ["Voltage gain βR_C/rᵢ", `${av.toFixed(0)} (180° shift)`]]} />
      </>
    );
    cap = clipped ? ["The output is clipping", <>The swing is too big for this Q-point: the dot hits the end of the load line ({(BETA * (ibq + vin / ri)) / 1000 > icSat * 0.985 ? "saturation" : "cut-off"}) and the output wave gets flattened. Lower the input or move the Q-point to the middle.</>]
      : ["Amplifying: small in, big out, upside down", <>A {vin} mV input wiggles the base current by ±{(vin / ri).toFixed(0)} μA. The collector current wiggles β times more, ±{((BETA * vin) / ri / 1000).toFixed(2)} mA, and through R<sub>C</sub> that becomes ±{((BETA * vin * rc) / ri / 1000).toFixed(2)} V. When the input goes up, I<sub>C</sub>R<sub>C</sub> goes up, so V<sub>CE</sub> goes <b>down</b>: 180° out of phase.</>];
    stages = <Stages
      see={<p>Watch the dot slide up and down the purple load line while the two waves play: the blue input is tiny, the orange output is big and upside down.</p>}
      explore={<ul><li>Raise the input amplitude until the output gets flat tops: that's clipping.</li><li>Move I<sub>BQ</sub> so the green Q sits in the middle of the load line: now the biggest clean swing fits.</li><li>Raise R<sub>C</sub>: the gain goes up and the load line gets flatter.</li></ul>}
      understand={<ul><li>The transistor is set up (biased) so it sits in the middle of the active region.</li><li>The small input pushes the base current a little up and down. The collector copies that, β times bigger.</li><li>That big current change through R<sub>C</sub> makes a big voltage change: amplification.</li></ul>}
      science={<ul><li>Biased in the active region: J<sub>E</sub> forward, J<sub>C</sub> reverse.</li><li>V<sub>CE</sub> = V<sub>CC</sub> − I<sub>C</sub>R<sub>C</sub>.</li><li>A<sub>i</sub> = ΔI<sub>C</sub>/ΔI<sub>B</sub> = β; A<sub>v</sub> = β R<sub>C</sub>/r<sub>i</sub>. Output is 180° out of phase with the input.</li></ul>}
      exam={<p><b>U2 Essay 8</b>: CE amplifier circuit → biasing in the active region → small change in I<sub>B</sub> → β times bigger change in I<sub>C</sub> → large change across R<sub>C</sub> → V<sub>CE</sub> = V<sub>CC</sub> − I<sub>C</sub>R<sub>C</sub> → 180° phase shift → A<sub>i</sub> = β, A<sub>v</sub> = βR<sub>C</sub>/r<sub>i</sub> (e.g. 100 × 5k/1k = 500).</p>} />;
  }

  return (
    <LabFrame title="Transistor configurations" modes={[["cb", "Common base"], ["ce", "Common emitter"], ["cc", "Common collector"], ["amp", "Amplifier"]]} mode={mode} onMode={(m) => setMode(m as Mode)}>
      {mode === "cb" && <Symbol common="B" />}
      {body}
      <StepBox t={cap[0]} d={cap[1]} />
      {stages}
<RealCheck rows={[["Curve shapes", "smooth model", "same shapes as a curve tracer shows for a silicon NPN"], ["β", "exactly 100", "varies from transistor to transistor (20–500) and with temperature"], ["Amplifier input", "20 mV at 1 cycle per 3 s", "mV signals at audio or radio frequencies"]]} />
      <Note>smooth model curves for a silicon NPN with β = 100 and cut-in near 0.6 V; the amplifier uses r_i = 1 kΩ and V_CC = 12 V and ignores the coupling capacitors.</Note>
    </LabFrame>
  );
}
