"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronLeft, ChevronRight, PanelLeftClose } from "lucide-react";
import { cn } from "@/lib/utils";
import { LogoMark, Wordmark } from "@/components/brand/logo";
import { AppIcon } from "@/components/brand/app-icons";
import { NAV_GROUPS, SETTINGS_ITEM, activeHref, type NavItem } from "@/components/shell/nav-config";
import { PixelAvatar } from "@/components/avatar/pixel-avatar";
import { useMyAvatar } from "@/lib/avatar/store";
import { useDisplayName } from "@/lib/profile/store";

interface SidebarProps {
  collapsed: boolean;
  onToggle: () => void;
  onHide?: () => void;
}

const FOLD_KEY = "vc_nav_folds_v1";

/** The app's one sidebar: frosted, iOS Settings-style icon tiles, grouped sections; Semester 2 and Archive fold away. */
export function Sidebar({ collapsed, onToggle, onHide }: SidebarProps) {
  const pathname = usePathname() ?? "/";
  const active = activeHref(pathname);
  const { config: myAvatar } = useMyAvatar();
  const myName = useDisplayName();
  const [folds, setFolds] = React.useState<Record<string, boolean>>({});
  React.useEffect(() => {
    try { setFolds(JSON.parse(localStorage.getItem(FOLD_KEY) || "{}")); } catch { /* private mode */ }
  }, []);
  const isOpen = (key: string, start: boolean, items: NavItem[]) => items.some((i) => i.href === active) || (folds[key] ?? start);
  const toggle = (key: string, now: boolean) => {
    const next = { ...folds, [key]: !now };
    setFolds(next);
    try { localStorage.setItem(FOLD_KEY, JSON.stringify(next)); } catch { /* private mode */ }
  };

  const renderItem = (item: NavItem) => {
    const on = item.href === active;
    return (
      <Link
        key={item.href + item.label}
        href={item.href}
        data-active={on ? "true" : "false"}
        title={collapsed ? item.label : undefined}
        aria-current={on ? "page" : undefined}
        className={cn("vc-nav-i", on && "is-on", collapsed && "is-c")}
      >
        <AppIcon name={item.icon} size={26} />
        {!collapsed && <span className="truncate">{item.label}</span>}
      </Link>
    );
  };

  return (
    <aside className={cn("vc-side relative hidden md:flex flex-col select-none shrink-0 h-[calc(100vh-32px)] sticky top-4 overflow-hidden", collapsed ? "w-[72px]" : "w-[240px]")}>
      <div className={cn("flex h-16 items-center px-4", collapsed ? "justify-center" : "justify-between")}>
        <Link href="/" className="flex items-center gap-2.5 focus:outline-none" title="Valeria's Creds">
          <LogoMark size={collapsed ? 34 : 32} />
          {!collapsed && <Wordmark size="sm" />}
        </Link>
        {!collapsed && (
          <span className="flex items-center">
            <button onClick={onToggle} title="Make it narrow" aria-label="Collapse sidebar" className="vc-side-btn"><ChevronLeft className="h-4 w-4" /></button>
            {onHide && <button onClick={onHide} title="Hide sidebar  ⌘B" aria-label="Hide sidebar" className="vc-side-btn"><PanelLeftClose className="h-4 w-4" /></button>}
          </span>
        )}
      </div>

      <nav className="relative flex-1 min-h-0 overflow-y-auto px-3 pb-3 pt-1" aria-label="Main">
        {NAV_GROUPS.map((g) => {
          const open = !g.foldable || collapsed || isOpen(g.key, g.startOpen?.(pathname) ?? true, g.items);
          return (
            <div key={g.key} className="vc-nav-g">
              {g.title ? (collapsed ? <div className="vc-nav-sep" /> : g.foldable ? (
                <button type="button" className="vc-nav-h" onClick={() => toggle(g.key, open)} aria-expanded={open}>
                  <span>{g.title}</span><ChevronRight className={cn("h-3.5 w-3.5 transition-transform", open && "rotate-90")} />
                </button>
              ) : <p className="vc-nav-h">{g.title}</p>) : null}
              {open ? <div className="vc-nav-list">{g.items.map(renderItem)}</div> : null}
            </div>
          );
        })}
      </nav>

      <div className="shrink-0 p-3 space-y-1">
        <Link href="/avatar" className={cn("vc-me", pathname === "/avatar" && "is-on", collapsed && "is-c")} title={collapsed ? "My avatar" : undefined}>
          <PixelAvatar config={myAvatar} crop="face" />
          {!collapsed && <span className="min-w-0"><b className="truncate">{myName}</b><small>{myAvatar ? "Edit my avatar" : "Make your avatar"}</small></span>}
        </Link>
        {renderItem(SETTINGS_ITEM)}
        {collapsed && <button onClick={onToggle} title="Expand sidebar" aria-label="Expand sidebar" className="vc-side-btn w-full justify-center flex"><ChevronRight className="h-4 w-4" /></button>}
      </div>
    </aside>
  );
}
