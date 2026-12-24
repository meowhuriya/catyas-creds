"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { Controls, LabFrame, Meters, Note, Slider, Stages, StepBox, Toggle, fmtA, fmtV, useClock, RealCheck, type Cue } from "@/components/lab/lab-kit";

/*
 * Visual Lab · Zener and avalanche breakdown (U1 Essay 5).
 * Circuit: supply V_S → series resistor R = 1 kΩ → diode in reverse bias. Below breakdown only ~nA flows and the diode takes all of V_S.
 * Above breakdown the diode voltage stays near V_BR and the extra voltage drops across R: I = (V_S − V_BR)/R.
 * Zener: V_Z = 5.1 V at 25 °C (TC −2 mV/°C). Avalanche: V_BR = 9 V at 25 °C (TC +8 mV/°C). Width and field are scaled for viewing.
 */

type Mode = "zener" | "aval";
type Part = { x: number; y: number; vx: number; k: "e" | "h"; gen: number; dist: number };
type Flash = { x: number; y: number; t: number };

const R = 1000;
const ATOMS_ROWS = 5;

export function BreakdownLab({ initial = "zener", cue }: { initial?: Mode; cue?: Cue }) {
  const [mode, setMode] = React.useState<Mode>(initial);
  const [vs, setVs] = React.useState(3);
  const [hot, setHot] = React.useState(false);
  const [playing, setPlaying] = React.useState(true);
  const [slow, setSlow] = React.useState(false);
  const [t] = useClock(playing, slow);
  const sim = React.useRef<{ ps: Part[]; fl: Flash[]; last: number; acc: number }>({ ps: [], fl: [], last: 0, acc: 0 });

  React.useEffect(() => { if (!cue) return; if (cue.mode) setMode(cue.mode as Mode); if (typeof cue.vs === "number") setVs(cue.vs); if (typeof cue.hot === "boolean") setHot(cue.hot); }, [cue]);
  const T = hot ? 100 : 25;
  const vbr = mode === "zener" ? 5.1 - 0.002 * (T - 25) : 9 + 0.008 * (T - 25);
  const broken = vs > vbr;
  const I = broken ? (vs - vbr) / R : 1e-9 * (1 + (hot ? 3 : 0));
  const vd = broken ? vbr : vs;
  // geometry: depletion region in px inside a 520-wide bar
  const W = mode === "zener" ? 34 : 150;
  const L = 260 - W / 2, Rx = 260 + W / 2;
  const field = mode === "zener" ? (vd / 0.17e-6) : (vd / 1.5e-6); // V/m, for the readout
  const atoms = React.useMemo(() => {
    const a: [number, number][] = []; const cols = Math.max(2, Math.round(W / 26));
    for (let i = 0; i < cols; i++) for (let j = 0; j < ATOMS_ROWS; j++) a.push([L + (W / cols) * (i + 0.5), 48 + j * 30]);
    return a;
  }, [W, L]);

  React.useEffect(() => { sim.current = { ps: [], fl: [], last: t, acc: 0 }; /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [mode]);

  // advance particles with the clock
  const S = sim.current;
  const dt = Math.max(0, Math.min(0.05, t - S.last)); S.last = t;
  if (dt > 0) {
    const sp = 90;
    if (mode === "zener") {
      const rate = broken ? Math.min(14, 3 + (vs - vbr) * 4) : 0;
      S.acc += rate * dt;
      while (S.acc >= 1) { S.acc -= 1; const a = atoms[Math.floor(Math.random() * atoms.length)]; S.fl.push({ x: a[0], y: a[1], t: 0 }); S.ps.push({ x: a[0], y: a[1], vx: sp, k: "e", gen: 0, dist: 0 }, { x: a[0], y: a[1], vx: -sp * 0.7, k: "h", gen: 0, dist: 0 }); }
    } else {
      // a minority electron enters from the P side now and then; above breakdown it multiplies by impact ionisation
      const rate = broken ? 1.6 : 0.5;
      S.acc += rate * dt;
      while (S.acc >= 1) { S.acc -= 1; S.ps.push({ x: L + 2, y: 50 + Math.random() * 120, vx: 30, k: "e", gen: 0, dist: 0 }); }
    }
    const add: Part[] = [];
    for (const p of S.ps) {
      if (mode === "aval" && p.k === "e") {
        const acc = broken ? 260 : 60; // field speeds it up
        p.vx = Math.min(broken ? 300 : 70, p.vx + acc * dt);
        p.dist += p.vx * dt;
        if (broken && p.dist > 34 && p.gen < 4 && p.x > L && p.x < Rx - 10) { // collision: knocks out an electron-hole pair
          p.dist = 0; p.vx = 30; p.gen += 1;
          S.fl.push({ x: p.x, y: p.y, t: 0 });
          add.push({ x: p.x, y: p.y + (Math.random() - 0.5) * 18, vx: 30, k: "e", gen: p.gen, dist: 0 }, { x: p.x, y: p.y, vx: -70, k: "h", gen: 9, dist: 0 });
        }
      }
      p.x += p.vx * dt;
    }
    S.ps.push(...add);
    S.ps = S.ps.filter((p) => p.x > 10 && p.x < 510).slice(-220);
    S.fl.forEach((f) => (f.t += dt)); S.fl = S.fl.filter((f) => f.t < 0.5);
  }

  const cap = mode === "zener"
    ? (broken ? ["Zener breakdown: the field pulls electrons out", <>The layer is so thin that {fmtV(vd)} across it makes a huge field (about {(field / 1e7).toFixed(1)}×10⁷ V/m). It <b>pulls electrons straight out of their covalent bonds</b> (field ionisation). Each flash is one bond broken, making a free electron and a hole. Current shoots up, but the diode's voltage stays at V<sub>Z</sub>.</>]
      : ["Below V_Z: only a tiny leak", <>Heavy doping makes a <b>very thin</b> depletion layer. The field is growing, but it isn't strong enough yet to break bonds. Only the reverse saturation current (about 1 nA) flows.</>])
    : (broken ? ["Avalanche: a chain of collisions", <>The layer is wide, so the field is weaker. A stray minority electron gets <b>sped up</b> across the layer, hits an atom hard and knocks out a new electron-hole pair (impact ionisation). Now 2 electrons speed up and hit again: 4, then 8… an avalanche. Current shoots up at V<sub>BR</sub>.</>]
      : ["Below breakdown: carriers drift through", <>Light doping makes a <b>wide</b> depletion layer. Minority electrons drift across, but they don't gain enough energy to knock anything out. Only a tiny current flows.</>]);

  // V-I (reverse) mini graph
  const gx = (v: number) => 230 - (v / 12) * 210, gy = (i: number) => 18 + Math.min(110, (i / 0.006) * 110);
  let curve = ""; for (let v = 0; v <= 12; v += 0.05) { const ii = v > vbr ? (v - vbr) / R : 0; curve += (v ? " L " : "M ") + gx(Math.min(v, v > vbr ? vbr + 0.15 * ((v - vbr) / 7) : v)).toFixed(1) + " " + gy(ii).toFixed(1); }

  return (
    <LabFrame title="Zener and avalanche breakdown" modes={[["zener", "Zener (heavy doping)"], ["aval", "Avalanche (light doping)"]]} mode={mode} onMode={(m) => setMode(m as Mode)}>
      <div className={cn("lab-canvas lab-svgbox")}>
        <svg viewBox="0 0 520 220" role="img" aria-label={`${mode} breakdown inside the junction`}>
          <rect x={10} y={30} width={250} height={160} fill="#fde8ef" /><rect x={260} y={30} width={250} height={160} fill="#e3efff" />
          <rect x={L} y={30} width={W} height={160} fill="rgba(250,204,21,.22)" stroke="rgba(202,138,4,.6)" strokeDasharray="4 4" />
          <text x={22} y={48} fontSize={13} fontWeight={700} fill="#9d174d">P</text><text x={498} y={48} fontSize={13} fontWeight={700} fill="#1e40af" textAnchor="end">N</text>
          {atoms.map(([x, y], i) => <g key={i}><circle cx={x} cy={y} r={5.5} fill="#e7e0e5" stroke="#b7a9b2" /></g>)}
          {S.fl.map((f, i) => <circle key={"f" + i} cx={f.x} cy={f.y} r={6 + f.t * 26} fill="none" stroke={`rgba(234,179,8,${1 - f.t / 0.5})`} strokeWidth={2.5} />)}
          {S.ps.map((p, i) => p.k === "e" ? <circle key={i} cx={p.x} cy={p.y} r={4.2} fill="#2563eb" /> : <circle key={i} cx={p.x} cy={p.y} r={4.2} fill="#fff" stroke="#db2777" strokeWidth={1.8} />)}
          <line x1={Rx - 4} y1={204} x2={L + 4} y2={204} stroke="#a16207" strokeWidth={broken ? 3 : 1.6} markerEnd="url(#bdarr)" />
          <defs><marker id="bdarr" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#a16207" /></marker></defs>
          <text x={260} y={20} textAnchor="middle" fontSize={11.5} fontWeight={700} fill="#854d0e" className="lab-svgt">depletion layer: {mode === "zener" ? "very thin" : "wide"} · field {mode === "zener" ? "very strong" : "weaker"}</text>
          <text x={260} y={217} textAnchor="middle" fontSize={10.5} fill="#a16207" className="lab-svgt">field</text>
        </svg>
      </div>
      <div className="lab-legend">
        <span><i className="lab-k e" /> free electron</span><span><i className="lab-k h" /> hole</span><span>⚪ silicon atom in the layer</span><span>🟡 flash = a bond broken</span>
      </div>
      <Controls playing={playing} setPlaying={setPlaying} slow={slow} setSlow={setSlow}>
        <Toggle on={hot} onClick={() => setHot((h) => !h)}>🔥 Heat it to 100 °C</Toggle>
      </Controls>
      <Slider id="bd-vs" label="Reverse supply voltage V_S (through 1 kΩ)" value={vs} min={0} max={12} step={0.1} onChange={setVs} fmt={(x) => fmtV(x)} />

      <div className="lab-grid2">
        <Meters items={[["Breakdown voltage", `${vbr.toFixed(2)} V`], ["Voltage across diode", fmtV(vd, 2)], ["Reverse current", fmtA(I)], ["Temperature", `${T} °C`]]} />
        <figure className="lab-iv m-0">
          <svg viewBox="0 0 240 140" role="img" aria-label="Reverse V-I curve with your operating point">
            <line x1={10} y1={18} x2={236} y2={18} stroke="#c9bcc6" /><line x1={230} y1={6} x2={230} y2={136} stroke="#c9bcc6" />
            <path d={curve} fill="none" stroke="#db2777" strokeWidth={2} />
            <circle cx={gx(vd)} cy={gy(broken ? I : 0)} r={5} fill="#f59e0b" stroke="#fff" strokeWidth={1.5} />
            <text x={gx(vbr)} y={12} fontSize={9} textAnchor="middle" fill="#6b5563">{mode === "zener" ? "V_Z" : "V_BR"}</text>
            <text x={14} y={30} fontSize={9} fill="#6b5563">reverse V →</text><text x={226} y={134} fontSize={9} fill="#6b5563" textAnchor="end">I_R ↓</text>
          </svg>
          <figcaption>Reverse side of the V-I graph: a sharp drop at breakdown</figcaption>
        </figure>
      </div>

      <StepBox t={cap[0] as string} d={cap[1]} />
      <Stages
        see={<p>Slide V<sub>S</sub> slowly from 0 to 12 V in each tab. Watch for the moment the flashes start.</p>}
        explore={<ul><li>In <b>Zener</b>, breakdown starts near 5 V; in <b>Avalanche</b>, near 9 V. Which layer is thinner?</li><li>Past breakdown, keep sliding: the current grows but the "voltage across diode" hardly moves. That's why a Zener can hold a voltage steady.</li><li>Press <b>Heat it</b>: V<sub>Z</sub> goes <b>down</b>, V<sub>BR</sub> goes <b>up</b>.</li></ul>}
        understand={<ul><li><b>Zener:</b> heavy doping → thin layer → even a small voltage makes a huge push → it rips electrons out of their bonds directly. No crashes needed.</li><li><b>Avalanche:</b> light doping → wide layer → weaker push → needs a high voltage. Carriers speed up, crash into atoms and knock out more carriers, which crash too.</li><li><b>Heat:</b> hot bonds are already loose, so Zener needs less voltage. Hot atoms jiggle and get in the way, so avalanche needs more.</li></ul>}
        science={<ul><li>Zener breakdown: below about 6 V, field ≈ 3×10⁷ V/m, field ionisation, <b>negative</b> temperature coefficient.</li><li>Avalanche breakdown: above about 6 V, impact ionisation, chain reaction, <b>positive</b> temperature coefficient.</li><li>In both, current rises sharply while the voltage stays nearly constant.</li></ul>}
        exam={<p><b>U1 Essay 5.</b> Write two parts from what you saw: (i) Zener: heavy doping, thin layer → below 6 V → strong field 3×10⁷ V/m → pulls electrons from covalent bonds → negative TC. (ii) Avalanche: light doping, wide layer → above 6 V → minority carriers accelerate → impact ionisation, chain → positive TC. Then the comparison table and both pictures.</p>}
      />
<RealCheck rows={[["Electric field (Zener)", "a thick arrow", "about 3×10⁷ V/m: real value from your answer"], ["Avalanche multiplication", "a few collisions per second", "billions of collisions in picoseconds"], ["Breakdown voltages", "5.1 V and 9 V", "Zener < 6 V, avalanche > 6 V: real ranges"], ["Layer widths", "34 px vs 150 px", "tens of nm (Zener) vs about a micron (avalanche)"]]} />
      <Note>one silicon diode at a time with a 1 kΩ series resistor; V_Z = 5.1 V and V_BR = 9 V at 25 °C; a few dots stand in for many carriers; the layer width, field and speeds are drawn to scale only roughly.</Note>
    </LabFrame>
  );
}
