"use client";

import * as React from "react";
import Link from "next/link";
import { Download, Eye, Minus, Paintbrush, Plus } from "lucide-react";
import { useDataStore } from "@/lib/repository";
import { useDisplayName } from "@/lib/profile/store";
import { cleanNick, nickProblem, patchCafeMe, useCafeMe } from "@/lib/cafe/store";
import { PALETTE, PIXEL_MAX, W, paintPixel, refundPixel, usePixelPurse, useWall, wallPixels, whoAt } from "@/lib/wall/store";
import { cn } from "@/lib/utils";

const ago = (t: number) => {
  const m = Math.round((Date.now() - t) / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  return h < 24 ? `${h} h ago` : `${Math.round(h / 24)} days ago`;
};

export default function WallPage() {
  const { firebaseUser } = useDataStore();
  const uid = firebaseUser?.uid ?? "";
  const me = useCafeMe();
  const { blocks, ready, error } = useWall(!!uid);
  const purse = usePixelPurse();
  const [color, setColor] = React.useState(6);
  const [mode, setMode] = React.useState<"paint" | "look">("paint");
  const [z, setZ] = React.useState(6);
  const [pan, setPan] = React.useState({ x: 0, y: 0 });
  const [hover, setHover] = React.useState<{ x: number; y: number } | null>(null);
  const [picked, setPicked] = React.useState<{ x: number; y: number } | null>(null);
  const [msg, setMsg] = React.useState<string | null>(null);
  const [pending, setPending] = React.useState<Map<string, number>>(new Map());
  const view = React.useRef<HTMLDivElement>(null);
  const cv = React.useRef<HTMLCanvasElement>(null);
  const fitted = React.useRef(false);

  // fit the wall to the window once
  React.useEffect(() => {
    const el = view.current;
    if (!el || fitted.current) return;
    fitted.current = true;
    const s = Math.max(2, Math.floor(Math.min(el.clientWidth, el.clientHeight) / W));
    setZ(s); setPan({ x: (el.clientWidth - W * s) / 2, y: (el.clientHeight - W * s) / 2 });
  });

  React.useEffect(() => {
    const ctx = cv.current?.getContext("2d");
    if (ctx) ctx.putImageData(new ImageData(wallPixels(blocks, pending), W, W), 0, 0);
  }, [blocks, pending]);

  const zoomAt = React.useCallback((factor: number, cx: number, cy: number) => {
    setZ((oz) => {
      const nz = Math.max(2, Math.min(40, Math.round(oz * factor * 10) / 10));
      setPan((p) => ({ x: cx - ((cx - p.x) / oz) * nz, y: cy - ((cy - p.y) / oz) * nz }));
      return nz;
    });
  }, []);
  React.useEffect(() => {
    const el = view.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => { e.preventDefault(); const r = el.getBoundingClientRect(); zoomAt(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.clientX - r.left, e.clientY - r.top); };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [zoomAt]);

  // pointers: drag to move, pinch to zoom, tap to paint or look
  const ptrs = React.useRef(new Map<number, { x: number; y: number }>());
  const drag = React.useRef<{ moved: boolean; sx: number; sy: number; px: number; py: number; dist?: number } | null>(null);
  const cell = (clientX: number, clientY: number) => {
    const r = view.current!.getBoundingClientRect();
    const x = Math.floor((clientX - r.left - pan.x) / z), y = Math.floor((clientY - r.top - pan.y) / z);
    return x >= 0 && y >= 0 && x < W && y < W ? { x, y } : null;
  };
  const onDown = (e: React.PointerEvent) => {
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    ptrs.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ptrs.current.size === 1) drag.current = { moved: false, sx: e.clientX, sy: e.clientY, px: pan.x, py: pan.y };
    if (ptrs.current.size === 2 && drag.current) {
      const [a, b] = [...ptrs.current.values()];
      drag.current.dist = Math.hypot(a.x - b.x, a.y - b.y); drag.current.moved = true;
    }
  };
  const onMove = (e: React.PointerEvent) => {
    if (e.pointerType === "mouse") setHover(cell(e.clientX, e.clientY));
    if (!ptrs.current.has(e.pointerId) || !drag.current) return;
    ptrs.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const d = drag.current;
    if (ptrs.current.size === 2 && d.dist) {
      const [a, b] = [...ptrs.current.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y), r = view.current!.getBoundingClientRect();
      zoomAt(dist / d.dist, (a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top); d.dist = dist;
      return;
    }
    if (Math.hypot(e.clientX - d.sx, e.clientY - d.sy) > 5) d.moved = true;
    if (d.moved) setPan({ x: d.px + e.clientX - d.sx, y: d.py + e.clientY - d.sy });
  };
  const onUp = (e: React.PointerEvent) => {
    const d = drag.current;
    ptrs.current.delete(e.pointerId);
    if (ptrs.current.size > 0) return;
    drag.current = null;
    if (d && !d.moved) tap(e.clientX, e.clientY);
  };

  const tap = (cx: number, cy: number) => {
    const c = cell(cx, cy);
    if (!c) return;
    if (mode === "look") { setPicked(c); return; }
    if (!me.nick) { setMsg("Pick a nickname first, so people know who painted."); return; }
    if (!purse.spend()) { setMsg(`You're out of pixels. Study 25 minutes in Focus or the Study Cafe to earn 5 more.`); return; }
    const key = `${c.x},${c.y}`;
    setPending((m) => new Map(m).set(key, color)); setMsg(null);
    paintPixel(c.x, c.y, color, me.nick)
      .catch(() => { refundPixel(); setMsg("That pixel didn't save. It's back in your purse, try again."); })
      .finally(() => setPending((m) => { const n = new Map(m); n.delete(key); return n; }));
  };

  const download = () => {
    const big = document.createElement("canvas"); big.width = W * 10; big.height = W * 10;
    const ctx = big.getContext("2d"); if (!ctx || !cv.current) return;
    ctx.imageSmoothingEnabled = false; ctx.drawImage(cv.current, 0, 0, W * 10, W * 10);
    const a = document.createElement("a"); a.href = big.toDataURL("image/png"); a.download = "class-wall.png"; a.click();
  };

  if (!uid) return <Shell><div className="wl-card wl-center"><h2>Sign in to paint</h2><p>The class wall is shared with everyone who uses the app, so it needs you signed in.</p></div></Shell>;

  const info = picked ? whoAt(blocks, picked.x, picked.y) : null;
  const cx = (el: HTMLDivElement | null) => (el ? el.clientWidth / 2 : 0);
  const cy = (el: HTMLDivElement | null) => (el ? el.clientHeight / 2 : 0);
  return (
    <Shell>
      {!me.nick && <NickBar />}
      <div className="wl-bar">
        <div className="wl-purse">
          <b>{purse.bal}</b><span>pixel{purse.bal === 1 ? "" : "s"}<small>{purse.bal >= PIXEL_MAX ? "Purse full, go paint" : `next 5 in ${purse.toNext} min of focus`}</small></span>
        </div>
        <div className="wl-seg" role="group" aria-label="Mode">
          <button type="button" className={cn(mode === "paint" && "is-on")} onClick={() => { setMode("paint"); setPicked(null); }}><Paintbrush className="h-4 w-4" /> Paint</button>
          <button type="button" className={cn(mode === "look" && "is-on")} onClick={() => setMode("look")}><Eye className="h-4 w-4" /> Who drew it</button>
        </div>
        <div className="wl-zoom">
          <button type="button" onClick={() => zoomAt(1 / 1.4, cx(view.current), cy(view.current))} aria-label="Zoom out"><Minus className="h-4 w-4" /></button>
          <button type="button" onClick={() => zoomAt(1.4, cx(view.current), cy(view.current))} aria-label="Zoom in"><Plus className="h-4 w-4" /></button>
          <button type="button" onClick={download} className="wide"><Download className="h-4 w-4" /> Download</button>
        </div>
      </div>

      <div ref={view} className={cn("wl-view", mode === "look" && "is-look")} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} onPointerLeave={() => setHover(null)}>
        <div className="wl-canvas" style={{ left: pan.x, top: pan.y, width: W * z, height: W * z }}>
          <canvas ref={cv} width={W} height={W} />
          {z >= 8 && <div className="wl-grid" style={{ backgroundSize: `${z}px ${z}px` }} />}
          {hover && mode === "paint" && <div className="wl-hover" style={{ left: hover.x * z, top: hover.y * z, width: z, height: z, background: PALETTE[color] }} />}
          {picked && mode === "look" && <div className="wl-pick" style={{ left: picked.x * z, top: picked.y * z, width: z, height: z }} />}
        </div>
        {!ready && <p className="wl-over">Loading the wall…</p>}
        {error && <p className="wl-over">Couldn&apos;t reach the wall right now.</p>}
      </div>

      {mode === "look"
        ? <p className="wl-info">{picked ? (info ? <>Pixel ({picked.x + 1}, {picked.y + 1}) was painted by <b>{info.nick || "someone"}</b>{info.at ? `, ${ago(info.at)}` : ""}.</> : "Nobody has painted that pixel yet.") : "Tap a pixel to see who painted it."}</p>
        : msg ? <p className="wl-info is-warn">{msg}</p> : <p className="wl-info">Pick a colour, then tap a square. Drag to move around, pinch or scroll to zoom.</p>}

      <div className="wl-palette" role="radiogroup" aria-label="Colours">
        {PALETTE.map((c, i) => <button key={c} type="button" role="radio" aria-checked={color === i} aria-label={`Colour ${i + 1}`} className={cn("wl-col", color === i && "is-on")} style={{ background: c }} onClick={() => { setColor(i); setMode("paint"); }} />)}
      </div>
      <p className="wl-fine">Every 25 focused minutes (Focus timer or <Link href="/cafe">Study Cafe</Link>) earns 5 pixels. You can hold up to {PIXEL_MAX}. You&apos;ve painted {purse.placed} so far.</p>
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="wl-page mx-auto max-w-5xl">
      <header className="wl-head"><p>One picture, drawn by the whole class</p><h1>Class wall</h1></header>
      {children}
    </div>
  );
}

function NickBar() {
  const name = useDisplayName("");
  const [nick, setNick] = React.useState(cleanNick(name.split(" ")[0] ?? ""));
  const problem = nickProblem(nick);
  const [tried, setTried] = React.useState(false);
  return (
    <form className="wl-card wl-nick" onSubmit={(e) => { e.preventDefault(); setTried(true); if (!problem) patchCafeMe({ nick: cleanNick(nick).trim() }); }}>
      <span><b>Pick a nickname</b><small>{tried && problem ? problem : "People see it when they check who painted a pixel. It's your Study Cafe name too."}</small></span>
      <input id="wall-nick" value={nick} maxLength={16} onChange={(e) => setNick(cleanNick(e.target.value))} placeholder="e.g. matcha girl" />
      <button type="submit" className="wl-btn">Save</button>
    </form>
  );
}
