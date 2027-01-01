"use client";

import * as React from "react";
import Link from "next/link";
import { W, useWall, wallPixels } from "@/lib/wall/store";
import { useDataStore } from "@/lib/repository";

/** A small live picture of the class wall, linking to it (shown on the Class board). */
export function WallPreview() {
  const { firebaseUser } = useDataStore();
  const { blocks } = useWall(!!firebaseUser);
  const cv = React.useRef<HTMLCanvasElement>(null);
  React.useEffect(() => {
    const ctx = cv.current?.getContext("2d");
    if (ctx) ctx.putImageData(new ImageData(wallPixels(blocks), W, W), 0, 0);
  }, [blocks]);
  if (!firebaseUser) return null;
  let painted = 0;
  blocks.forEach((b) => { for (const c of b.px) if (c !== ".") painted++; });
  return (
    <Link href="/wall" className="wl-prev">
      <canvas ref={cv} width={W} height={W} aria-label="Class wall" />
      <span><b>Class wall</b><small>{painted ? `${painted.toLocaleString()} of ${(W * W).toLocaleString()} pixels painted` : "Be the first to paint"}. Earn pixels by studying.</small><em>Open the wall →</em></span>
    </Link>
  );
}
