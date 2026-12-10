"use client";

import * as React from "react";
import { Ladybug, ladybugSvg } from "@/components/brand/ladybug";

/** The brand mark (now the Valeria's Creds ladybug). Kept under the old name so older screens keep working. */
export function Butterfly({ size = 64, className = "", flap = false }: { size?: number; className?: string; glow?: boolean; flap?: boolean; slow?: boolean }) {
  return <Ladybug size={size} float={flap} className={className} />;
}

/** Small accent dot. */
export function Diamond({ className = "" }: { className?: string }) {
  return <span aria-hidden className={`inline-block h-1.5 w-1.5 rounded-full bg-[var(--color-eyebrow)] ${className}`} />;
}

/** Markup of the mark for non-React places (click effects). */
export function butterflySvg(_color: string, size: number) {
  return ladybugSvg(size, `fx${Math.random().toString(36).slice(2, 8)}`);
}
