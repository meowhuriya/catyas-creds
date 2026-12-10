import Link from "next/link";
import { cn } from "@/lib/utils";

export const OWNER = "Sayeeda Huriya Fatima";
export const OWNER_SHORT = "Huriya";
export const COPYRIGHT_YEAR = "2026";
export const OWNERSHIP_STATEMENT = `Valeria's Creds, including its design, source code, rank badges, orb artwork, text and features, is an original work created and owned by ${OWNER}. All rights reserved. No part of it may be copied, reproduced, redistributed, sold or used to create derivative works without her prior written permission.`;

/** Tiny line at the bottom of the sidebar. */
export function OwnerNote() {
  return (
    <p className="px-3 pt-2 text-[10px] leading-snug text-[var(--color-ink-muted)]/70" title={OWNERSHIP_STATEMENT}>
      © {COPYRIGHT_YEAR} {OWNER}
      <br />
      All rights reserved.
    </p>
  );
}

/** Footer used at the bottom of every page, the class board and the sign-in page. */
export function OwnershipFooter({ className, tone = "default" }: { className?: string; tone?: "default" | "light" }) {
  return (
    <footer className={cn("mx-auto max-w-3xl px-4 py-6 text-center text-[11px] leading-relaxed", tone === "light" ? "text-white/55" : "text-app-ink-muted", className)}>
      <p className={cn("font-semibold", tone === "light" ? "text-white/75" : "text-app-ink")}>
        Valeria&apos;s Creds · © {COPYRIGHT_YEAR} {OWNER}. All rights reserved.
      </p>
      <p className="mt-1">{OWNERSHIP_STATEMENT}</p>
      <p className="mt-1">
        <Link href="/legal" className="underline underline-offset-2">Ownership &amp; terms</Link>
      </p>
    </footer>
  );
}
