"use client";

/**
 * The Valeria's Creds mark: a sakura blossom. Original design, (c) 2026 Sayeeda Huriya Fatima.
 * "tile"  = pink sakura on a dark tile (logo, app icon, favicon)
 * "bloom" = pink sakura with a rose heart (large, on light backgrounds)
 */
import * as React from "react";

const PETAL = "M0 -4.5 C -9.5 -8.5 -11.5 -20.5 -5.2 -26.5 L 0 -22.2 L 5.2 -26.5 C 11.5 -20.5 9.5 -8.5 0 -4.5 Z";
const ANGLES = [0, 72, 144, 216, 288];

function sakura(petal: string, vein: string, heart: string, stamen: string): string {
  const petals = ANGLES.map((a) => `<g transform="rotate(${a})"><path d="${PETAL}" fill="${petal}"/><path d="M0 -7 L 0 -15" stroke="${vein}" stroke-width="1.1" stroke-linecap="round"/></g>`).join("");
  const stamens = ANGLES.map((a) => `<circle cx="${(Math.sin((a * Math.PI) / 180) * 7.2).toFixed(2)}" cy="${(-Math.cos((a * Math.PI) / 180) * 7.2).toFixed(2)}" r="1.15" fill="${stamen}"/>`).join("");
  return `${petals}<circle r="4.6" fill="${heart}"/>${stamens}`;
}

export type MarkVariant = "tile" | "bloom";

export function flowerInner(variant: MarkVariant = "tile"): string {
  if (variant === "bloom") return `<g transform="translate(32 33.5) scale(1.08)">${sakura("#F4A3BE", "#E57A9E", "#C2185B", "#C2185B")}</g>`;
  return `<rect x="2" y="2" width="60" height="60" rx="15" fill="#1A1418"/><g transform="translate(32 33.2) scale(.86)">${sakura("#F7B3C8", "#E07A9E", "#FFE3EC", "#FFE3EC")}</g>`;
}

export const flowerSvg = (size: number, variant: MarkVariant = "tile"): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="${size}" height="${size}">${flowerInner(variant)}</svg>`;

export function FlowerMark({ size = 32, variant = "tile", className = "", title }: { size?: number; variant?: MarkVariant; className?: string; title?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      width={size}
      height={size}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      className={`shrink-0 select-none ${className}`}
      dangerouslySetInnerHTML={{ __html: flowerInner(variant) }}
    />
  );
}
