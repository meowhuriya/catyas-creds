"use client";

import * as React from "react";
import Link from "next/link";
import CARDS_JSON from "@/data/edc-mission-cards.json";
import { Sticker } from "@/components/brand/sticker";
import { PLAN, stOf, targetToday, useMissions } from "@/lib/missions/store";
import { todayKey } from "@/lib/notes/study";

const ORDER = (CARDS_JSON as unknown as { order: [string, string, string, number][] }).order;

/** Today page: where you are in the EDC missions plan. Hidden after the exam. */
export function MissionsTodayCard() {
  const s = useMissions();
  const [ready, setReady] = React.useState(false);
  React.useEffect(() => setReady(true), []);
  if (!ready || todayKey() > "2026-12-28") return null;
  const written = ORDER.filter(([id]) => stOf(s, id).lvl >= 2).length;
  const due = ORDER.filter(([id]) => { const st = stOf(s, id); return st.lvl >= 2 && st.due && st.due <= Date.now(); }).length;
  const next = ORDER.find(([id]) => stOf(s, id).lvl < 2);
  const tgt = targetToday();
  const plan = PLAN.find((p) => p[0] === todayKey());
  return (
    <Link href="/missions" className="block rounded-3xl border border-border bg-card p-5 transition hover:shadow-md">
      <div className="flex items-start gap-4">
        <Sticker name="wizard" size={56} tilt={-6} />
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="text-lg font-semibold">EDC missions</p>
            <p className="text-sm text-muted-foreground">{written} / 49 written{tgt ? ` · today's goal ${tgt}` : ""}{due ? ` · ${due} review${due > 1 ? "s" : ""} due` : ""}</p>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(100, (written / Math.max(1, tgt || 49)) * 100)}%` }} /></div>
          {plan && <p className="text-sm text-muted-foreground">{plan[2]}</p>}
          {next && <p className="text-sm"><span className="font-semibold">Next:</span> {next[1]} · {next[2]} <span className="text-muted-foreground">(about {next[3]} min)</span></p>}
        </div>
      </div>
    </Link>
  );
}
