"use client";

import * as React from "react";
import { Prayer } from "@/lib/deen/store";
import { cn } from "@/lib/utils";

export type OrbKind = Prayer | "butterfly";

interface Palette {
  core: string; // centre of the glass
  mid: string;
  edge: string; // rim
  glow: string;
  petal: string;
  petalEdge: string;
  heart: string;
  branch: string;
  fleck: string;
}

/** Each prayer has its own little world inside the glass. */
export const PALETTES: Record<OrbKind, Palette> = {
  fajr: { core: "#FFE9F3", mid: "#F7B6D6", edge: "#7B4FA8", glow: "#F7A8CF", petal: "#FFF4FA", petalEdge: "#F49AC4", heart: "#FFD36E", branch: "#6B3B5E", fleck: "#FFFFFF" },
  dhuhr: { core: "#E8FCFF", mid: "#9BE3F2", edge: "#2C6FA8", glow: "#7FD8F0", petal: "#FF8FC6", petalEdge: "#E5559A", heart: "#FFE27A", branch: "#3C4A5E", fleck: "#FFFFFF" },
  asr: { core: "#FFF3D6", mid: "#F9CF7E", edge: "#1F7A70", glow: "#F6C86A", petal: "#FF9E8A", petalEdge: "#E8665B", heart: "#FFF1B0", branch: "#5B3A22", fleck: "#FFE08A" },
  maghrib: { core: "#FFC4DD", mid: "#E85C9C", edge: "#6E1347", glow: "#F06AA8", petal: "#FFD0E4", petalEdge: "#F27AB0", heart: "#FFFFFF", branch: "#4A1A2C", fleck: "#F7D36A" },
  isha: { core: "#C9C6FF", mid: "#7C76E8", edge: "#1E1A5C", glow: "#8D86FF", petal: "#F59BD0", petalEdge: "#D9569C", heart: "#FFF6D9", branch: "#1B1638", fleck: "#FFF7C2" },
  butterfly: { core: "#E6FFFB", mid: "#86E0E4", edge: "#2B5E86", glow: "#8DE6FF", petal: "#C9B8FF", petalEdge: "#7A6CFF", heart: "#FFE7A8", branch: "#5A6378", fleck: "#FFFFFF" },
};

/** Where the blossoms sit in each orb (x, y, size, rotation). */
const BLOOMS: Record<Prayer, [number, number, number, number][]> = {
  fajr: [[38, 46, 1.25, 0], [58, 38, 1, 20], [62, 60, 1.15, 40], [44, 66, 0.8, 10], [28, 58, 0.7, 30]],
  dhuhr: [[32, 34, 1.1, 10], [64, 30, 1.25, 30], [50, 56, 1.35, 0], [72, 62, 0.9, 50], [30, 66, 1, 20]],
  asr: [[42, 40, 1.2, 15], [62, 48, 1.05, 35], [36, 62, 0.95, 5], [58, 68, 0.8, 25], [70, 34, 0.75, 45]],
  maghrib: [[64, 34, 1.05, 20], [72, 46, 0.95, 0], [54, 44, 0.85, 40], [34, 60, 1.1, 10], [46, 70, 0.9, 30], [26, 50, 0.75, 15]],
  isha: [[30, 42, 1.05, 10], [48, 34, 0.9, 30], [62, 50, 1.2, 0], [40, 64, 1, 25], [72, 66, 0.8, 40]],
};
const BRANCHES: Record<Prayer, string> = {
  fajr: "M18 72 C 30 60, 40 52, 58 38 M40 52 C 50 56, 58 58, 64 60",
  dhuhr: "M14 40 C 30 36, 44 44, 50 56 M44 44 C 54 36, 60 32, 66 30",
  asr: "M20 30 C 34 36, 42 40, 44 40 M42 40 C 52 52, 56 60, 58 68",
  maghrib: "M88 30 C 72 36, 60 42, 50 46 C 40 50, 34 56, 22 64 M60 42 C 64 38, 70 36, 74 34",
  isha: "M16 46 C 28 44, 40 52, 52 52 C 60 52, 66 56, 74 66 M40 52 C 44 44, 46 38, 48 34",
};

