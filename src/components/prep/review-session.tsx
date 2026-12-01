"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { Check, Clock, X } from "lucide-react";
import { useNoteTopics } from "@/lib/notes/study";
import { QEntry } from "@/lib/notes/questions";
import { MISS_LABEL, MissWhy, RATING_HINT, RATING_LABEL, Rating, preview } from "@/lib/notes/srs";
import { cn } from "@/lib/utils";

const TONE: Record<Rating, string> = {
  1: "bg-red-500 hover:bg-red-600",
  2: "bg-amber-500 hover:bg-amber-600",
  3: "bg-emerald-500 hover:bg-emerald-600",
  4: "bg-sky-500 hover:bg-sky-600",
};

/**
 * Quick active recall: read the question, answer it in your head or on paper, then rate how well you knew it.
 * Ratings drive the spaced-repetition schedule; a wrong answer asks (optionally) why, for the mistake notebook.
 * Keys: 1-4 to rate, then 1-5 for the reason or Enter to skip.
 */
export function ReviewSession({ title, queue, repeats, onClose }: { title: string; queue: QEntry[]; repeats?: Map<string, number>; onClose: () => void }) {
  const nt = useNoteTopics();
  const [list, setList] = React.useState(queue);
  const [i, setI] = React.useState(0);
  const [asking, setAsking] = React.useState<{ e: QEntry; g: Rating } | null>(null);
  const [log, setLog] = React.useState<{ key: string; g: Rating; why?: MissWhy }[]>([]);
  const [started, setStarted] = React.useState(Date.now());
  const [now, setNow] = React.useState(Date.now());
  React.useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const cur = list[i];
  // read the live item so the preview uses the newest schedule
  const live = cur ? (nt.topics[cur.noteId] ?? []).find((x) => x.id === cur.itemId) ?? cur.item : undefined;
  const done = i >= list.length;
  const secs = Math.floor((now - started) / 1000);
  const target = Math.max(60, (live?.marks ?? 2) * 90);

  const finish = (e: QEntry, g: Rating, why?: MissWhy) => {
    nt.rate(e.noteId, e.itemId, g, why);
    setLog((l) => [...l, { key: e.key, g, why }]);
    setAsking(null);
    setI((x) => x + 1);
    setStarted(Date.now());
  };
  const rate = (g: Rating) => {
    if (!cur || asking) return;
    if (g <= 2) setAsking({ e: cur, g });
    else finish(cur, g);
  };

  const whys = Object.keys(MISS_LABEL) as MissWhy[];
  React.useEffect(() => {
    const k = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") return onClose();
      const n = Number(ev.key);
      if (asking) {
        if (ev.key === "Enter") finish(asking.e, asking.g);
        else if (n >= 1 && n <= whys.length) finish(asking.e, asking.g, whys[n - 1]);
        return;
      }
      if (n >= 1 && n <= 4) rate(n as Rating);
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  });

  const again = log.filter((x) => x.g === 1).map((x) => x.key);
  const counts = ([1, 2, 3, 4] as Rating[]).map((g) => log.filter((x) => x.g === g).length);
  const pv = live ? preview(live.srs) : null;

  return createPortal(
    <div className="fixed inset-0 z-[300] flex flex-col bg-app-bg/95 backdrop-blur-sm">
      <div className="mx-auto flex w-full max-w-2xl items-center gap-3 px-4 pt-4">
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-medium text-app-ink-muted">{title}</p>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-app-surface-muted">
            <div className="h-full rounded-full bg-app-accent transition-all" style={{ width: `${(Math.min(i, list.length) / Math.max(1, list.length)) * 100}%` }} />
          </div>
        </div>
        <span className="text-xs tabular-nums text-app-ink-muted">{Math.min(i + 1, list.length)}/{list.length}</span>
        <button onClick={onClose} aria-label="Close" className="rounded-full p-2 text-app-ink-muted hover:bg-app-surface-muted"><X className="h-5 w-5" /></button>
      </div>

      <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-4 py-6">
        {!done && cur && live ? (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium text-app-ink-muted">
              {cur.chapter && <span className="rounded-full bg-app-surface-muted px-2 py-0.5">{cur.chapter}</span>}
              {!!live.marks && <span className="rounded-full bg-app-surface-muted px-2 py-0.5">{live.marks} marks</span>}
              {(repeats?.get(cur.key) ?? 0) > 1 && <span className="rounded-full bg-rose-500/10 px-2 py-0.5 font-semibold text-rose-600">Repeats ×{repeats!.get(cur.key)}</span>}
              {live.srs ? <span>Reviewed {live.srs.reps}×</span> : <span className="text-[var(--color-accent)]">New</span>}
              <span className={cn("ml-auto inline-flex items-center gap-1 tabular-nums", secs > target && "text-amber-600")}><Clock className="h-3 w-3" />{Math.floor(secs / 60)}:{String(secs % 60).padStart(2, "0")} / ~{Math.round(target / 60)} min</span>
            </div>
            <p className="font-display text-2xl leading-snug text-app-ink md:text-[28px]">{live.text}</p>
            <p className="text-xs text-app-ink-muted">Answer it in your head or on paper first, the way you&apos;d write it in the exam. Then be honest:</p>

            {asking ? (
              <div className="space-y-2 rounded-2xl border border-app-border bg-app-surface p-4">
                <p className="text-sm font-semibold text-app-ink">What went wrong? <span className="font-normal text-app-ink-muted">(optional, helps spot patterns)</span></p>
                <div className="flex flex-wrap gap-2">
                  {whys.map((w, k) => (
                    <button key={w} onClick={() => finish(asking.e, asking.g, w)} className="rounded-full border border-app-border px-3 py-1.5 text-xs font-medium text-app-ink hover:border-app-accent">
                      <span className="mr-1 text-app-ink-muted">{k + 1}</span>{MISS_LABEL[w]}
                    </button>
                  ))}
                  <button onClick={() => finish(asking.e, asking.g)} className="px-2 text-xs text-app-ink-muted hover:text-app-ink">Skip ↵</button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {([1, 2, 3, 4] as Rating[]).map((g) => (
                  <button key={g} onClick={() => rate(g)} className={cn("rounded-2xl px-3 py-3 text-left text-white shadow-sm transition-transform active:scale-95", TONE[g])}>
                    <span className="flex items-baseline justify-between"><b className="text-sm">{RATING_LABEL[g]}</b><span className="text-[11px] opacity-80">{g}</span></span>
                    <span className="block text-[11px] opacity-90">{RATING_HINT[g]}</span>
                    {pv && <span className="mt-1 block text-[10px] uppercase tracking-wide opacity-75">next: {pv[g]}</span>}
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-5 text-center">
            <Check className="mx-auto h-10 w-10 text-emerald-500" />
            <h2 className="font-display text-3xl text-app-ink">{list.length ? "Review done" : "Nothing to review"}</h2>
            {log.length > 0 && (
              <div className="mx-auto grid max-w-md grid-cols-4 gap-2">
                {([1, 2, 3, 4] as Rating[]).map((g, k) => (
                  <div key={g} className="rounded-2xl bg-app-surface p-3">
                    <p className="font-display text-2xl text-app-ink">{counts[k]}</p>
                    <p className="text-[11px] text-app-ink-muted">{RATING_LABEL[g]}</p>
                  </div>
                ))}
              </div>
            )}
            <p className="text-sm text-app-ink-muted">Good and Easy ones count as mastered and come back later, just before you&apos;d forget them. Again ones come back within the hour.</p>
            <div className="flex flex-wrap justify-center gap-2">
              {again.length > 0 && (
                <button onClick={() => { setList(list.filter((e) => again.includes(e.key))); setI(0); setLog([]); setStarted(Date.now()); }} className="rounded-full bg-app-accent px-4 py-2 text-sm font-semibold text-white">
                  Go over the {again.length} I missed
                </button>
              )}
              <button onClick={onClose} className="rounded-full border border-app-border px-4 py-2 text-sm font-medium text-app-ink">Close</button>
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}
