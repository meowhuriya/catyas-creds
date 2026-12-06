"use client";

import * as React from "react";
import Link from "next/link";
import { BookOpen, ChevronRight } from "lucide-react";
import { Orb } from "@/components/deen/orb";
import { DeenDay, PRAYERS, isButterfly, prayedCount, updateDeenDay, useDeenDays } from "@/lib/deen/store";
import { todayKey } from "@/lib/notes/study";
import { SoundEngine } from "@/lib/sound-engine";
import { cn } from "@/lib/utils";

/** Today's five orbs + the butterfly, tappable right from the home page. */
export function DeenStrip() {
  const today = todayKey();
  const d: DeenDay = useDeenDays()[today] ?? { prayers: {} };
  const n = prayedCount(d);
  const toggle = (id: (typeof PRAYERS)[number]["id"]) => {
    const on = !d.prayers[id];
    updateDeenDay(today, (x) => ({ ...x, prayers: { ...x.prayers, [id]: on } }));
    if (on) SoundEngine.getInstance().playBloom();
  };
  return (
    <section className="flex flex-wrap items-center gap-4 rounded-2xl px-4 py-3 text-white" style={{ background: "radial-gradient(ellipse at 20% 0%, #2a2160 0%, #120f2b 55%, #07060f 100%)" }}>
      <div className="flex items-center gap-2.5">
        {PRAYERS.map((p) => (
          <button key={p.id} onClick={() => toggle(p.id)} title={`${p.name}${d.prayers[p.id] ? " ✓" : ""}`} className="flex flex-col items-center gap-0.5 transition-transform hover:scale-105 active:scale-95">
            <Orb kind={p.id} size={40} lit={!!d.prayers[p.id]} />
            <span className={cn("text-[10px] font-medium", d.prayers[p.id] ? "text-white/85" : "text-white/40")}>{p.name}</span>
          </button>
        ))}
        <span className="mx-1 h-8 w-px bg-white/15" />
        <span className="flex flex-col items-center gap-0.5">
          <Orb kind="butterfly" size={46} lit={isButterfly(d)} float />
          <span className="flex items-center gap-0.5 text-[10px] text-white/50">{d.quran && <BookOpen className="h-2.5 w-2.5 text-emerald-300" />}Quran</span>
        </span>
      </div>
      <Link href="/deen" className="ml-auto flex items-center gap-1 text-xs font-medium text-white/75 hover:text-white">
        {isButterfly(d) ? "Perfect day ✨" : `${n}/5 today`} <ChevronRight className="h-3.5 w-3.5" />
      </Link>
    </section>
  );
}