function Blossom({ x, y, s, r, p }: { x: number; y: number; s: number; r: number; p: Palette }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`}>
      {[0, 72, 144, 216, 288].map((a) => (
        <path key={a} d="M0 0 C -3.2 -2.2, -3.4 -6.6, -0.9 -7.6 L 0 -6.6 L 0.9 -7.6 C 3.4 -6.6, 3.2 -2.2, 0 0 Z" transform={`rotate(${a})`} fill={p.petal} stroke={p.petalEdge} strokeWidth="0.45" opacity="0.95" />
      ))}
      <circle r="1.3" fill={p.heart} />
      {[0, 72, 144, 216, 288].map((a) => (
        <circle key={a} r="0.35" cx={Math.sin((a * Math.PI) / 180) * 2.2} cy={-Math.cos((a * Math.PI) / 180) * 2.2} fill={p.heart} opacity="0.9" />
      ))}
    </g>
  );
}

function Butterfly({ p, w1, w2 }: { p: Palette; w1: string; w2: string }) {
  const wingU = "M0 0 C 6 -14, 22 -22, 30 -14 C 34 -8, 26 2, 0 2 Z";
  const wingL = "M0 2 C 12 4, 24 12, 18 24 C 12 30, 4 18, 0 5 Z";
  return (
    <g transform="translate(50 52) rotate(-8) scale(1.12)">
      <g className="vc-orb-flap-l">
        <path d={wingU} transform="scale(-1 1)" fill={`url(#${w1})`} stroke="#FFFFFF" strokeOpacity=".8" strokeWidth=".6" />
        <path d={wingL} transform="scale(-1 1)" fill={`url(#${w2})`} stroke="#FFFFFF" strokeOpacity=".7" strokeWidth=".6" />
      </g>
      <g className="vc-orb-flap-r">
        <path d={wingU} fill={`url(#${w1})`} stroke="#FFFFFF" strokeOpacity=".8" strokeWidth=".6" />
        <path d={wingL} fill={`url(#${w2})`} stroke="#FFFFFF" strokeOpacity=".7" strokeWidth=".6" />
      </g>
      {/* wing veins */}
      <g stroke="#FFFFFF" strokeOpacity=".35" strokeWidth=".35" fill="none">
        <path d="M2 -1 C 10 -8, 18 -12, 26 -13 M2 0 C 12 -4, 20 -4, 28 -6 M2 4 C 8 10, 12 16, 16 22" />
        <path d="M-2 -1 C -10 -8, -18 -12, -26 -13 M-2 0 C -12 -4, -20 -4, -28 -6 M-2 4 C -8 10, -12 16, -16 22" />
      </g>
      <ellipse cx="0" cy="3" rx="1.4" ry="9" fill="#6B5A63" />
      <circle cx="0" cy="-6.5" r="1.6" fill="#6B5A63" />
      <path d="M-0.6 -8 C -3 -13, -5 -15, -7 -16 M0.6 -8 C 3 -13, 5 -15, 7 -16" stroke="#6B5A63" strokeWidth=".5" fill="none" strokeLinecap="round" />
      <circle cx="-7" cy="-16" r=".7" fill="#6B5A63" />
      <circle cx="7" cy="-16" r=".7" fill="#6B5A63" />
      <circle r="0.01" fill={p.fleck} />
    </g>
  );
}

