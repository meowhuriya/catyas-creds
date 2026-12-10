"use client";

/**
 * The Valeria's Creds mark: a little red ladybug resting on a sakura blossom. Flat and minimal.
 * Original design, (c) 2026 Sayeeda Huriya Fatima.
 */
import * as React from "react";

const PETAL = "M0 -3.6 C -9.6 -7.6 -12 -19.6 -5.4 -26 L 0 -21.8 L 5.4 -26 C 12 -19.6 9.6 -7.6 0 -3.6 Z";
const A5 = [0, 72, 144, 216, 288];
/** Inner SVG (viewBox 0 0 64 64): a ladybug resting on a sakura, flat and minimal. */
export function markInner(_id = "vc"): string {
  return `
<g transform="translate(29 35)">
  ${A5.map((a) => `<path d="${PETAL}" transform="rotate(${a})" fill="#F6B4C8"/>`).join("")}
  <circle r="4.2" fill="#E0567F"/>
</g>
<g transform="translate(46 18) rotate(30)">
  <path d="M-4.2 -6.6 A4.2 3.6 0 0 1 4.2 -6.6 Z" fill="#1A1418"/>
  <circle r="8" fill="#D7263D"/>
  <path d="M0 -8 V8" stroke="#1A1418" stroke-width="1.3"/>
  <g fill="#1A1418"><circle cx="-3.9" cy="-2.2" r="1.6"/><circle cx="3.9" cy="-2.2" r="1.6"/><circle cx="-3.7" cy="3.6" r="1.4"/><circle cx="3.7" cy="3.6" r="1.4"/></g>
</g>`;
}
export const markSvg = (s: number, id = "vc"): string => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="${s}" height="${s}">${markInner(id)}</svg>`;


export type MarkVariant = "tile" | "bloom";
export const flowerSvg = (size: number, _variant: MarkVariant = "tile"): string => markSvg(size);

export function FlowerMark({ size = 32, className = "", title }: { size?: number; variant?: MarkVariant; className?: string; title?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      width={size}
      height={size}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      className={`shrink-0 select-none overflow-visible ${className}`}
      dangerouslySetInnerHTML={{ __html: markInner() }}
    />
  );
}
