"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import type { Cue } from "@/components/lab/lab-kit";
import { Inl } from "./rich";

/* eslint-disable @typescript-eslint/no-explicit-any */
const lazyLab = (load: () => Promise<React.ComponentType<any>>) =>
  dynamic(() => load(), { ssr: false, loading: () => <p className="rd-muted p-4 text-sm">Loading the animation…</p> });
const LABS: Record<string, React.ComponentType<any>> = {
  pn: lazyLab(() => import("@/components/lab/pn-junction-lab").then((m) => m.PnJunctionLab)),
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

export type LabSpec = [string, Record<string, unknown>, Record<string, string | number | boolean>, string];

/** The animation for one mission link, set to the scene that link describes. */
export function MissionLab({ spec, k }: { spec: LabSpec; k: string }) {
  const [key, props, cueSet, watch] = spec;
  const C = LABS[key];
  // same lab across links: keep it mounted and just send the new scene
  const cue = React.useMemo(() => ({ ...cueSet, _k: k }) as Cue, [cueSet, k]);
  const inst = `${key}-${JSON.stringify(props)}`;
  if (!C) return null;
  return (
    <section className="ms-lab" aria-label="Animation">
      <p className="ms-watch"><span>👀 Watch</span><Inl t={watch} /></p>
      <C key={inst} {...props} cue={cue} />
    </section>
  );
}

export function useWide(px = 1000) {
  const [w, setW] = React.useState(false);
  React.useEffect(() => {
    const m = window.matchMedia(`(min-width: ${px}px)`);
    const f = () => setW(m.matches); f();
    m.addEventListener("change", f); return () => m.removeEventListener("change", f);
  }, [px]);
  return w;
}
