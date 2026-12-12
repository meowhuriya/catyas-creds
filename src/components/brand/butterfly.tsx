"use client";

import * as React from "react";
import { FlowerMark, flowerSvg } from "@/components/brand/flower-mark";

/** The brand mark (now the Valeria's Creds ladybug stamp). Kept under the old name so older screens keep working. */
export function Butterfly({ size = 64, className = "" }: { size?: number; className?: string; glow?: boolean; flap?: boolean; slow?: boolean }) {
  return <FlowerMark variant="bloom" size={size} className={className} />;
}

/** Small accent dot. */
export function Diamond({ className = "" }: { className?: string }) {
  return <span aria-hidden className={`inline-block h-1.5 w-1.5 rounded-full bg-[var(--color-eyebrow)] ${className}`} />;
}

/** Markup of the mark for non-React places (click effects). */
export function butterflySvg(_color: string, size: number) {
  return flowerSvg(size, "bloom");
}
