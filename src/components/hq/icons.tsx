import * as React from "react";

const P: Record<string, React.ReactNode> = {
  today: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></>,
  calendar: <><rect x="3" y="4.5" width="18" height="16" rx="3" /><path d="M3 9.5h18M8 2.5v4M16 2.5v4" /></>,
  academics: <><path d="M2.5 9 12 4.5 21.5 9 12 13.5z" /><path d="M6.5 11v4.5c0 1.4 2.5 3 5.5 3s5.5-1.6 5.5-3V11" /></>,
  lessons: <><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z" /><path d="M4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5" /></>,
  labs: <><path d="M9 3h6M10 3v6l-5.5 9.5A2 2 0 0 0 6.2 21h11.6a2 2 0 0 0 1.7-2.5L14 9V3" /><path d="M7.5 15h9" /></>,
  marks: <><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></>,
  coding: <><path d="m8 7-5 5 5 5M16 7l5 5-5 5M13.5 4l-3 16" /></>,
  growth: <><path d="M3 17l6-6 4 4 8-8" /><path d="M15 7h6v6" /></>,
  transfer: <><path d="M2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20" /><circle cx="12" cy="12" r="10" /></>,
  back: <><path d="M15 18l-6-6 6-6" /></>,
  play: <><path d="M7 4.5v15l12-7.5z" fill="currentColor" stroke="none" /></>,
  check: <><path d="M4.5 12.5l5 5 10-11" /></>,
  flame: <><path d="M12 22c4 0 7-2.8 7-7 0-3.5-2.5-6-4-8 0 2.5-1.5 4-3 4 0-3-1-6-4-9 0 4-5 7-5 13 0 4.2 4 7 9 7z" /></>,
};
export function Icon({ n, size = 18 }: { n: keyof typeof P | string; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden>{P[n]}</svg>;
}
