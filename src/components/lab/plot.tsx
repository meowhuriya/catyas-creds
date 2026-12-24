"use client";

import * as React from "react";

/* A small SVG plot used by the characteristic-curve labs. */

export type Curve = { pts: [number, number][]; color: string; label?: string; w?: number; dash?: boolean; hi?: boolean };
export type Band = { x0: number; x1: number; y0?: number; y1?: number; color: string; label?: string };

export function Plot({ title, xr, yr, xl, yl, curves, dot, bands, h = 210, marks, line }: {
  title?: string; xr: [number, number]; yr: [number, number]; xl: string; yl: string; curves: Curve[]; dot?: [number, number] | null; bands?: Band[]; h?: number;
  marks?: { x?: number; y?: number; label: string; color?: string }[]; line?: [number, number, number, number, string, string?];
}) {
  const uid = "pc" + React.useId().replace(/[^a-zA-Z0-9]/g, "");
  const W = 360, L = 42, R = 12, T = 14, B = 30;
  const X = (x: number) => L + ((x - xr[0]) / (xr[1] - xr[0])) * (W - L - R);
  const Y = (y: number) => h - B - ((y - yr[0]) / (yr[1] - yr[0])) * (h - B - T);
  const clipY = (y: number) => Math.max(T - 2, Math.min(h - B + 2, y));
  const tick = (a: number, b: number) => { const span = b - a, raw = span / 5, m = Math.pow(10, Math.floor(Math.log10(raw))), s = [1, 2, 2.5, 5, 10].map((k) => k * m).find((k) => span / k <= 6) ?? raw; const out: number[] = []; for (let v = Math.ceil(a / s) * s; v <= b + 1e-9; v += s) out.push(+v.toFixed(6)); return out; };
  const fmt = (v: number) => (Math.abs(v) >= 100 ? v.toFixed(0) : Math.abs(v) >= 10 ? v.toFixed(0) : +v.toFixed(2) + "");
  return (
    <figure className="lab-plot">
      {title && <figcaption>{title}</figcaption>}
      <svg viewBox={`0 0 ${W} ${h}`} role="img" aria-label={title ?? yl + " against " + xl}>
        <defs><clipPath id={uid}><rect x={L} y={T} width={W - L - R} height={h - B - T} /></clipPath></defs>
        {bands?.map((b, i) => <g key={i}><rect x={X(b.x0)} y={b.y1 !== undefined ? Y(b.y1) : T} width={Math.max(0, X(b.x1) - X(b.x0))} height={(b.y0 !== undefined ? Y(b.y0) : h - B) - (b.y1 !== undefined ? Y(b.y1) : T)} fill={b.color} />{b.label && <text x={(X(b.x0) + X(b.x1)) / 2} y={T + 11} fontSize={9.5} textAnchor="middle" fill="#6b5563" fontWeight={600}>{b.label}</text>}</g>)}
        {tick(xr[0], xr[1]).map((v) => <g key={"x" + v}><line x1={X(v)} y1={T} x2={X(v)} y2={h - B} stroke="#f1e9ee" /><text x={X(v)} y={h - B + 12} fontSize={9.5} textAnchor="middle" fill="#8a7a85">{fmt(v)}</text></g>)}
        {tick(yr[0], yr[1]).map((v) => <g key={"y" + v}><line x1={L} y1={Y(v)} x2={W - R} y2={Y(v)} stroke="#f1e9ee" /><text x={L - 4} y={Y(v) + 3} fontSize={9.5} textAnchor="end" fill="#8a7a85">{fmt(v)}</text></g>)}
        <line x1={xr[0] <= 0 && xr[1] >= 0 ? X(0) : L} y1={T} x2={xr[0] <= 0 && xr[1] >= 0 ? X(0) : L} y2={h - B} stroke="#bfb1ba" />
        <line x1={L} y1={yr[0] <= 0 && yr[1] >= 0 ? Y(0) : h - B} x2={W - R} y2={yr[0] <= 0 && yr[1] >= 0 ? Y(0) : h - B} stroke="#bfb1ba" />
        <g clipPath={`url(#${uid})`}>
          {curves.map((c, i) => <path key={i} d={c.pts.map((p, k) => (k ? "L" : "M") + X(p[0]).toFixed(1) + " " + clipY(Y(p[1])).toFixed(1)).join(" ")} fill="none" stroke={c.color} strokeWidth={c.hi ? 2.8 : c.w ?? 1.8} strokeDasharray={c.dash ? "5 4" : undefined} opacity={c.hi === false ? 0.45 : 1} />)}
          {line && <line x1={X(line[0])} y1={Y(line[1])} x2={X(line[2])} y2={Y(line[3])} stroke={line[4]} strokeWidth={2.2} />}
        </g>
        {curves.map((c, i) => c.label && c.pts.length ? <text key={"l" + i} x={Math.min(W - R - 2, X(c.pts[c.pts.length - 1][0]))} y={clipY(Y(c.pts[c.pts.length - 1][1])) - 4} fontSize={9.5} textAnchor="end" fill={c.color} fontWeight={700} className="lab-svgt">{c.label}</text> : null)}
        {line?.[5] && <text x={X(line[2]) - 4} y={Y(line[3]) - 6} fontSize={9.5} textAnchor="end" fill={line[4]} fontWeight={700} className="lab-svgt">{line[5]}</text>}
        {marks?.map((m, i) => m.x !== undefined ? <g key={i}><line x1={X(m.x)} y1={T} x2={X(m.x)} y2={h - B} stroke={m.color ?? "#7c3aed"} strokeDasharray="3 3" /><text x={X(m.x) + 3} y={T + 22 + i * 11} fontSize={9.5} fill={m.color ?? "#7c3aed"} fontWeight={700} className="lab-svgt">{m.label}</text></g> : <g key={i}><line x1={L} y1={Y(m.y!)} x2={W - R} y2={Y(m.y!)} stroke={m.color ?? "#7c3aed"} strokeDasharray="3 3" /><text x={W - R - 2} y={Y(m.y!) - 3} fontSize={9.5} textAnchor="end" fill={m.color ?? "#7c3aed"} fontWeight={700} className="lab-svgt">{m.label}</text></g>)}
        {dot && <circle cx={X(dot[0])} cy={clipY(Y(dot[1]))} r={5.5} fill="#f59e0b" stroke="#fff" strokeWidth={1.8} />}
        <text x={W - R} y={h - 4} fontSize={10} textAnchor="end" fill="#4b3a46" fontWeight={600}>{xl}</text>
        <text x={6} y={T - 4} fontSize={10} fill="#4b3a46" fontWeight={600}>{yl}</text>
      </svg>
    </figure>
  );
}

export const range = (a: number, b: number, n = 80) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
