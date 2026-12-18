"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

/** Huriya's sticker set (public/stickers). Used as the app mark, page stickers and empty states. */
export const STICKERS = [
  "angels", "apple", "basket", "bee", "blueberry", "blueflower", "bobabun", "cake", "camera", "candy", "candybear",
  "clover", "clown", "conecat", "fishbag", "flower", "frog", "gorgeous", "hkt", "icecat", "ipod", "lychee", "moon",
  "partyhat", "sleeper", "starbear", "starbtn", "starcat", "starfish", "staryellow", "strawcat", "stretch", "sunflower",
  "taicat", "taiyaki", "tama", "teacup", "teddy", "tomcat", "tulip", "wizard",
] as const;
export type StickerName = (typeof STICKERS)[number];

export const stickerSrc = (name: StickerName) => `/stickers/${name}.webp`;

export function Sticker({ name, size = 48, className, tilt, alt = "", float }: { name: StickerName; size?: number; className?: string; tilt?: number; alt?: string; float?: boolean }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={stickerSrc(name)}
      width={size}
      height={size}
      alt={alt}
      aria-hidden={alt ? undefined : true}
      draggable={false}
      className={cn("vc-sticker pointer-events-none shrink-0 select-none object-contain", float && "vc-sticker-float", className)}
      style={{ width: size, height: size, transform: tilt ? `rotate(${tilt}deg)` : undefined }}
    />
  );
}

/** One sticker per section of the app. */
const ROUTES: [string, StickerName][] = [
  ["/lessons", "wizard"], ["/brain", "starbear"], ["/cards", "starcat"], ["/focus", "teacup"], ["/prep", "bee"], ["/exams", "bee"],
  ["/assignments", "camera"], ["/notes", "tama"], ["/courses", "basket"], ["/grades", "partyhat"], ["/gpa", "partyhat"],
  ["/leaderboard", "staryellow"], ["/planner", "clover"], ["/deen", "moon"], ["/namaz", "moon"], ["/class", "candybear"],
  ["/settings", "ipod"], ["/research", "conecat"], ["/attendance", "apple"], ["/calendar", "tulip"], ["/timetable", "tulip"],
];
export function stickerForPath(path: string | null | undefined): StickerName {
  if (!path || path === "/") return dayGreetingSticker();
  const hit = ROUTES.find(([p]) => path === p || path.startsWith(p + "/"));
  return hit ? hit[1] : "strawcat";
}

/** Changes through the day: morning, afternoon, evening, night. */
export function dayGreetingSticker(d = new Date()): StickerName {
  const h = d.getHours();
  if (h < 12) return "sunflower";
  if (h < 17) return "teacup";
  if (h < 21) return "starcat";
  return "sleeper";
}

/** The home hero: a big sticker for the time of day with two little friends. */
export function HeroStickers({ size = 150 }: { size?: number }) {
  const [main, setMain] = React.useState<StickerName>("strawcat");
  React.useEffect(() => setMain(dayGreetingSticker()), []);
  return (
    <div className="relative" style={{ width: size * 1.25, height: size * 1.15 }}>
      <div className="absolute inset-0 flex items-center justify-center"><Sticker name={main} size={size} className="vc-mark-float drop-shadow-[0_14px_24px_rgba(0,0,0,0.16)]" /></div>
      <Sticker name="staryellow" size={size * 0.3} tilt={-14} className="absolute left-0 top-1" />
      <Sticker name="candy" size={size * 0.28} tilt={12} className="absolute bottom-1 right-0" />
    </div>
  );
}
