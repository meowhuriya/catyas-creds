"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { Controls, Diode, Flow, LabFrame, Meters, Note, Resistor, Slider, Stages, StepBox, Toggle, Wave, fmtV, useClock, RealCheck, type Cue } from "@/components/lab/lab-kit";

/*
 * Visual Lab · Series positive clipper and positive clamper (U1 Essays 7, 8).
 * Clipper: ideal diode in series, cathode towards the input. Clamper: series C, shunt diode (anode to ground), R_L across the output.
 * The clamper is simulated step by step: while the diode is ON, C charges instantly; while OFF, C discharges through R_L with time constant RC.
 */

type Mode = "clip" | "clamp";
type P = [number, number];
const TAU = Math.PI * 2;

function simClamper(vm: number, rcCycles: number, drop: number) {
  const N = 960, out = new Float64Array(N + 1), vc = new Float64Array(N + 1), on = new Uint8Array(N + 1);
  let c = 0; const dth = (2 * TAU) / N;
  for (let i = 0; i <= N; i++) {
    const th = i * dth, vin = vm * Math.sin(th);
    c -= c * (dth / TAU) / rcCycles; // discharge through R_L
    let o = vin + c, d = 0;
    if (o < -drop) { c = -drop - vin; o = -drop; d = 1; } // diode ON: clamps the output, C charges
    out[i] = o; vc[i] = c; on[i] = d;
  }
  return { out, vc, on, N, dth };
}

