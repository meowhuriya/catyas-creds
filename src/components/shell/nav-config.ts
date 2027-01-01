import type { AppIconName } from "@/components/brand/app-icons";

export type NavItem = { label: string; href: string; icon: AppIconName; also?: string[] };
export type NavGroup = { key: string; title: string | null; items: NavItem[]; foldable?: boolean; startOpen?: (path: string) => boolean };

/** One menu for the sidebar and the phone's "More" sheet. Old tools live in Archive; their pages and data are unchanged. */
export const NAV_GROUPS: NavGroup[] = [
  { key: "main", title: null, items: [{ label: "Today", href: "/", icon: "today" }] },
  {
    key: "sem2", title: "Semester 2", foldable: true, startOpen: () => true,
    items: [
      { label: "Overview", href: "/hq", icon: "sem2" },
      { label: "Lessons", href: "/learn", icon: "lessons" },
      { label: "Calendar", href: "/hq/calendar", icon: "calendar" },
      { label: "Academics", href: "/hq/academics", icon: "academics" },
      { label: "Labs", href: "/hq/labs", icon: "labs" },
      { label: "Marks", href: "/hq/marks", icon: "marks" },
      { label: "Coding", href: "/hq/coding", icon: "coding" },
      { label: "Growth", href: "/hq/growth", icon: "growth" },
      { label: "Transfer", href: "/hq/transfer", icon: "transfer" },
    ],
  },
  {
    key: "study", title: "Study",
    items: [
      { label: "Focus", href: "/focus", icon: "focus" },
      { label: "Study Cafe", href: "/cafe", icon: "cafe" },
      { label: "Courses", href: "/notes", icon: "courses", also: ["/courses"] },
      { label: "Exams", href: "/prep", icon: "exams", also: ["/notes/exam"] },
      { label: "Flashcards", href: "/cards", icon: "cards" },
    ],
  },
  {
    key: "college", title: "College",
    items: [
      { label: "Assignments", href: "/assignments", icon: "assignments" },
      { label: "Grades & GPA", href: "/grades", icon: "grades", also: ["/transcript", "/degree"] },
      { label: "Class board", href: "/class", icon: "board" },
      { label: "Class wall", href: "/wall", icon: "wall" },
      { label: "Calendar", href: "/planner", icon: "planner" },
    ],
  },
  {
    key: "me", title: "Me",
    items: [
      { label: "My avatar", href: "/avatar", icon: "avatar" },
      { label: "Namaz & Quran", href: "/deen", icon: "deen" },
      { label: "Certificates", href: "/certificates", icon: "certs" },
      { label: "Leaderboard", href: "/leaderboard", icon: "trophy" },
    ],
  },
  {
    key: "archive", title: "Archive", foldable: true, startOpen: () => false,
    items: [
      { label: "PPS course", href: "/pps", icon: "archive" },
      { label: "Lessons (earlier)", href: "/lessons", icon: "archive" },
      { label: "Missions", href: "/missions", icon: "archive" },
      { label: "Question tracker", href: "/tracker", icon: "archive" },
      { label: "Chemistry Tutor", href: "/tutor", icon: "archive" },
      { label: "Brain map", href: "/brain", icon: "archive" },
      { label: "Step checker", href: "/coach", icon: "archive" },
    ],
  },
];
export const SETTINGS_ITEM: NavItem = { label: "Settings", href: "/settings", icon: "settings" };

const ALL = NAV_GROUPS.flatMap((g) => g.items);
/** The most specific menu item that matches the path, so /hq/calendar lights "Calendar", not "Overview". */
export function activeHref(path: string): string | null {
  let best: { href: string; len: number } | null = null;
  for (const it of [...ALL, SETTINGS_ITEM]) {
    const cands = [it.href, ...(it.also ?? [])];
    for (const c of cands) {
      const hit = c === "/" ? path === "/" : path === c || path.startsWith(c + "/");
      if (hit && (!best || c.length > best.len)) best = { href: it.href, len: c.length };
    }
  }
  return best?.href ?? null;
}
