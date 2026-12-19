"use client";

import * as React from "react";
import { Brain, RotateCcw } from "lucide-react";
import { Rich } from "@/components/lessons/rich";
import type { Lesson } from "@/lib/lessons/store";

type Card = { kind: string; front: string; back: string };

const BLANK = "_____";

/** Hide the bold parts of a rule so it becomes a fill-the-gap card. */
function cloze(s: string): string | null {
  return /\*\*(.+?)\*\*/.test(s) ? s.replace(/\*\*(.+?)\*\*/g, `**${BLANK}**`) : null;
}

export function recallCards(l: Lesson): Card[] {
  const out: Card[] = [];
  const r = l.recipe;
  if (r) {
    r.rules.forEach(([t]) => {
      const f = cloze(t);
      if (f) out.push({ kind: "Rule", front: f, back: t });
    });
    r.steps.forEach(([t], i) =>
      out.push({
        kind: `Order · step ${i + 1} of ${r.steps.length}`,
        front: i === 0 ? "What is the very first step?" : `You just did: ${r.steps[i - 1][0]}\n\nWhat comes next?`,
        back: t,
      })
    );
  }
  l.formulas.forEach(([f, w]) => {
    const k = f.indexOf("=");
    if (k > 0 && k < f.length - 2) out.push({ kind: "Formula", front: `${f.slice(0, k + 1)} ${BLANK}`, back: f });
    else if (w) out.push({ kind: "Why", front: `${f}\n\nWhy is this true?`, back: w });
  });
  return out;
}

export function QuickRecall({ lesson, className }: { lesson: Lesson; className?: string }) {
  const cards = React.useMemo(() => recallCards(lesson), [lesson]);
  const [open, setOpen] = React.useState(false);
  const [queue, setQueue] = React.useState<number[]>([]);
  const [flip, setFlip] = React.useState(false);
  const [again, setAgain] = React.useState(0);

  const start = () => { setQueue(cards.map((_, i) => i)); setFlip(false); setAgain(0); setOpen(true); };
  if (!cards.length) return null;

  const cur = queue.length ? cards[queue[0]] : null;
  const got = () => { setQueue((q) => q.slice(1)); setFlip(false); };
  const miss = () => { setQueue((q) => [...q.slice(1), q[0]]); setAgain((n) => n + 1); setFlip(false); };

  return (
    <section id="recall" className={`rd-card scroll-mt-28 space-y-4 p-5 sm:p-7 ${className ?? ""}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Brain className="rd-accent h-5 w-5" />
          <p role="heading" aria-level={2} className="rd-h">Quick recall</p>
        </div>
        <span className="rd-muted text-[0.9em]">{cards.length} cards · rules, order and formulas</span>
      </div>

      {!open ? (
        <div className="space-y-3">
          <p className="rd-muted">Close the lesson in your head. Each card hides one rule, one step or one formula: say it out loud, then flip.</p>
          <button onClick={start} className="rd-primary">Start recall</button>
        </div>
      ) : cur ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between text-[0.85em]">
            <span className="rd-accent font-semibold">{cur.kind}</span>
            <span className="rd-muted tabular-nums">{cards.length - queue.length} / {cards.length} done</span>
          </div>
          <div className="rd-track h-1.5 overflow-hidden rounded-full"><div className="h-full rounded-full bg-current opacity-60" style={{ width: `${((cards.length - queue.length) / cards.length) * 100}%` }} /></div>
          <div className="rd-soft min-h-[8rem] p-5">
            <Rich text={cur.front} />
            {flip && (
              <div className="rd-rule-top mt-4 pt-4">
                <p className="rd-label mb-1">Answer</p>
                <Rich text={cur.back} />
              </div>
            )}
          </div>
          {!flip ? (
            <button onClick={() => setFlip(true)} className="rd-primary">Show answer</button>
          ) : (
            <div className="flex flex-wrap gap-2">
              <button onClick={miss} className="rd-ghost">Again (comes back)</button>
              <button onClick={got} className="rd-primary">Got it</button>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          <p className="font-semibold">All {cards.length} recalled ✓</p>
          <p className="rd-muted">{again ? `${again} card${again === 1 ? "" : "s"} needed a second try. Do one more round before the questions.` : "Clean round. Go straight to the questions."}</p>
          <button onClick={start} className="rd-ghost inline-flex items-center gap-1.5"><RotateCcw className="h-4 w-4" /> Go again</button>
        </div>
      )}
    </section>
  );
}
