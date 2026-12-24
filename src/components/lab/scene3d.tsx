"use client";

import * as React from "react";

/*
 * A tiny 3D renderer on a 2D canvas (no library). Flat-shaded boxes, prisms, spheres, lines, arrows and labels,
 * depth-sorted. Drag to rotate, wheel / buttons to zoom, click a labelled part to select it.
 * Coordinates: x right, y up, z towards the viewer. Units are arbitrary; the scene is fitted by `scale`.
 */

export type V3 = [number, number, number];
export type Prim =
  | { k: "box"; c: V3; s: V3; color: string; alpha?: number; id?: string; edge?: boolean }
  | { k: "prism"; a: V3; b: V3; r: number; n?: number; color: string; alpha?: number; id?: string }
  | { k: "sphere"; p: V3; r: number; color: string; hole?: boolean; glow?: boolean }
  | { k: "line"; a: V3; b: V3; color: string; w?: number; dash?: boolean }
  | { k: "arrow"; a: V3; b: V3; color: string; w?: number }
  | { k: "text"; p: V3; text: string; color?: string; size?: number; bold?: boolean };

type Face = { z: number; pts: [number, number][]; fill: string; stroke?: string; id?: string };
type Item = { z: number; draw: (c: CanvasRenderingContext2D) => void };

