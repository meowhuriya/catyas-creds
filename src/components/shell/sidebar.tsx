"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { PanelLeftClose } from "lucide-react";
import {
  Target,
  Timer,
  LayoutDashboard,
  Clock,
  BookOpen,
  Calendar,
  GraduationCap,
  FileText,
  Award,
  Trophy,
  Settings,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  ClipboardList,
  NotebookPen,
  Medal,
  Moon,
  Megaphone,
  Layers,
  BookOpenCheck as LessonsIcon,
  CalendarRange as Sem2Icon,
  Swords as MissionsIcon,
  FlaskConical as TutorIcon,
  ListChecks as TrackerIcon,
  Network as BrainMapIcon,
  ListChecks as CheckerIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { LogoMark, Wordmark } from "@/components/brand/logo";
import { OwnerNote } from "@/components/brand/ownership";

interface SidebarProps {
  collapsed: boolean;
  onToggle: () => void;
  onHide?: () => void;
}

type NavItem = { label: string; href: string; icon: React.ElementType };
type NavGroup = { title: string | null; items: NavItem[] };

const NAV_GROUPS: NavGroup[] = [
  {
    title: null,
    items: [
      { label: "Today", href: "/", icon: LayoutDashboard },
      { label: "Semester 2", href: "/hq", icon: Sem2Icon },
      { label: "Sem 2 lessons", href: "/learn", icon: LessonsIcon },
      { label: "PPS course", href: "/pps", icon: LessonsIcon },
      { label: "Focus", href: "/focus", icon: Timer },
      { label: "Courses", href: "/notes", icon: NotebookPen },
      { label: "Exams", href: "/prep", icon: Target },
      { label: "Assignments", href: "/assignments", icon: ClipboardList },
      { label: "Grades & GPA", href: "/grades", icon: GraduationCap },
      { label: "Namaz & Quran", href: "/deen", icon: Moon },
      { label: "Class board", href: "/class", icon: Megaphone },
    ],
  },
  {
    title: "More",
    items: [
      { label: "Calendar", href: "/planner", icon: Calendar },
      { label: "Leaderboard", href: "/leaderboard", icon: Trophy },
      { label: "Certificates", href: "/certificates", icon: Medal },
      { label: "Lessons (earlier)", href: "/lessons", icon: LessonsIcon },
      { label: "Missions", href: "/missions", icon: MissionsIcon },
      { label: "Question tracker", href: "/tracker", icon: TrackerIcon },
      { label: "Chemistry Tutor", href: "/tutor", icon: TutorIcon },
      { label: "Flashcards", href: "/cards", icon: Layers },
      { label: "Brain map", href: "/brain", icon: BrainMapIcon },
      { label: "Step checker", href: "/coach", icon: CheckerIcon },
    ],
  },
];

/** Grades also covers the transcript and degree pages. */
const ALSO_ACTIVE: Record<string, string[]> = { "/grades": ["/transcript", "/degree"], "/prep": ["/prep", "/notes/exam"], "/notes": ["/notes", "/courses"] };

const SETTINGS: NavItem = { label: "Settings", href: "/settings", icon: Settings };

export function Sidebar({ collapsed, onToggle, onHide }: SidebarProps) {
  const pathname = usePathname();
  const inMore = NAV_GROUPS[1].items.some((i) => pathname.startsWith(i.href) || (ALSO_ACTIVE[i.href] ?? []).some((p) => pathname.startsWith(p)));
  const [moreOpen, setMoreOpen] = React.useState(false);
  const showMore = moreOpen || inMore;

  // A single highlight pill glides to the active page instead of jumping.
  const navRef = React.useRef<HTMLElement>(null);
  const [pill, setPill] = React.useState<{ y: number; x: number; w: number; h: number } | null>(null);
  React.useLayoutEffect(() => {
    const place = () => {
      const nav = navRef.current;
      const el = nav?.querySelector<HTMLElement>('a[data-active="true"]');
      if (!nav || !el) return setPill(null);
      const n = nav.getBoundingClientRect();
      const r = el.getBoundingClientRect();
      setPill({ y: r.top - n.top + nav.scrollTop, x: r.left - n.left, w: r.width, h: r.height });
    };
    place();
    const t = window.setTimeout(place, 220); // after the "More" group opens
    window.addEventListener("resize", place);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("resize", place);
    };
  }, [pathname, collapsed, showMore]);

  const renderItem = (item: NavItem) => {
    const Icon = item.icon;
    const isActive = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href) || (ALSO_ACTIVE[item.href] ?? []).some((p) => pathname.startsWith(p));
    return (
      <Link
        key={item.href}
        href={item.href}
        data-active={isActive ? "true" : "false"}
        title={collapsed ? item.label : undefined}
        aria-current={isActive ? "page" : undefined}
        className={cn(
          "pro-nav group flex h-9 items-center gap-3 rounded-lg px-3 text-[13.5px] font-medium transition-colors",
          isActive ? "is-active text-[var(--color-ink)]" : "text-[var(--color-ink-muted)] hover:bg-[var(--wash)] hover:text-[var(--color-ink)]",
          collapsed && "justify-center px-0"
        )}
      >
        <Icon className={cn("h-[17px] w-[17px] shrink-0", isActive ? "text-[var(--color-accent)]" : "text-[var(--color-ink-muted)] group-hover:text-[var(--color-ink)]")} strokeWidth={1.75} />
        {!collapsed && <span className="truncate">{item.label}</span>}
      </Link>
    );
  };

  return (
    <aside
      className={cn(
        "relative hidden md:flex flex-col transition-[width] duration-200 select-none shrink-0 h-[calc(100vh-32px)] sticky top-4 overflow-hidden",
        collapsed ? "w-[68px]" : "w-[232px]"
      )}
    >
      <div className={cn("flex h-16 items-center px-4", collapsed ? "justify-center" : "justify-between")}>
        <Link href="/" className="flex items-center gap-2.5 focus:outline-none" title="Valeria's Creds">
          <LogoMark size={collapsed ? 32 : 30} />
          {!collapsed && <Wordmark size="sm" />}
        </Link>
        {!collapsed && (
          <span className="flex items-center">
            <button
              onClick={onToggle}
              title="Make it narrow"
              aria-label="Collapse sidebar"
              className="rounded-lg p-1.5 text-[var(--color-ink-muted)] hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-ink)]"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            {onHide && (
              <button
                onClick={onHide}
                title="Hide sidebar  ⌘B"
                aria-label="Hide sidebar"
                className="rounded-lg p-1.5 text-[var(--color-ink-muted)] hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-ink)]"
              >
                <PanelLeftClose className="h-4 w-4" />
              </button>
            )}
          </span>
        )}
      </div>

      <nav ref={navRef} className="relative flex-1 min-h-0 overflow-y-auto px-3 pb-3 pt-3 space-y-6" aria-label="Main">
        {pill && <span aria-hidden className="vc-nav-pill" style={{ transform: `translate(${pill.x}px, ${pill.y}px)`, width: pill.w, height: pill.h, top: 0, right: "auto" }} />}
        {NAV_GROUPS.map((group, i) => (
          <div key={group.title ?? i} className="space-y-0.5">
            {group.title &&
              (collapsed ? (
                <div className="mx-3 mb-2 border-t border-app-border/70" />
              ) : (
                <button type="button" onClick={() => setMoreOpen((o) => !o)} aria-expanded={showMore} className="flex w-full items-center gap-2 px-3 pb-1.5 text-left">
                  <span className="font-sans text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--color-ink-muted)]/60">
                    {group.title}
                  </span>
                  <span className="h-px flex-1 bg-gradient-to-r from-[rgba(60,40,110,0.16)] to-transparent" />
                  <ChevronRight className={cn("h-3.5 w-3.5 text-[var(--color-ink-muted)]/60 transition-transform", showMore && "rotate-90")} />
                </button>
              ))}
            {(!group.title || collapsed || showMore) && group.items.map(renderItem)}
          </div>
        ))}
      </nav>

            <div className="shrink-0 p-3 space-y-1">
        {renderItem(SETTINGS)}
        {!collapsed && <OwnerNote />}
        {collapsed && (
          <button
            onClick={onToggle}
            title="Expand sidebar"
            aria-label="Expand sidebar"
            className="flex w-full justify-center rounded-lg p-2 text-[var(--color-ink-muted)] hover:bg-[var(--color-surface-muted)]"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        )}
      </div>
    </aside>
  );
}
