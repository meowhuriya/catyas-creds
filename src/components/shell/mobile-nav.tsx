"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Target,
  Timer,
  LayoutDashboard,
  Clock,
  BookOpen,
  Calendar,
  GraduationCap,
  Menu,
  FileText,
  Award,
  Settings,
  X,
  ClipboardCheck,
  NotebookPen,
  Moon,
  Megaphone,
  Layers,
  BookOpenCheck as LessonsIcon,
  Swords as MissionsIcon,
  FlaskConical as TutorIcon,
  ListChecks as TrackerIcon,
  Network as BrainMapIcon,
  ListChecks as CheckerIcon,
  CalendarRange as Sem2Icon,
} from "lucide-react";
import { cn } from "@/lib/utils";

export function MobileTabBar() {
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = React.useState(false);

  const mainTabs = [
    { label: "Today", href: "/", icon: LayoutDashboard },
    { label: "Courses", href: "/notes", icon: NotebookPen },
    { label: "Exams", href: "/prep", icon: Target },
    { label: "PPS", href: "/pps", icon: LessonsIcon },
    { label: "Focus", href: "/focus", icon: Timer },
  ];

  const moreItems = [
    { label: "Semester 2", href: "/hq", icon: Sem2Icon },
    { label: "Sem 2 lessons", href: "/learn", icon: LessonsIcon },
    { label: "Assignments", href: "/assignments", icon: ClipboardCheck },
    { label: "Namaz & Quran", href: "/deen", icon: Moon },
    { label: "Class board", href: "/class", icon: Megaphone },
    { label: "Grades, transcript & degree", href: "/grades", icon: GraduationCap },
    { label: "Certificates", href: "/certificates", icon: Award },
    { label: "Calendar", href: "/planner", icon: Calendar },
    { label: "Settings", href: "/settings", icon: Settings },
    { label: "Missions", href: "/missions", icon: MissionsIcon },
    { label: "Chemistry Tutor", href: "/tutor", icon: TutorIcon },
    { label: "Lessons (earlier)", href: "/lessons", icon: LessonsIcon },
    { label: "Question tracker", href: "/tracker", icon: TrackerIcon },
    { label: "Flashcards", href: "/cards", icon: Layers },
    { label: "Brain map", href: "/brain", icon: BrainMapIcon },
    { label: "Step checker", href: "/coach", icon: CheckerIcon },
  ];

  return (
    <>
      {/* "More" Drawer for mobile */}
      {moreOpen && (
        <div className="fixed inset-0 z-50 md:hidden bg-black/50 backdrop-blur-sm animate-in fade-in-0">
          <div className="fixed inset-x-0 bottom-16 rounded-t-[14px] border-t border-[#E4D9C0] dark:border-[#3D2D31] bg-[#FBF6EC] dark:bg-[#221A1C] p-4 shadow-dialog">
            <div className="flex items-center justify-between pb-3 border-b border-[#E4D9C0] dark:border-[#3D2D31] mb-3">
              <span className="font-serif text-sm font-semibold text-[#14161F] dark:text-[#F6EBD3]">
                More
              </span>
              <button
                onClick={() => setMoreOpen(false)}
                className="rounded-[6px] p-1 text-[#4B5160] dark:text-[#D1C7B7] hover:bg-black/5 dark:hover:bg-white/5"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-1">
              {moreItems.map((item) => {
                const Icon = item.icon;
                const isActive = pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMoreOpen(false)}
                    className={cn(
                      "flex items-center gap-3 rounded-[6px] px-3 py-2 text-sm font-medium transition-colors",
                      isActive
                        ? "bg-[#C93A55]/10 text-[#C93A55] dark:text-[#F48FA0] font-semibold"
                        : "text-[#4B5160] dark:text-[#D1C7B7] hover:bg-black/5 dark:hover:bg-white/5 hover:text-[#14161F] dark:hover:text-[#F6EBD3]"
                    )}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Persistent Bottom Bar on Mobile */}
      <nav className="fixed inset-x-0 bottom-0 z-40 flex h-16 items-center justify-around border-t border-[#E4D9C0] dark:border-[#3D2D31] bg-[#FBF6EC] dark:bg-[#221A1C] px-2 shadow-lg md:hidden select-none">
        {mainTabs.map((tab) => {
          const Icon = tab.icon;
          const isActive =
            tab.href === "/" ? pathname === "/" : pathname.startsWith(tab.href);

          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={cn(
                "flex flex-col items-center justify-center gap-1 rounded-[6px] py-1 px-3 text-[11px] font-medium transition-colors",
                isActive
                  ? "text-[#C93A55] dark:text-[#F48FA0] font-semibold"
                  : "text-[#4B5160] dark:text-[#D1C7B7] hover:text-[#14161F] dark:hover:text-[#F6EBD3]"
              )}
            >
              <Icon className="h-5 w-5" />
              <span>{tab.label}</span>
            </Link>
          );
        })}

        {/* More button */}
        <button
          onClick={() => setMoreOpen(!moreOpen)}
          className={cn(
            "flex flex-col items-center justify-center gap-1 rounded-[6px] py-1 px-3 text-[11px] font-medium transition-colors text-[#4B5160] dark:text-[#D1C7B7] hover:text-[#14161F] dark:hover:text-[#F6EBD3]",
            moreOpen && "text-[#C93A55] dark:text-[#F48FA0] font-semibold"
          )}
        >
          <Menu className="h-5 w-5" />
          <span>More</span>
        </button>
      </nav>
    </>
  );
}
