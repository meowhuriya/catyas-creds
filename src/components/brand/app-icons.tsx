import * as React from "react";

/**
 * Valeria's Creds app icons: iOS-style tiles. A soft two-tone gradient square with a white glyph drawn for this app
 * (filled shapes with a lighter second layer, not stock line icons). Used in the sidebar, the phone menu and Semester 2.
 */
export type AppIconName =
  | "today" | "sem2" | "lessons" | "calendar" | "academics" | "labs" | "marks" | "coding" | "growth" | "transfer"
  | "focus" | "courses" | "exams" | "cards" | "assignments" | "grades" | "board" | "planner" | "deen" | "certs"
  | "trophy" | "settings" | "archive" | "back" | "more" | "avatar" | "cafe" | "wall";

const TILE: Record<AppIconName, [string, string]> = {
  today: ["#FFB870", "#FF8A3D"], sem2: ["#8FD08A", "#4FAF5C"], lessons: ["#7DB7FF", "#3D84F0"], calendar: ["#FF8C8C", "#F04E55"],
  academics: ["#C3A3FF", "#8E63F0"], labs: ["#6FD9C8", "#20A894"], marks: ["#7FDB9A", "#2FA95E"], coding: ["#9A9CFF", "#5C5EE8"],
  growth: ["#FF9FC6", "#F25592"], transfer: ["#8AD7FF", "#2AA6E6"], focus: ["#FF9E8A", "#F0604A"], courses: ["#FFD36E", "#F2A93B"],
  exams: ["#FF8FA8", "#E8476A"], cards: ["#B7A6FF", "#7D68F0"], assignments: ["#8CC9FF", "#4A93E8"], grades: ["#A6E37A", "#62B83A"],
  board: ["#FFB38A", "#F0794A"], planner: ["#FF8C8C", "#F04E55"], deen: ["#6FC7B0", "#2E8F7A"], certs: ["#F7CB6B", "#D99A2B"],
  trophy: ["#FFD36E", "#EFA52E"], settings: ["#C9CBD3", "#8E919C"], archive: ["#D6C8B6", "#A89580"], back: ["#E4E4EA", "#C4C4CC"], more: ["#C9CBD3", "#8E919C"],
  avatar: ["#FFB3CB", "#F0709E"],
  cafe: ["#D9A77E", "#A8693F"],
  wall: ["#9FD3F5", "#5A9BD8"],
};

