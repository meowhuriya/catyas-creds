"use client";

import * as React from "react";

/** "ios" (default) is the new Apple-style look; "classic" brings back the earlier themes. Stored per device. */
export type Look = "ios" | "classic";
export const LOOK_KEY = "vc_look_v1";

export function readLook(): Look {
  try { return localStorage.getItem(LOOK_KEY) === "classic" ? "classic" : "ios"; } catch { return "ios"; }
}
export function applyLook(l: Look) {
  const d = document.documentElement;
  if (l === "ios") d.setAttribute("data-look", "ios"); else d.removeAttribute("data-look");
}
export function useLook(): [Look, (l: Look) => void] {
  const [look, setL] = React.useState<Look>("ios");
  React.useEffect(() => setL(readLook()), []);
  const set = React.useCallback((l: Look) => {
    try { localStorage.setItem(LOOK_KEY, l); } catch { /* private mode */ }
    applyLook(l); setL(l);
  }, []);
  return [look, set];
}
