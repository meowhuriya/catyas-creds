"use client";

import * as React from "react";

type Cue = { step?: string; area?: boolean } | undefined;

/** The half-wave rectifier bench (breadboard + schematic + scope + waveforms), a self-contained page shown in the lesson board.
 *  The board's cue picks the moment to show: step "pos" / "neg" pauses on that half-cycle; area shows V_dc as equal area. */
export function HwrBenchLab({ cue }: { cue?: Cue }) {
  const ref = React.useRef<HTMLIFrameElement>(null);
  const [h, setH] = React.useState(1100);
  const send = React.useCallback(() => {
    ref.current?.contentWindow?.postMessage({ type: "hwr-cue", step: cue?.step ?? null, area: !!cue?.area }, "*");
  }, [cue]);
  React.useEffect(() => {
    const f = (e: MessageEvent) => { if (e.source === ref.current?.contentWindow && e.data?.type === "hwr-h") setH(Math.min(5000, Math.max(400, Number(e.data.h) || 0))); };
    window.addEventListener("message", f);
    return () => window.removeEventListener("message", f);
  }, []);
  React.useEffect(() => { send(); }, [send]);
  return <iframe ref={ref} src="/labs/hwr-bench.html?embed=1" title="Half-wave rectifier on the lab bench" onLoad={send} style={{ width: "100%", height: h, border: 0, display: "block", background: "#fff" }} />;
}