export function WaveShaperLab({ initial = "clip", cue }: { initial?: Mode; cue?: Cue }) {
  const [mode, setMode] = React.useState<Mode>(initial);
  const [playing, setPlaying] = React.useState(true);
  const [slow, setSlow] = React.useState(false);
  const [vm, setVm] = React.useState(10);
  const [real, setReal] = React.useState(false);
  const [bigRC, setBigRC] = React.useState(true);
  const [t, setT] = useClock(playing, slow, TAU / 4);
  const drop = real ? 0.7 : 0;
  const sim = React.useMemo(() => simClamper(vm, bigRC ? 20 : 0.15, drop), [vm, bigRC, drop]);
  const idx = (th: number) => { let x = th; if (x > 2 * TAU) x = TAU + (x % TAU); return Math.min(sim.N, Math.max(0, Math.round(x / sim.dth))); };

  const vin = vm * Math.sin(t);
  const clipOut = (th: number) => { const s = vm * Math.sin(th); return s < -drop ? s + drop : 0; };
  const outF = mode === "clip" ? clipOut : (th: number) => sim.out[idx(th)];
  const vout = outF(t);
  const dOn = mode === "clip" ? vin < -drop : sim.on[idx(t)] === 1;
  const vc = mode === "clamp" ? sim.vc[idx(t)] : 0;
  const first = t < TAU;

  React.useEffect(() => { if (!cue) return; if (cue.mode) { setMode(cue.mode as Mode); setT(0); } if (cue.step === "pos") { setPlaying(false); setT(cue.mode === "clamp" ? 2 * Math.PI + Math.PI / 2 : Math.PI / 2); } else if (cue.step === "neg") { setPlaying(false); setT(1.5 * Math.PI); } else setPlaying(true); if (typeof cue.smallRC === "boolean") setBigRC(!cue.smallRC); }, [cue]); // eslint-disable-line react-hooks/exhaustive-deps
  const next = () => { setPlaying(false); const k = Math.floor((t - Math.PI / 2) / Math.PI + 1e-6) + 1; setT(k * Math.PI + Math.PI / 2); };
  const cap = mode === "clip" ? (vin >= -drop ? CLIP.pos : CLIP.neg) : dOn ? CLAMP.charge : vin > 0 ? (first && vc < 0.5 * vm ? CLAMP.first : CLAMP.pos) : CLAMP.hold;
  let flow: P[] = [];
  if (mode === "clip" && dOn) flow = [[60, 190], [380, 190], [380, 60], [270, 60], [60, 60]];
  if (mode === "clamp" && dOn) flow = [[60, 190], [300, 190], [300, 60], [160, 60], [60, 60]];

  return (
    <LabFrame title={mode === "clip" ? "Series positive clipper" : "Positive clamper"} modes={[["clip", "Clipper"], ["clamp", "Clamper"]]} mode={mode} onMode={(m) => { setMode(m as Mode); setT(0); setPlaying(true); }}>
      <div className={cn("lab-canvas lab-svgbox", !playing && "is-paused", slow && "is-slow")}>
        <svg viewBox="0 0 520 230" role="img" aria-label={mode === "clip" ? "Series positive clipper circuit" : "Positive clamper circuit"}>
          <circle cx={60} cy={125} r={26} fill="#fff" stroke="#4b3a46" strokeWidth={2.2} />
          <path d="M 44 125 q 8 -14 16 0 t 16 0" fill="none" stroke="#4b3a46" strokeWidth={2} />
          <text x={60} y={170} textAnchor="middle" fontSize={11} fill="#8a7a85" className="lab-svgt">vᵢₙ</text>
          <polyline points="60,99 60,60" fill="none" stroke="#4b3a46" strokeWidth={2.2} />
          <polyline points="60,151 60,190" fill="none" stroke="#4b3a46" strokeWidth={2.2} />
          {mode === "clip" ? (
            <g>
              <polyline points="60,60 190,60" fill="none" stroke="#4b3a46" strokeWidth={2.2} />
              <Diode x1={270} y1={60} x2={190} y2={60} on={dOn} label="D" />
              <polyline points="270,60 380,60 380,95" fill="none" stroke="#4b3a46" strokeWidth={2.2} />
              <Resistor x={380} y={125} label="R_L" />
              <polyline points="380,155 380,190 60,190" fill="none" stroke="#4b3a46" strokeWidth={2.2} />
              <text x={230} y={92} textAnchor="middle" fontSize={10.5} fill="#8a7a85" className="lab-svgt">cathode faces the input</text>
            </g>
          ) : (
            <g>
              <polyline points="60,60 140,60" fill="none" stroke="#4b3a46" strokeWidth={2.2} />
              <line x1={140} y1={42} x2={140} y2={78} stroke="#4b3a46" strokeWidth={3} /><line x1={152} y1={42} x2={152} y2={78} stroke="#4b3a46" strokeWidth={3} />
              <text x={146} y={34} textAnchor="middle" fontSize={12} fontWeight={700} fill="#4b3a46" className="lab-svgt">C</text>
              {Math.abs(vc) > 0.3 && <><text x={128} y={98} fontSize={13} fontWeight={800} fill="#7c3aed" className="lab-svgt">−</text><text x={158} y={98} fontSize={13} fontWeight={800} fill="#7c3aed" className="lab-svgt">+</text></>}
              <polyline points="152,60 420,60 420,95" fill="none" stroke="#4b3a46" strokeWidth={2.2} />
              <Diode x1={300} y1={190} x2={300} y2={60} on={dOn} />
              <text x={316} y={130} fontSize={11.5} fontWeight={700} fill={dOn ? "#b45309" : "#8a7a85"} className="lab-svgt">D {dOn ? "ON" : "OFF"}</text>
              <Resistor x={420} y={125} label="R_L" />
              <polyline points="420,155 420,190 60,190" fill="none" stroke="#4b3a46" strokeWidth={2.2} />
              <text x={220} y={92} textAnchor="middle" fontSize={11} fill="#7c3aed" fontWeight={700} className="lab-svgt">V꜀ = {vc.toFixed(1)} V</text>
            </g>
          )}
          <text x={490} y={128} textAnchor="middle" fontSize={11.5} fontWeight={700} fill="#b45309" className="lab-svgt">vₒ</text>
          {flow.length > 0 && <Flow pts={flow} />}
        </svg>
      </div>

      <Controls playing={playing} setPlaying={setPlaying} onReset={() => { setT(0); setPlaying(true); }} slow={slow} setSlow={setSlow} onStep={next} stepLabel="Next half-cycle">
        <Toggle on={real} onClick={() => setReal((r) => !r)}>⚡ Real diode (0.7 V)</Toggle>
        {mode === "clamp" && <Toggle on={!bigRC} onClick={() => setBigRC((b) => !b)}>⏱️ Try a small RC</Toggle>}
      </Controls>
      <Slider id="ws-vm" label="Peak input Vₘ" value={vm} min={2} max={15} step={0.5} onChange={setVm} fmt={(x) => fmtV(x)} />

      <Wave ylab={mode === "clamp" ? ["+2Vₘ", "−2Vₘ"] : undefined} vmax={mode === "clamp" ? 2 * vm : vm} cursor={t} title="Input (dashed) and output" fns={[["input", "#a78bfa", (x) => vm * Math.sin(x), true], ["output", "#d97706", outF]]} hline={mode === "clamp" ? [[2 * vm, "#059669", `+2Vₘ = ${(2 * vm).toFixed(0)} V`]] : undefined} />

      <Meters items={mode === "clip"
        ? [["Input now", fmtV(vin)], ["Output now", fmtV(vout)], ["Diode", dOn ? "ON (forward)" : "OFF (reverse)"], ["Output range", `${fmtV(-(vm - drop), 1)} to 0 V`]]
        : [["Input now", fmtV(vin)], ["Capacitor V꜀", fmtV(vc)], ["Output = vᵢₙ + V꜀", fmtV(vout)], ["Diode", dOn ? "ON (charging C)" : "OFF"]]} />

      <StepBox t={cap[0]} d={cap[1]} />

      <Stages
        see={<p>Press play and watch the orange output line under the dashed input. {mode === "clip" ? "Notice which half disappears." : "Watch the first wave: the output looks normal, then the whole wave jumps up and stays up."}</p>}
        explore={mode === "clip"
          ? <ul><li>Step to each peak. When is the diode ON?</li><li>The diode's triangle points <b>towards</b> the input. Why does that mean the positive half is blocked?</li><li>Turn on Real diode: the output peak is now 0.7 V smaller.</li></ul>
          : <ul><li>Step through the first wave and watch V<sub>C</sub>: it fills up only during the first negative half.</li><li>After that, the diode stays OFF and the output is the input lifted by V<sub>m</sub>.</li><li>Press <b>Try a small RC</b>: the capacitor leaks between peaks, so the shape gets distorted. That's why RC must be much larger than the period.</li></ul>}
        understand={mode === "clip"
          ? <ul><li>A clipper cuts off part of the wave and leaves the rest unchanged.</li><li>Here the diode is a one-way door that only opens when the input is negative.</li><li>So the positive half is cut (output 0) and the negative half passes.</li></ul>
          : <ul><li>A clamper doesn't cut anything. It <b>lifts</b> the whole wave.</li><li>In the first negative half the diode opens and fills the capacitor to V<sub>m</sub>.</li><li>Then the capacitor acts like a little battery of V<sub>m</sub> in series with the input, so the output = input + V<sub>m</sub>: from 0 up to 2V<sub>m</sub>.</li></ul>}
        science={mode === "clip"
          ? <ul><li>Positive half: cathode +, diode reverse biased (open), V<sub>o</sub> = 0.</li><li>Negative half: diode forward biased (closed), V<sub>o</sub> ≈ V<sub>in</sub> (less 0.7 V for Si).</li><li>Uses: wave shaping, over-voltage protection, removing noise spikes, amplitude limiting.</li></ul>
          : <ul><li>Negative half: diode ON, C charges to V<sub>m</sub> (input-side plate −, output-side plate +). V<sub>o</sub> ≈ 0.</li><li>Positive half: diode OFF; C can't discharge fast (RC ≫ T), so V<sub>o</sub> = V<sub>in</sub> + V<sub>C</sub> = V<sub>m</sub> + V<sub>m</sub> = 2V<sub>m</sub> at the peak.</li><li>The negative peak is clamped at 0 V; the shape stays the same. Uses: DC restoration in TV, voltage multipliers.</li></ul>}
        exam={mode === "clip"
          ? <p><b>U1 Essay 7.</b> Write: definition → circuit (diode in series, cathode to input, R<sub>L</sub> across output) → positive half (reverse, V<sub>o</sub> = 0) → negative half (forward, V<sub>o</sub> ≈ V<sub>in</sub>) → draw the input and output waves you see here → applications.</p>
          : <p><b>U1 Essay 8.</b> Write: definition (DC restorer) → circuit (series C, diode across output pointing up, large RC) → negative half (C charges to V<sub>m</sub>) → positive half (V<sub>o</sub> = V<sub>in</sub> + V<sub>C</sub> = 2V<sub>m</sub>) → output 0 to 2V<sub>m</sub>, drawn like the graph here → applications.</p>}
      />
<RealCheck rows={[["Input frequency", "1 cycle per 4 s", "usually kHz to MHz signals"], ["Capacitor charging", "in one quarter-cycle", "charges through the ON diode in microseconds"], ["RC", "20 periods", "designers choose RC ≫ T, often 10–100 periods, exactly like this"]]} />
      <Note>{mode === "clip" ? "an ideal diode (or a 0.7 V drop) and a sine input, slowed to one cycle every 4 seconds." : "an ideal diode that charges C instantly, a sine input slowed to one cycle every 4 seconds, and RC set to 20 periods (or 0.15 with the small-RC button)."}</Note>
    </LabFrame>
  );
}

const CLIP = {
  pos: ["Positive half: the diode is OFF", <>The input makes the diode's <b>cathode</b> positive, so it is <b>reverse biased</b>: an open switch. No current flows, so v<sub>o</sub> = 0. The positive half is clipped off.</>] as [string, React.ReactNode],
  neg: ["Negative half: the diode is ON", <>Now the cathode is negative, so the diode is <b>forward biased</b>: a closed switch. Current flows and the output follows the input, v<sub>o</sub> ≈ v<sub>in</sub>. Only the negative half reaches the output.</>] as [string, React.ReactNode],
};
const CLAMP = {
  first: ["First positive quarter: C is still empty", <>The diode is OFF and the capacitor has no charge yet, so the output just copies the input for now.</>] as [string, React.ReactNode],
  charge: ["Negative half: the diode is ON and C charges", <>The diode is forward biased, so current flows through it and <b>charges the capacitor</b> up to V<sub>m</sub> (left plate −, right plate +). The diode holds the output at about 0 V.</>] as [string, React.ReactNode],
  pos: ["Positive half: the diode is OFF, C adds V_m", <>The diode is reverse biased. The capacitor can't empty quickly (large RC), so it acts like a battery of V<sub>m</sub> added to the input: v<sub>o</sub> = v<sub>in</sub> + V<sub>m</sub>, reaching <b>2V<sub>m</sub></b> at the peak.</>] as [string, React.ReactNode],
  hold: ["Negative half again: C is already full", <>The output = v<sub>in</sub> + V<sub>m</sub> just touches 0 V at the negative peak. The diode barely turns on, just topping up the little charge C lost.</>] as [string, React.ReactNode],
};
