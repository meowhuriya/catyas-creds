"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import { AppIcon, type AppIconName } from "@/components/brand/app-icons";
import { NAV_GROUPS, SETTINGS_ITEM, activeHref } from "@/components/shell/nav-config";

const TABS: { label: string; href: string; icon: AppIconName }[] = [
  { label: "Today", href: "/", icon: "today" },
  { label: "Sem 2", href: "/hq", icon: "sem2" },
  { label: "Lessons", href: "/learn", icon: "lessons" },
  { label: "Focus", href: "/focus", icon: "focus" },
];

/** Phone tab bar (frosted, iOS style) and a "More" sheet with the full grouped menu. */
export function MobileTabBar() {
  const pathname = usePathname() ?? "/";
  const active = activeHref(pathname);
  const [moreOpen, setMoreOpen] = React.useState(false);
  React.useEffect(() => setMoreOpen(false), [pathname]);
  const tabOn = (href: string) => (href === "/" ? pathname === "/" : href === "/hq" ? pathname.startsWith("/hq") : pathname.startsWith(href));

  return (
    <>
      {moreOpen && (
        <div className="vc-sheet-bg md:hidden" onClick={() => setMoreOpen(false)}>
          <div className="vc-sheet" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Menu">
            <div className="vc-sheet-grab" />
            <div className="flex items-center justify-between pb-2">
              <span className="vc-sheet-t">Menu</span>
              <button onClick={() => setMoreOpen(false)} className="vc-sheet-x" aria-label="Close"><X className="h-4 w-4" /></button>
            </div>
            {[...NAV_GROUPS, { key: "set", title: null, items: [SETTINGS_ITEM] }].map((g) => (
              <div key={g.key} className="vc-sheet-g">
                {g.title ? <p className="vc-sheet-h">{g.title}</p> : null}
                <div className="vc-sheet-list">
                  {g.items.map((it) => (
                    <Link key={it.href + it.label} href={it.href} className={cn("vc-sheet-i", it.href === active && "is-on")}>
                      <AppIcon name={it.icon} size={30} /><span>{it.label}</span>
                    </Link>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
      <nav className="vc-tabbar md:hidden select-none" aria-label="Main">
        {TABS.map((t) => (
          <Link key={t.href} href={t.href} className={cn("vc-tab", tabOn(t.href) && "is-on")}>
            <AppIcon name={t.icon} size={26} /><span>{t.label}</span>
          </Link>
        ))}
        <button onClick={() => setMoreOpen((o) => !o)} className={cn("vc-tab", moreOpen && "is-on")} aria-expanded={moreOpen}>
          <AppIcon name="more" size={26} /><span>More</span>
        </button>
      </nav>
    </>
  );
}
