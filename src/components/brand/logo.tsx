import React from "react";
import { Ladybug } from "@/components/brand/ladybug";

export function LogoMark({ size = 32, className = "" }: { size?: number; className?: string }) {
  return (
    <div style={{ width: size, height: size }} className={`vc-logo relative shrink-0 ${className}`} aria-label="Valeria's Creds">
      <Ladybug size={size} title="Valeria's Creds" className="h-full w-full" />
    </div>
  );
}

export function Wordmark({
  size = "md",
  className = "",
  showTagline = true,
}: {
  size?: "sm" | "md" | "lg";
  className?: string;
  showTagline?: boolean;
}) {
  const isSmall = size === "sm";
  const isLarge = size === "lg";

  return (
    <div className={`flex flex-col leading-none ${className}`}>
      <span
        className={`tracking-[-0.01em] text-[var(--color-ink)] ${isSmall ? "text-[19px]" : isLarge ? "text-[30px]" : "text-[23px]"}`}
        style={{ fontFamily: '"Instrument Serif", Georgia, serif', lineHeight: 1 }}
      >
        Valeria&apos;s <span style={{ fontStyle: "italic", color: "var(--accent)" }}>Creds</span>
      </span>
      {showTagline && (
        <span
          className={`font-sans font-semibold uppercase tracking-[0.18em] ${isSmall ? "text-[9px] mt-1" : isLarge ? "text-[11px] mt-1.5" : "text-[10px] mt-1"}`}
          style={{ color: "var(--gold, #B98A2E)" }}
        >
          Learning portal
        </span>
      )}
    </div>
  );
}

export function BrandHeader({
  size = 32,
  className = "",
  showTagline = true,
}: {
  size?: number;
  className?: string;
  showTagline?: boolean;
}) {
  return (
    <div className={`flex items-center gap-3 ${className}`}>
      <LogoMark size={size} />
      <Wordmark size={size > 36 ? "lg" : size < 28 ? "sm" : "md"} showTagline={showTagline} />
    </div>
  );
}
