"use client";

/**
 * The Valeria's Creds mark: the red ladybug (public/brand/ladybug-*.png).
 * It was a ladybug, then the strawberry cat sticker; the old names are kept so every screen that imports them keeps working.
 */
import * as React from "react";

export const MARK = "ladybug" as const;
const SRC = "/brand/ladybug-512.png";

/** Markup of the mark for non-React places (click effects, generated images). */
export function markInner(_id = "vc"): string {
  return `<image href="${SRC}" x="0" y="0" width="64" height="64"/>`;
}
export const markSvg = (s: number, id = "vc"): string => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="${s}" height="${s}">${markInner(id)}</svg>`;

export type MarkVariant = "tile" | "bloom";
export const flowerSvg = (size: number, _variant: MarkVariant = "tile"): string =>
  `<img src="${SRC}" width="${size}" height="${size}" alt="" draggable="false" style="object-fit:contain"/>`;

export function FlowerMark({ size = 32, className = "", title }: { size?: number; variant?: MarkVariant; className?: string; title?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={SRC} width={size} height={size} alt={title ?? ""} draggable={false} className={className} style={{ objectFit: "contain" }} />;
}
