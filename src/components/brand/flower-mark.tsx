"use client";

/**
 * The Valeria's Creds mark. It used to be a ladybug on a sakura; it is now one of Huriya's stickers (the strawberry cat).
 * The old names are kept so every screen that imports them keeps working.
 */
import * as React from "react";
import { Sticker, stickerSrc } from "@/components/brand/sticker";

export const MARK = "strawcat" as const;

/** Markup of the mark for non-React places (click effects, generated images). */
export function markInner(_id = "vc"): string {
  return `<image href="${stickerSrc(MARK)}" x="0" y="0" width="64" height="64"/>`;
}
export const markSvg = (s: number, id = "vc"): string => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="${s}" height="${s}">${markInner(id)}</svg>`;

export type MarkVariant = "tile" | "bloom";
export const flowerSvg = (size: number, _variant: MarkVariant = "tile"): string =>
  `<img src="${stickerSrc(MARK)}" width="${size}" height="${size}" alt="" draggable="false" style="object-fit:contain"/>`;

export function FlowerMark({ size = 32, className = "", title }: { size?: number; variant?: MarkVariant; className?: string; title?: string }) {
  return <Sticker name={MARK} size={size} className={className} alt={title ?? ""} />;
}
