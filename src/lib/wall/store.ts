"use client";

/**
 * Class wall: a shared 100 x 100 pixel canvas. Stored as 100 blocks of 10 x 10 pixels at wall_chunks/c{bx}_{by}.
 * Each block keeps its pixels as a 100-character string (one palette letter per pixel, "." for empty) plus who placed
 * each pixel and when. Painting uses a transaction, so two people painting in the same block never lose a pixel.
 * You earn pixels by studying: every 25 focused minutes gives 5 (start with 10, hold at most 60).
 */
import * as React from "react";
import { collection, doc, onSnapshot, runTransaction } from "firebase/firestore";
import { db } from "@/lib/firebase/config";
import { readKey, useStored, writeKey } from "@/lib/notes/study";
import { useFocusDays } from "@/lib/focus/store";

export const W = 100;
export const B = 10; // block size
export const PALETTE = [
  "#FFFFFF", "#1D1D1F", "#8E8E93", "#D9463E", "#F28C8C", "#FFD3E0", "#F0709E", "#FFB870", "#FFE9A8", "#F2C94C",
  "#DCEBB0", "#7FB069", "#3E7C4F", "#D3E7FB", "#5A9BD8", "#2E3F7F", "#C8B6E8", "#8E63F0", "#A8693F", "#F4E3D2",
];
const CODES = "0123456789abcdefghij";
export const EMPTY_BG = "#F7F3EE";
const START = 10, PER = 5, EVERY = 25, MAX = 60;

export interface Block { px: string; by: string[]; at: number[]; updatedAt?: number }
const blankBlock = (): Block => ({ px: ".".repeat(B * B), by: Array(B * B).fill(""), at: Array(B * B).fill(0) });
export const blockId = (x: number, y: number) => `c${Math.floor(x / B)}_${Math.floor(y / B)}`;

// ---------------------------------------------------------------- the shared wall
export function useWall(enabled: boolean): { blocks: Map<string, Block>; ready: boolean; error: boolean } {
  const [blocks, setBlocks] = React.useState<Map<string, Block>>(new Map());
  const [ready, setReady] = React.useState(false);
  const [error, setError] = React.useState(false);
  React.useEffect(() => {
    if (!enabled || !db) { setReady(true); return; }
    return onSnapshot(
      collection(db, "wall_chunks"),
      (snap) => {
        const m = new Map<string, Block>();
        snap.docs.forEach((d) => {
          const v = d.data() as Partial<Block>;
          if (typeof v.px === "string" && v.px.length === B * B) m.set(d.id, { px: v.px, by: Array.isArray(v.by) ? v.by : [], at: Array.isArray(v.at) ? v.at : [] });
        });
        setBlocks(m); setReady(true); setError(false);
      },
      () => { setError(true); setReady(true); }
    );
  }, [enabled]);
  return { blocks, ready, error };
}

/** Colour index at (x, y), or -1 for an empty pixel. */
export function pixelAt(blocks: Map<string, Block>, x: number, y: number): number {
  const b = blocks.get(blockId(x, y));
  if (!b) return -1;
  const c = b.px[(y % B) * B + (x % B)];
  return c === "." ? -1 : CODES.indexOf(c);
}
export function whoAt(blocks: Map<string, Block>, x: number, y: number): { nick: string; at: number } | null {
  const b = blocks.get(blockId(x, y));
  const i = (y % B) * B + (x % B);
  if (!b || b.px[i] === ".") return null;
  return { nick: typeof b.by[i] === "string" ? b.by[i] : "", at: typeof b.at[i] === "number" ? b.at[i] : 0 };
}

export async function paintPixel(x: number, y: number, color: number, nick: string) {
  if (!db) throw new Error("offline");
  const ref = doc(db, "wall_chunks", blockId(x, y));
  const i = (y % B) * B + (x % B);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    const cur = snap.exists() ? (snap.data() as Block) : blankBlock();
    const px = (typeof cur.px === "string" && cur.px.length === B * B ? cur.px : blankBlock().px).split("");
    const by = Array.from({ length: B * B }, (_, k) => (typeof cur.by?.[k] === "string" ? cur.by[k] : ""));
    const at = Array.from({ length: B * B }, (_, k) => (typeof cur.at?.[k] === "number" ? cur.at[k] : 0));
    px[i] = CODES[color]; by[i] = nick.slice(0, 16); at[i] = Date.now();
    tx.set(ref, { px: px.join(""), by, at, updatedAt: Date.now() });
  });
}

/** Draws the wall into RGBA pixels (empty pixels get the paper colour). */
export function wallPixels(blocks: Map<string, Block>, pending?: Map<string, number>): Uint8ClampedArray<ArrayBuffer> {
  const out = new Uint8ClampedArray(W * W * 4);
  const rgb = PALETTE.map((h) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16)));
  const bg = [1, 3, 5].map((k) => parseInt(EMPTY_BG.slice(k, k + 2), 16));
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const p = pending?.get(`${x},${y}`);
    const c = p ?? pixelAt(blocks, x, y);
    const col = c >= 0 ? rgb[c] : bg;
    const o = (y * W + x) * 4;
    out[o] = col[0]; out[o + 1] = col[1]; out[o + 2] = col[2]; out[o + 3] = 255;
  }
  return out;
}

// ---------------------------------------------------------------- my pixels (earned by studying)
interface Purse { bal: number; countedMin: number; placed: number }
export const WALL_KEY = "vc_wall_v1";
const NONE: Purse | null = null;

/** Your pixel balance. New focus minutes turn into pixels (5 per 25 min), up to 60 held at once. */
export function usePixelPurse(): { bal: number; placed: number; toNext: number; spend: () => boolean } {
  const days = useFocusDays();
  const purse = useStored<Purse | null>(WALL_KEY, NONE);
  const total = React.useMemo(() => Object.values(days).reduce((s, d) => s + (d?.minutes ?? 0), 0), [days]);

  React.useEffect(() => {
    const p = readKey<Purse | null>(WALL_KEY, NONE);
    if (!p) { writeKey(WALL_KEY, { bal: START, countedMin: total, placed: 0 }); return; }
    if (total < p.countedMin) { writeKey(WALL_KEY, { ...p, countedMin: total }); return; } // old days were tidied away
    const blocks = Math.floor((total - p.countedMin) / EVERY);
    if (blocks > 0) writeKey(WALL_KEY, { ...p, bal: Math.min(MAX, p.bal + blocks * PER), countedMin: p.countedMin + blocks * EVERY });
  }, [total, purse]);

  const spend = React.useCallback(() => {
    const p = readKey<Purse | null>(WALL_KEY, NONE);
    if (!p || p.bal <= 0) return false;
    writeKey(WALL_KEY, { ...p, bal: p.bal - 1, placed: p.placed + 1 });
    return true;
  }, []);
  const refund = purse ?? { bal: START, countedMin: total, placed: 0 };
  return { bal: refund.bal, placed: refund.placed, toNext: refund.bal >= MAX ? 0 : Math.max(1, EVERY - (total - refund.countedMin)), spend };
}
export const PIXEL_MAX = MAX;

/** Puts a pixel back if painting it failed. */
export function refundPixel() {
  const p = readKey<Purse | null>(WALL_KEY, NONE);
  if (p) writeKey(WALL_KEY, { ...p, bal: Math.min(MAX, p.bal + 1), placed: Math.max(0, p.placed - 1) });
}
