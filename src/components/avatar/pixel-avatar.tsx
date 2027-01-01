"use client";

import * as React from "react";
import { N, renderAvatar } from "@/lib/avatar/render";
import { AvatarConfig, DEFAULT_AVATAR, cleanAvatar, encodeAvatar, toRenderArgs } from "@/lib/avatar/config";
import { cn } from "@/lib/utils";

const cache = new Map<string, string>();

/** The avatar as a PNG data URL (75 x 75; shown scaled up with crisp pixels). Drawn once per look, then reused. */
export function avatarUrl(a: AvatarConfig, transparent = false): string {
  const key = encodeAvatar(a) + (transparent ? "|t" : "");
  const hit = cache.get(key);
  if (hit) return hit;
  if (typeof document === "undefined") return "";
  const cv = document.createElement("canvas");
  cv.width = N; cv.height = N;
  const ctx = cv.getContext("2d");
  if (!ctx) return "";
  const args = toRenderArgs(a);
  // a see-through background: draw on a key colour nobody uses, then clear it
  const px = new Uint8ClampedArray(renderAvatar(transparent ? { ...args, bg: "#FF00FF", bgfx: null } : args));
  if (transparent) for (let i = 0; i < px.length; i += 4) if (px[i] === 255 && px[i + 1] === 0 && px[i + 2] === 255) px[i + 3] = 0;
  ctx.putImageData(new ImageData(px, N, N), 0, 0);
  const url = cv.toDataURL("image/png");
  if (cache.size > 400) cache.clear();
  cache.set(key, url);
  return url;
}

/**
 * Shows an avatar. Pass a config, or `code` (the saved string from a profile, checked before drawing).
 * `crop="face"` zooms in on the head for small round spots like the sidebar and leaderboard rows.
 */
export function PixelAvatar({
  config, code, size, crop = "full", className, title, transparent = false,
}: { config?: AvatarConfig | null; code?: string | null; size?: number; crop?: "full" | "face" | "body"; className?: string; title?: string; transparent?: boolean }) {
  const a = React.useMemo(() => config ?? (code ? cleanAvatar(code) : null) ?? DEFAULT_AVATAR, [config, code]);
  const [url, setUrl] = React.useState("");
  React.useEffect(() => setUrl(avatarUrl(a, transparent)), [a, transparent]);
  const box: React.CSSProperties = size ? { width: size, height: size } : {};
  return (
    <span className={cn("vc-pixav", crop === "face" && "is-face", crop === "body" && "is-body", transparent && "is-clear", className)} style={box} title={title} role="img" aria-label={title ?? "Avatar"}>
      {url ? <img src={url} alt="" draggable={false} /> : null}
    </span>
  );
}