/** A glass orb. lit=false shows an empty, misty bubble waiting to be filled. */
export function Orb({ kind, size = 64, lit = true, className, float }: { kind: OrbKind; size?: number; lit?: boolean; className?: string; float?: boolean }) {
  const raw = React.useId();
  const id = raw.replace(/[^a-zA-Z0-9]/g, "");
  const p = PALETTES[kind];
  const u = (n: string) => `${n}${id}`;
  return (
    <svg
      viewBox="0 0 100 100"
      width={size}
      height={size}
      className={cn("shrink-0 overflow-visible", float && lit && "vc-orb-float", className)}
      style={lit ? { filter: `drop-shadow(0 0 ${Math.max(3, size * 0.1)}px ${p.glow}99)` } : undefined}
      aria-hidden
    >
      <defs>
        <radialGradient id={u("body")} cx="42%" cy="38%" r="65%">
          <stop offset="0%" stopColor={p.core} />
          <stop offset="55%" stopColor={p.mid} />
          <stop offset="100%" stopColor={p.edge} />
        </radialGradient>
        <linearGradient id={u("film")} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#7DF9FF" />
          <stop offset="22%" stopColor="#B388FF" />
          <stop offset="44%" stopColor="#FF7AC6" />
          <stop offset="64%" stopColor="#FFE07A" />
          <stop offset="82%" stopColor="#7CFFB2" />
          <stop offset="100%" stopColor="#6FA8FF" />
        </linearGradient>
        <radialGradient id={u("shine")} cx="35%" cy="28%" r="30%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity=".85" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={u("ghost")} cx="40%" cy="35%" r="70%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity=".10" />
          <stop offset="80%" stopColor="#9CA3AF" stopOpacity=".10" />
          <stop offset="100%" stopColor="#9CA3AF" stopOpacity=".35" />
        </radialGradient>
        <linearGradient id={u("wing")} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFF1FB" stopOpacity="1" />
          <stop offset="45%" stopColor="#B49BFF" stopOpacity=".95" />
          <stop offset="100%" stopColor="#3FC7D6" stopOpacity=".95" />
        </linearGradient>
        <linearGradient id={u("wing2")} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#8FF0C8" stopOpacity="1" />
          <stop offset="60%" stopColor="#5AB4FF" stopOpacity=".95" />
          <stop offset="100%" stopColor="#D38BFF" stopOpacity=".95" />
        </linearGradient>
        <clipPath id={u("clip")}>
          <circle cx="50" cy="50" r="46" />
        </clipPath>
        <filter id={u("soft")} x="-10%" y="-10%" width="120%" height="120%">
          <feGaussianBlur stdDeviation="1.6" />
        </filter>
      </defs>

      {lit ? (
        <>
          <circle cx="50" cy="50" r="46" fill={`url(#${u("body")})`} />
          <g clipPath={`url(#${u("clip")})`}>
            {/* swirls of colour in the glass */}
            <ellipse cx="30" cy="70" rx="40" ry="14" fill={p.glow} opacity=".28" transform="rotate(-24 30 70)" filter={`url(#${u("soft")})`} />
            <ellipse cx="70" cy="26" rx="34" ry="10" fill="#FFFFFF" opacity=".16" transform="rotate(18 70 26)" filter={`url(#${u("soft")})`} />
            {kind === "butterfly" ? (
              <>
                <ellipse cx="50" cy="56" rx="36" ry="20" fill={`url(#${u("film")})`} opacity=".35" transform="rotate(-18 50 56)" filter={`url(#${u("soft")})`} />
                <Butterfly p={p} w1={u("wing")} w2={u("wing2")} />
              </>
            ) : (
              <>
                <path d={BRANCHES[kind]} stroke={p.branch} strokeWidth="1.3" fill="none" strokeLinecap="round" opacity=".85" />
                {BLOOMS[kind].map(([x, y, s, r], i) => (
                  <Blossom key={i} x={x} y={y} s={s} r={r} p={p} />
                ))}
              </>
            )}
            {/* gold / star flecks */}
            {[[24, 30], [70, 22], [78, 54], [36, 80], [60, 76], [20, 52], [84, 40], [48, 18]].map(([x, y], i) => (
              <circle key={i} cx={x} cy={y} r={i % 3 === 0 ? 0.9 : 0.55} fill={p.fleck} opacity={kind === "isha" || kind === "maghrib" ? 0.9 : 0.6} />
            ))}
            {kind === "isha" && (
              <g fill="#FFFFFF" opacity=".95">
                <path d="M66 30 l1 -4 l1 4 l4 1 l-4 1 l-1 4 l-1 -4 l-4 -1 z" />
                <path d="M30 26 l.6 -2.4 l.6 2.4 l2.4 .6 l-2.4 .6 l-.6 2.4 l-.6 -2.4 l-2.4 -.6 z" />
              </g>
            )}
          </g>
          {/* iridescent soap-film rim */}
          <circle cx="50" cy="50" r="44.5" fill="none" stroke={`url(#${u("film")})`} strokeWidth="3.2" opacity=".55" />
          <circle cx="50" cy="50" r="46" fill="none" stroke="#FFFFFF" strokeOpacity=".35" strokeWidth=".8" />
          {/* light */}
          <circle cx="50" cy="50" r="46" fill={`url(#${u("shine")})`} />
          <ellipse cx="34" cy="24" rx="7" ry="3.6" fill="#FFFFFF" opacity=".85" transform="rotate(-28 34 24)" />
          <circle cx="62" cy="20" r="1.6" fill="#FFFFFF" opacity=".8" />
          <path d="M80 66 A 34 34 0 0 1 58 86" stroke="#FFFFFF" strokeOpacity=".45" strokeWidth="1.6" fill="none" strokeLinecap="round" />
        </>
      ) : (
        <>
          <circle cx="50" cy="50" r="46" fill={`url(#${u("ghost")})`} />
          <circle cx="50" cy="50" r="45.5" fill="none" stroke={`url(#${u("film")})`} strokeWidth="1.2" opacity=".35" />
          <ellipse cx="34" cy="24" rx="6" ry="3" fill="#FFFFFF" opacity=".35" transform="rotate(-28 34 24)" />
        </>
      )}
    </svg>
  );
}
