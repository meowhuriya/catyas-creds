"use client";

/**
 * The Valeria's Creds ladybug: an original mark designed for this app
 * (c) 2026 Sayeeda Huriya Fatima. Red enamel shell, black spots, gold rim, seam and antennae.
 */
import * as React from "react";
const SHELL = "M32 24.5 C 45.5 24.5 54.5 33 54.5 43 C 54.5 53.5 44.5 61 32 61 C 19.5 61 9.5 53.5 9.5 43 C 9.5 33 18.5 24.5 32 24.5 Z";
/** Inner SVG (viewBox 0 0 64 64) of the Valeria's Creds ladybug. id keeps gradient ids unique per instance. */
export function ladybugInner(id = "lb"): string {
  const g = (n: string) => `${n}-${id}`;
  return `
  <defs>
    <radialGradient id="${g("shell")}" cx="36%" cy="30%" r="78%">
      <stop offset="0%" stop-color="#FF5A66"/>
      <stop offset="35%" stop-color="#E0182F"/>
      <stop offset="75%" stop-color="#A80C24"/>
      <stop offset="100%" stop-color="#5E0414"/>
    </radialGradient>
    <linearGradient id="${g("gold")}" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#FBE7A6"/>
      <stop offset="45%" stop-color="#D9AE52"/>
      <stop offset="100%" stop-color="#8E6519"/>
    </linearGradient>
    <radialGradient id="${g("ink")}" cx="38%" cy="28%" r="85%">
      <stop offset="0%" stop-color="#40404A"/>
      <stop offset="60%" stop-color="#15151B"/>
      <stop offset="100%" stop-color="#050507"/>
    </radialGradient>
    <radialGradient id="${g("shine")}" cx="30%" cy="22%" r="40%">
      <stop offset="0%" stop-color="#FFFFFF" stop-opacity=".7"/>
      <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0"/>
    </radialGradient>
    <clipPath id="${g("clip")}"><path d="${SHELL}"/></clipPath>
  </defs>
  <path d="M29.6 13 C 28 9.4 25.4 7.2 22.4 6.2" fill="none" stroke="url(#${g("gold")})" stroke-width="1.5" stroke-linecap="round"/>
  <path d="M34.4 13 C 36 9.4 38.6 7.2 41.6 6.2" fill="none" stroke="url(#${g("gold")})" stroke-width="1.5" stroke-linecap="round"/>
  <circle cx="22.2" cy="6.3" r="1.7" fill="url(#${g("gold")})"/>
  <circle cx="41.8" cy="6.3" r="1.7" fill="url(#${g("gold")})"/>
  <ellipse cx="32" cy="17" rx="6.4" ry="4.6" fill="url(#${g("ink")})"/>
  <path d="M16.8 29 C 18 19.6 46 19.6 47.2 29 Z" fill="url(#${g("ink")})"/>
  <path d="M18.6 27.4 C 19.2 24.6 21.6 22.6 24.6 22.2 C 24.4 24.8 22.2 26.8 18.6 27.4 Z" fill="#F7F2EA"/>
  <path d="M45.4 27.4 C 44.8 24.6 42.4 22.6 39.4 22.2 C 39.6 24.8 41.8 26.8 45.4 27.4 Z" fill="#F7F2EA"/>
  <path d="${SHELL}" fill="url(#${g("shell")})"/>
  <g clip-path="url(#${g("clip")})">
    <g fill="url(#${g("ink")})">
      <circle cx="32" cy="27" r="4.4"/>
      <circle cx="21.8" cy="35" r="3.7"/>
      <circle cx="42.2" cy="35" r="3.7"/>
      <circle cx="17.8" cy="47" r="3.2"/>
      <circle cx="46.2" cy="47" r="3.2"/>
      <circle cx="25.6" cy="55" r="2.8"/>
      <circle cx="38.4" cy="55" r="2.8"/>
    </g>
    <path d="M32 25 L 32 55 L 30.2 61.5 L 33.8 61.5 L 32 55" fill="#3A0610" stroke="#3A0610" stroke-width=".4"/>
    <path d="M32 25 L 32 55" stroke="url(#${g("gold")})" stroke-width="1.1"/>
    <ellipse cx="22" cy="32.5" rx="12" ry="7.5" fill="url(#${g("shine")})" transform="rotate(-30 22 32.5)"/>
    <ellipse cx="18.6" cy="31.8" rx="3.4" ry="1.4" fill="#FFFFFF" opacity=".9" transform="rotate(-38 18.6 31.8)"/>
    <path d="M48.5 49.5 C 46.6 55 41.6 58.9 36.5 60.1" stroke="#FFFFFF" stroke-opacity=".3" stroke-width="1.1" fill="none" stroke-linecap="round"/>
  </g>
  <path d="${SHELL}" fill="none" stroke="url(#${g("gold")})" stroke-width=".9"/>`;
}
export const ladybugSvg = (size: number, id = "lb"): string => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="${size}" height="${size}">${ladybugInner(id)}</svg>`;


/** The ladybug mark. float adds a gentle hover. */
export function Ladybug({ size = 40, className = "", float = false, title }: { size?: number; className?: string; float?: boolean; title?: string }) {
  const raw = React.useId();
  const id = raw.replace(/[^a-zA-Z0-9]/g, "");
  return (
    <svg
      viewBox="0 0 64 64"
      width={size}
      height={size}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      className={`shrink-0 select-none ${float ? "vc-bug-float" : ""} ${className}`}
      dangerouslySetInnerHTML={{ __html: ladybugInner(id) }}
    />
  );
}