const W = "#fff";
const S = "rgba(255,255,255,.55)";
const G: Record<AppIconName, React.ReactNode> = {
  today: <><circle cx="12" cy="12" r="4.6" fill={W} /><g stroke={S} strokeWidth="2.2" strokeLinecap="round"><path d="M12 3.2v2M12 18.8v2M3.2 12h2M18.8 12h2M5.8 5.8l1.4 1.4M16.8 16.8l1.4 1.4M5.8 18.2l1.4-1.4M16.8 7.2l1.4-1.4" /></g></>,
  sem2: <><rect x="4" y="5" width="16" height="15" rx="3.2" fill={S} /><rect x="4" y="5" width="16" height="5" rx="2.5" fill={W} /><text x="12" y="18.2" textAnchor="middle" fontSize="7.6" fontWeight="800" fill={W} fontFamily="-apple-system,system-ui,sans-serif">S2</text></>,
  lessons: <><path d="M4 6.2c2.8-1.4 5.4-1.2 8 .6v12.6c-2.6-1.8-5.2-2-8-.6z" fill={W} /><path d="M20 6.2c-2.8-1.4-5.4-1.2-8 .6v12.6c2.6-1.8 5.2-2 8-.6z" fill={S} /></>,
  calendar: <><rect x="4" y="4.5" width="16" height="15.5" rx="3.4" fill={W} /><path d="M4 8a3.4 3.4 0 0 1 3.4-3.5h9.2A3.4 3.4 0 0 1 20 8v1H4z" fill={S} /><text x="12" y="17.6" textAnchor="middle" fontSize="8.4" fontWeight="800" fill="#F04E55" fontFamily="-apple-system,system-ui,sans-serif">7</text></>,
  academics: <><path d="M2.8 9.5 12 5l9.2 4.5L12 14z" fill={W} /><path d="M6.5 12v3.8c0 1.6 2.5 3.2 5.5 3.2s5.5-1.6 5.5-3.2V12L12 14.8z" fill={S} /></>,
  labs: <><path d="M9.5 3.8h5v5.4l4.6 8.1A2 2 0 0 1 17.4 20H6.6a2 2 0 0 1-1.7-2.7l4.6-8.1z" fill={S} /><path d="M6.8 14.5h10.4l1.9 3.2A1.6 1.6 0 0 1 17.7 20H6.3a1.6 1.6 0 0 1-1.4-2.3z" fill={W} /></>,
  marks: <><rect x="4" y="12" width="4" height="8" rx="1.4" fill={S} /><rect x="10" y="7" width="4" height="13" rx="1.4" fill={W} /><rect x="16" y="4" width="4" height="16" rx="1.4" fill={S} /></>,
  coding: <><rect x="3.5" y="5" width="17" height="14" rx="3" fill={S} /><path d="m8 10 2.4 2.2L8 14.4M12.6 14.5h3.4" stroke={W} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" fill="none" /></>,
  growth: <><path d="M4 18.5 9.5 13l3.5 3.2 6.5-7" stroke={W} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" fill="none" /><path d="M15 8.6h5v5" stroke={S} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" fill="none" /></>,
  transfer: <><circle cx="12" cy="12" r="8" fill={S} /><path d="M12 4c2.4 2.2 3.4 5 3.4 8s-1 5.8-3.4 8c-2.4-2.2-3.4-5-3.4-8s1-5.8 3.4-8z" fill={W} /><path d="M4 12h16" stroke={W} strokeWidth="1.6" /></>,
  focus: <><circle cx="12" cy="13" r="7.2" fill={S} /><path d="M12 13V8.6" stroke={W} strokeWidth="2.4" strokeLinecap="round" /><circle cx="12" cy="13" r="1.9" fill={W} /><rect x="10" y="3" width="4" height="2.4" rx="1.2" fill={W} /></>,
  courses: <><rect x="5" y="3.8" width="13" height="16.4" rx="2.4" fill={W} /><rect x="5" y="3.8" width="3.4" height="16.4" rx="1.4" fill={S} /><path d="M11 9h4.6M11 12.2h3.4" stroke="#F2A93B" strokeWidth="1.8" strokeLinecap="round" /></>,
  exams: <><circle cx="12" cy="12" r="8" fill={S} /><circle cx="12" cy="12" r="5" fill={W} /><circle cx="12" cy="12" r="2" fill="#E8476A" /></>,
  cards: <><rect x="6.5" y="4" width="12" height="15" rx="2.4" fill={S} transform="rotate(10 12.5 11.5)" /><rect x="5" y="5.5" width="12" height="15" rx="2.4" fill={W} /></>,
  assignments: <><rect x="5" y="4.6" width="14" height="16" rx="2.6" fill={W} /><rect x="8.5" y="3" width="7" height="3.6" rx="1.6" fill={S} /><path d="m8.6 13.2 2.2 2.2 4.6-4.6" stroke="#4A93E8" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" fill="none" /></>,
  grades: <><path d="M12 3.5l2.5 5.2 5.7.8-4.1 4 1 5.6-5.1-2.7-5.1 2.7 1-5.6-4.1-4 5.7-.8z" fill={W} /></>,
  board: <><path d="M4 10.5v3.4c0 .8.6 1.4 1.4 1.4H7l9 4V5l-9 4H5.4c-.8 0-1.4.7-1.4 1.5z" fill={W} /><path d="M18.5 9.2c1.1.7 1.8 1.7 1.8 2.9s-.7 2.2-1.8 2.9" stroke={S} strokeWidth="2" strokeLinecap="round" fill="none" /></>,
  planner: <><rect x="4" y="5" width="16" height="15" rx="3.2" fill={W} /><rect x="4" y="5" width="16" height="4.4" rx="2" fill={S} /><path d="M8 13h3M8 16.4h6" stroke="#F04E55" strokeWidth="1.8" strokeLinecap="round" /></>,
  deen: <><path d="M15.8 4.2A8 8 0 1 0 19.8 16a6.4 6.4 0 0 1-4-11.8z" fill={W} /><path d="m17.6 7.2.6 1.4 1.4.6-1.4.6-.6 1.4-.6-1.4-1.4-.6 1.4-.6z" fill={S} /></>,
  certs: <><circle cx="12" cy="10" r="5.6" fill={W} /><path d="M8.6 14.2 7.4 20l4.6-2.2 4.6 2.2-1.2-5.8" fill={S} /><circle cx="12" cy="10" r="2.4" fill="#D99A2B" /></>,
  avatar: <><rect x="6" y="5" width="12" height="11" rx="2" fill={W} /><rect x="9" y="9" width="2" height="2" fill="#F0709E" /><rect x="13" y="9" width="2" height="2" fill="#F0709E" /><rect x="10" y="13" width="4" height="1.4" fill="#F0709E" /><path d="M4.5 21c.6-3 3.6-5 7.5-5s6.9 2 7.5 5z" fill={S} /></>,
  cafe: <><path d="M5 9h11v5.5A4.5 4.5 0 0 1 11.5 19h-2A4.5 4.5 0 0 1 5 14.5z" fill={W} /><path d="M16 10.5h1.2a2.3 2.3 0 0 1 0 4.6H16" stroke={W} strokeWidth="1.8" fill="none" /><path d="M8.5 3.5c-.8 1 .8 1.8 0 3M12 3.5c-.8 1 .8 1.8 0 3" stroke={S} strokeWidth="1.6" strokeLinecap="round" fill="none" /><rect x="4" y="19.5" width="14" height="1.6" rx=".8" fill={S} /></>,
  wall: <><rect x="4" y="4" width="16" height="16" rx="3" fill={S} /><rect x="6.5" y="6.5" width="4" height="4" rx=".8" fill={W} /><rect x="13.5" y="6.5" width="4" height="4" rx=".8" fill="#F0709E" /><rect x="6.5" y="13.5" width="4" height="4" rx=".8" fill="#F2C94C" /><rect x="13.5" y="13.5" width="4" height="4" rx=".8" fill={W} /></>,
  trophy: <><path d="M7.5 4h9v4.5a4.5 4.5 0 0 1-9 0z" fill={W} /><path d="M7.5 6H4.8c0 2.6 1.3 4 3.2 4.2M16.5 6h2.7c0 2.6-1.3 4-3.2 4.2" stroke={S} strokeWidth="1.8" fill="none" /><rect x="10.8" y="12.6" width="2.4" height="4" fill={S} /><rect x="8" y="16.6" width="8" height="3" rx="1.2" fill={W} /></>,
  settings: <><circle cx="12" cy="12" r="7.6" fill={S} /><circle cx="12" cy="12" r="5.4" fill={W} /><circle cx="12" cy="12" r="2.2" fill="#8E919C" /></>,
  archive: <><rect x="4" y="5" width="16" height="4.4" rx="1.6" fill={W} /><rect x="5.2" y="9.6" width="13.6" height="9.8" rx="1.8" fill={S} /><rect x="10" y="12" width="4" height="1.8" rx=".9" fill={W} /></>,
  back: <><path d="m14 6-6 6 6 6" stroke="#5c5c66" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" fill="none" /></>,
  more: <><circle cx="6.5" cy="12" r="1.9" fill={W} /><circle cx="12" cy="12" r="1.9" fill={W} /><circle cx="17.5" cy="12" r="1.9" fill={W} /></>,
};

export function AppIcon({ name, size = 28, className = "" }: { name: AppIconName; size?: number; className?: string }) {
  const [a, b] = TILE[name];
  return (
    <span className={`vc-appicon ${className}`} style={{ width: size, height: size, borderRadius: Math.round(size * 0.26), background: `linear-gradient(160deg, ${a}, ${b})` }} aria-hidden>
      <svg viewBox="0 0 24 24" width={Math.round(size * 0.68)} height={Math.round(size * 0.68)}>{G[name]}</svg>
    </span>
  );
}
