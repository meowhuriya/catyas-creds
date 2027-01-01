"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

export function Ring({ pct, size = 96, stroke = 9, label, sub }: { pct: number; size?: number; stroke?: number; label: React.ReactNode; sub?: string }) {
  const r = (size - stroke) / 2; const c = 2 * Math.PI * r;
  return (
    <div className="hq-ring" style={{ width: size, height: size }}>
      <svg width={size} height={size} aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--surface-2)" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--accent)" strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - Math.min(1, Math.max(0, pct / 100)))} style={{ transition: "stroke-dashoffset .6s" }} />
      </svg>
      <div className="hq-ring-t">{label}{sub ? <small>{sub}</small> : null}</div>
    </div>
  );
}

export function Bar({ pct, cls = "" }: { pct: number; cls?: string }) {
  return <div className={"hq-bar " + cls}><span style={{ width: `${Math.min(100, Math.max(0, pct))}%` }} /></div>;
}

const TABS = [
  { href: "/hq", label: "Today", icon: "today" },
  { href: "/hq/calendar", label: "Calendar", icon: "calendar" },
  { href: "/learn", label: "Lessons", icon: "lessons" },
  { href: "/hq/academics", label: "Academics", icon: "academics" },
  { href: "/hq/labs", label: "Labs", icon: "labs" },
  { href: "/hq/marks", label: "Marks", icon: "marks" },
  { href: "/hq/coding", label: "Coding", icon: "coding" },
  { href: "/hq/growth", label: "Growth", icon: "growth" },
  { href: "/hq/transfer", label: "Transfer", icon: "transfer" },
];
/** Semester 2 section tabs: an iOS segmented row at the top of each page. The app's main sidebar holds the same links. */
export function HqTabs({ compact = false }: { compact?: boolean }) {
  const p = usePathname() ?? "";
  if (compact) return null;
  const items = TABS.map((t) => ({ ...t, on: t.href === "/hq" ? p === "/hq" : p.startsWith(t.href) }));
  return (
    <nav className="s2-seg" aria-label="Semester 2">
      {items.map((t) => <Link key={t.href} href={t.href} className={"s2-seg-i" + (t.on ? " is-on" : "")} aria-current={t.on ? "page" : undefined}>{t.label}</Link>)}
    </nav>
  );
}

export function useMounted() {
  const [m, setM] = React.useState(false);
  React.useEffect(() => setM(true), []);
  return m;
}

/** Small confirmation that appears after an action. */
export function useToast() {
  const [msg, setMsg] = React.useState<string | null>(null);
  React.useEffect(() => { if (!msg) return; const t = setTimeout(() => setMsg(null), 2200); return () => clearTimeout(t); }, [msg]);
  const node = msg ? <div className="hq-toast" role="status">{msg}</div> : null;
  return [node, setMsg] as const;
}

export function Drawer({ open, onClose, children, title }: { open: boolean; onClose: () => void; children: React.ReactNode; title: string }) {
  React.useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <>
      <div className="hq-drawer-bg" onClick={onClose} />
      <aside className="hq-drawer" role="dialog" aria-label={title}>
        <div className="hq-spread" style={{ marginBottom: 14 }}>
          <p className="hq-h2">{title}</p>
          <button className="hq-btn hq-btn-quiet" onClick={onClose} aria-label="Close">✕</button>
        </div>
        {children}
      </aside>
    </>
  );
}

/** Number input that saves on blur and accepts empty (= not entered yet). */
export function NumIn({ value, max, onSave, cls = "hq-input hq-num-in", label }: { value?: number; max?: number; onSave: (v: number | undefined) => void; cls?: string; label: string }) {
  const [v, setV] = React.useState(value === undefined ? "" : String(value));
  React.useEffect(() => { setV(value === undefined ? "" : String(value)); }, [value]);
  const save = () => {
    if (v.trim() === "") return onSave(undefined);
    const n = Number(v);
    if (Number.isNaN(n) || n < 0 || (max !== undefined && n > max)) { setV(value === undefined ? "" : String(value)); return; }
    onSave(n);
  };
  return <input className={cls} inputMode="decimal" aria-label={label} value={v} placeholder="–" onChange={(e) => setV(e.target.value)} onBlur={save} onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }} />;
}
