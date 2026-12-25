"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import type { Cue } from "@/components/lab/lab-kit";
import { Inl } from "./rich";

/* eslint-disable @typescript-eslint/no-explicit-any */
const lazyLab = (load: () => Promise<React.ComponentType<any>>) =>
  dynamic(() => load(), { ssr: false, loading: () => <p className="ms-small" style={{ padding: 16 }}>Loading the lab…</p> });
const LABS: Record<string, React.ComponentType<any>> = {
  pn: lazyLab(() => import("@/components/lab/micro-pn-lab").then((m) => m.MicroPnLab)),
  rect: lazyLab(() => import("@/components/lab/rectifier-lab").then((m) => m.RectifierLab)),
  wave: lazyLab(() => import("@/components/lab/waveshaper-lab").then((m) => m.WaveShaperLab)),
  break: lazyLab(() => import("@/components/lab/breakdown-lab").then((m) => m.BreakdownLab)),
  circ: lazyLab(() => import("@/components/lab/foundations-lab").then((m) => m.CircuitLab)),
  semi: lazyLab(() => import("@/components/lab/foundations-lab").then((m) => m.SemiconductorLab)),
  avg: lazyLab(() => import("@/components/lab/foundations-lab").then((m) => m.AverageLab)),
  bjt: lazyLab(() => import("@/components/lab/bjt-lab").then((m) => m.BjtLab)),
  curves: lazyLab(() => import("@/components/lab/bjt-curves-lab").then((m) => m.BjtCurvesLab)),
  bias: lazyLab(() => import("@/components/lab/bias-lab").then((m) => m.BiasLab)),
  scr: lazyLab(() => import("@/components/lab/scr-lab").then((m) => m.ScrLab)),
  spec: lazyLab(() => import("@/components/lab/special-diodes-lab").then((m) => m.SpecialDiodesLab)),
  light: lazyLab(() => import("@/components/lab/light-lab").then((m) => m.LightLab)),
  fet: lazyLab(() => import("@/components/lab/fet-lab").then((m) => m.FetLab)),
  nano: lazyLab(() => import("@/components/lab/nano-lab").then((m) => m.NanoLab)),
};
const NAME: Record<string, string> = {
  pn: "PN junction, under the microscope", rect: "Rectifier", wave: "Clippers and clampers", break: "Breakdown", circ: "Circuit basics",
  semi: "Inside silicon", avg: "Average and rms", bjt: "Inside the transistor", curves: "Transistor characteristics", bias: "Biasing circuits",
  scr: "SCR", spec: "Special diodes", light: "LED, photodiode and solar cell", fet: "JFET and MOSFET", nano: "FinFET and CNTFET",
};

export type LabSpec = [string, Record<string, unknown>, Record<string, string | number | boolean>, string];

/** The lab for one mission link, set to the scene that link describes, in a frame that can go full screen. */
export function MissionLab({ spec, k }: { spec: LabSpec; k: string }) {
  const [key, props, cueSet, watch] = spec;
  const C = LABS[key];
  const [full, setFull] = React.useState(false);
  // same lab across links: keep it mounted and just send the new scene
  const cue = React.useMemo(() => ({ ...cueSet, _k: k }) as Cue, [cueSet, k]);
  const inst = `${key}-${JSON.stringify(props)}`;
  React.useEffect(() => {
    if (!full) return;
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setFull(false); };
    document.addEventListener("keydown", esc);
    const prev = document.body.style.overflow; document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", esc); document.body.style.overflow = prev; };
  }, [full]);
  if (!C) return null;
  return (
    <section className={`mx-frame${full ? " full" : ""}`} aria-label="Visual lab">
      <header className="mx-fh">
        <b>Visual lab</b><span className="mx-scene">{NAME[key] || key}</span><span className="mx-grow" />
        <button onClick={() => setFull(!full)} aria-pressed={full}>{full ? "Close" : "Expand"}</button>
      </header>
      <div className="mx-fbody"><C key={inst} {...props} cue={cue} /></div>
      <div className="mx-watch"><b>What to watch</b><Inl t={watch} /></div>
    </section>
  );
}

export function useWide(px = 1100) {
  const [w, setW] = React.useState(false);
  React.useEffect(() => {
    const m = window.matchMedia(`(min-width: ${px}px)`);
    const f = () => setW(m.matches); f();
    m.addEventListener("change", f); return () => m.removeEventListener("change", f);
  }, [px]);
  return w;
}