const hex = (h: string): [number, number, number] => {
  const s = h.replace("#", "");
  const n = parseInt(s.length === 3 ? s.split("").map((x) => x + x).join("") : s, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const shade = (h: string, f: number, a = 1) => { const [r, g, b] = hex(h); const k = (v: number) => Math.round(Math.min(255, v * f)); return `rgba(${k(r)},${k(g)},${k(b)},${a})`; };

export function Scene3D({ prims, height = 300, yaw0 = -0.6, pitch0 = 0.42, scale0 = 1, selected, onPick, caption }: {
  prims: Prim[]; height?: number; yaw0?: number; pitch0?: number; scale0?: number; selected?: string | null; onPick?: (id: string | null) => void; caption?: string;
}) {
  const wrap = React.useRef<HTMLDivElement>(null);
  const cv = React.useRef<HTMLCanvasElement>(null);
  const view = React.useRef({ yaw: yaw0, pitch: pitch0, zoom: scale0 });
  const faces = React.useRef<Face[]>([]);
  const [, force] = React.useState(0);
  const primsRef = React.useRef(prims); primsRef.current = prims;
  const selRef = React.useRef(selected); selRef.current = selected;

  const draw = React.useCallback(() => {
    const canvas = cv.current, box = wrap.current; if (!canvas || !box) return;
    const W = box.clientWidth, H = box.clientHeight, dpr = window.devicePixelRatio || 1;
    if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) { canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); canvas.style.width = W + "px"; canvas.style.height = H + "px"; }
    const c = canvas.getContext("2d")!; c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
    const { yaw, pitch, zoom } = view.current;
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    const S = Math.min(W, H * 1.6) * 0.11 * zoom, D = 16;
    const rot = (p: V3): V3 => { const x = p[0] * cy + p[2] * sy, z0 = -p[0] * sy + p[2] * cy; const y = p[1] * cp - z0 * sp, z = p[1] * sp + z0 * cp; return [x, y, z]; };
    const proj = (q: V3): [number, number, number] => { const f = D / (D - q[2]); return [W / 2 + q[0] * S * f, H / 2 - q[1] * S * f, f]; };
    const L: V3 = [-0.35, 0.62, 0.7];
    const items: Item[] = []; const fs: Face[] = [];
    const quad = (pts3: V3[], color: string, alpha = 1, id?: string, cull = true, edge = true) => {
      const r = pts3.map(rot);
      const u = [r[1][0] - r[0][0], r[1][1] - r[0][1], r[1][2] - r[0][2]], v = [r[2][0] - r[0][0], r[2][1] - r[0][1], r[2][2] - r[0][2]];
      let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const m = Math.hypot(n[0], n[1], n[2]) || 1; n = n.map((x) => x / m);
      if (cull && n[2] < 0) return;
      const lit = Math.abs(n[0] * L[0] + n[1] * L[1] + n[2] * L[2]);
      const pts = r.map((q) => proj(q)).map((p) => [p[0], p[1]] as [number, number]);
      const z = r.reduce((s, q) => s + q[2], 0) / r.length;
      const sel = id && selRef.current === id;
      const f: Face = { z, pts, fill: shade(color, 0.62 + 0.45 * lit, alpha), stroke: edge ? (sel ? "#7c3aed" : shade(color, 0.6, Math.min(1, alpha + 0.25))) : undefined, id };
      fs.push(f);
      items.push({ z, draw: (cx) => { cx.beginPath(); pts.forEach((p, i) => (i ? cx.lineTo(p[0], p[1]) : cx.moveTo(p[0], p[1]))); cx.closePath(); cx.fillStyle = f.fill; cx.fill(); if (f.stroke) { cx.lineWidth = sel ? 2.5 : 0.8; cx.strokeStyle = f.stroke; cx.stroke(); } } });
    };
    for (const p of primsRef.current) {
      if (p.k === "box") {
        const [x, y, z] = p.c, [a, b, d] = p.s.map((s) => s / 2) as V3;
        const v = (i: number, j: number, k: number): V3 => [x + i * a, y + j * b, z + k * d];
        const faces6: V3[][] = [
          [v(-1, -1, 1), v(1, -1, 1), v(1, 1, 1), v(-1, 1, 1)], [v(1, -1, -1), v(-1, -1, -1), v(-1, 1, -1), v(1, 1, -1)],
          [v(1, -1, 1), v(1, -1, -1), v(1, 1, -1), v(1, 1, 1)], [v(-1, -1, -1), v(-1, -1, 1), v(-1, 1, 1), v(-1, 1, -1)],
          [v(-1, 1, 1), v(1, 1, 1), v(1, 1, -1), v(-1, 1, -1)], [v(-1, -1, -1), v(1, -1, -1), v(1, -1, 1), v(-1, -1, 1)],
        ];
        for (const f of faces6) quad(f, p.color, p.alpha ?? 1, p.id, true, p.edge !== false);
      } else if (p.k === "prism") {
        const n = p.n ?? 14, ax = [p.b[0] - p.a[0], p.b[1] - p.a[1], p.b[2] - p.a[2]], len = Math.hypot(ax[0], ax[1], ax[2]);
        const w = ax.map((x) => x / len); const t = Math.abs(w[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
        let u = [w[1] * t[2] - w[2] * t[1], w[2] * t[0] - w[0] * t[2], w[0] * t[1] - w[1] * t[0]]; const mu = Math.hypot(u[0], u[1], u[2]); u = u.map((x) => x / mu);
        const v2 = [w[1] * u[2] - w[2] * u[1], w[2] * u[0] - w[0] * u[2], w[0] * u[1] - w[1] * u[0]];
        const ring = (c: V3, i: number): V3 => { const th = (i / n) * Math.PI * 2; return [c[0] + p.r * (Math.cos(th) * u[0] + Math.sin(th) * v2[0]), c[1] + p.r * (Math.cos(th) * u[1] + Math.sin(th) * v2[1]), c[2] + p.r * (Math.cos(th) * u[2] + Math.sin(th) * v2[2])]; };
        for (let i = 0; i < n; i++) quad([ring(p.a, i), ring(p.a, i + 1), ring(p.b, i + 1), ring(p.b, i)], p.color, p.alpha ?? 1, p.id, (p.alpha ?? 1) >= 1, false);
      } else if (p.k === "sphere") {
        const q = rot(p.p), [sx, sy2, f] = proj(q), r = p.r * S * f;
        items.push({ z: q[2] + 0.001, draw: (cx) => {
          if (p.glow) { const g = cx.createRadialGradient(sx, sy2, 0, sx, sy2, r * 3); g.addColorStop(0, shade(p.color, 1, 0.55)); g.addColorStop(1, shade(p.color, 1, 0)); cx.fillStyle = g; cx.beginPath(); cx.arc(sx, sy2, r * 3, 0, Math.PI * 2); cx.fill(); }
          cx.beginPath(); cx.arc(sx, sy2, r, 0, Math.PI * 2);
          if (p.hole) { cx.fillStyle = "#fff"; cx.fill(); cx.lineWidth = Math.max(1.4, r * 0.35); cx.strokeStyle = p.color; cx.stroke(); }
          else { const g = cx.createRadialGradient(sx - r * 0.35, sy2 - r * 0.35, r * 0.1, sx, sy2, r); g.addColorStop(0, shade(p.color, 1.5)); g.addColorStop(1, shade(p.color, 0.85)); cx.fillStyle = g; cx.fill(); }
        } });
      } else if (p.k === "line" || p.k === "arrow") {
        const a = rot(p.a), b = rot(p.b), pa = proj(a), pb = proj(b);
        items.push({ z: Math.max(a[2], b[2]) + 0.002, draw: (cx) => {
          cx.strokeStyle = p.color; cx.lineWidth = p.w ?? 2; cx.setLineDash(p.k === "line" && p.dash ? [5, 4] : []);
          cx.beginPath(); cx.moveTo(pa[0], pa[1]); cx.lineTo(pb[0], pb[1]); cx.stroke(); cx.setLineDash([]);
          if (p.k === "arrow") { const ang = Math.atan2(pb[1] - pa[1], pb[0] - pa[0]), h = 9; cx.fillStyle = p.color; cx.beginPath(); cx.moveTo(pb[0], pb[1]); cx.lineTo(pb[0] - h * Math.cos(ang - 0.45), pb[1] - h * Math.sin(ang - 0.45)); cx.lineTo(pb[0] - h * Math.cos(ang + 0.45), pb[1] - h * Math.sin(ang + 0.45)); cx.closePath(); cx.fill(); }
        } });
      } else if (p.k === "text") {
        const q = rot(p.p), [sx, sy2] = proj(q);
        items.push({ z: 1e6, draw: (cx) => { cx.font = `${p.bold === false ? 500 : 700} ${p.size ?? 12.5}px Inter, system-ui, sans-serif`; cx.textAlign = "center"; cx.textBaseline = "middle"; cx.lineWidth = 4; cx.strokeStyle = "rgba(255,255,255,.92)"; cx.strokeText(p.text, sx, sy2); cx.fillStyle = p.color ?? "#2a1f27"; cx.fillText(p.text, sx, sy2); } });
      }
    }
    items.sort((a, b) => a.z - b.z).forEach((it) => it.draw(c));
    faces.current = fs.sort((a, b) => b.z - a.z);
  }, []);

  React.useEffect(() => { draw(); });
  React.useEffect(() => { const ro = new ResizeObserver(() => draw()); if (wrap.current) ro.observe(wrap.current); return () => ro.disconnect(); }, [draw]);

  // drag to rotate (mouse + touch through pointer events)
  const drag = React.useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const onDown = (e: React.PointerEvent) => { drag.current = { x: e.clientX, y: e.clientY, moved: false }; (e.target as Element).setPointerCapture?.(e.pointerId); };
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current; if (!d) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y; if (Math.abs(dx) + Math.abs(dy) > 3) d.moved = true;
    view.current.yaw += dx * 0.01; view.current.pitch = Math.max(-1.3, Math.min(1.3, view.current.pitch + dy * 0.01)); d.x = e.clientX; d.y = e.clientY; draw();
  };
  const onUp = (e: React.PointerEvent) => {
    const d = drag.current; drag.current = null;
    if (d && !d.moved && onPick) {
      const r = wrap.current!.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      const hit = faces.current.find((f) => f.id && inside(x, y, f.pts));
      onPick(hit?.id ?? null);
    }
  };
  const zoom = (k: number) => { view.current.zoom = Math.max(0.5, Math.min(2.6, view.current.zoom * k)); draw(); force((x) => x + 1); };
  const reset = () => { view.current = { yaw: yaw0, pitch: pitch0, zoom: scale0 }; draw(); };
  const views: [string, number, number][] = [["3D", yaw0, pitch0], ["Front", 0, 0], ["Top", 0, 1.3]];

  return (
    <div className="lab-3d">
      <div ref={wrap} className="lab-canvas lab-3d-c" style={{ height }} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={() => (drag.current = null)}
        onWheel={(e) => { if (!e.ctrlKey) return; zoom(e.deltaY > 0 ? 0.92 : 1.08); }}>
        <canvas ref={cv} aria-label={caption ?? "3D model. Drag to rotate."} />
        <div className="lab-3d-tools">
          {views.map(([l, y, p]) => <button key={l} type="button" onClick={() => { view.current.yaw = y; view.current.pitch = p; draw(); }}>{l}</button>)}
          <button type="button" aria-label="Zoom in" onClick={() => zoom(1.15)}>＋</button>
          <button type="button" aria-label="Zoom out" onClick={() => zoom(0.87)}>－</button>
          <button type="button" onClick={reset}>Reset view</button>
        </div>
        <p className="lab-3d-hint">Drag to turn it · ＋/－ to zoom · tap a part to learn it</p>
      </div>
    </div>
  );
}

function inside(x: number, y: number, p: [number, number][]) {
  let c = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < ((p[j][0] - p[i][0]) * (y - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) c = !c;
  return c;
}

/** A card that explains the part you tapped (or picked from the chips). */
export function PartInfo({ parts, sel, onSel, hint = "Tap any part of the model, or a name below, to see what it is and what it does." }: { parts: Record<string, [string, string]>; sel: string | null; onSel: (id: string | null) => void; hint?: string }) {
  const p = sel ? parts[sel] : null;
  return (
    <div className="lab-part">
      {p ? <><p className="lab-part-t">{p[0]}</p><p className="lab-part-d">{p[1]}</p></> : <p className="lab-part-d opacity-70">👆 {hint}</p>}
      <div className="lab-part-chips">{Object.entries(parts).map(([k, [t]]) => <button key={k} type="button" className={sel === k ? "is-on" : ""} aria-pressed={sel === k} onClick={() => onSel(sel === k ? null : k)}>{t}</button>)}</div>
    </div>
  );
}
