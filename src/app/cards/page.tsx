"use client";

import * as React from "react";
import { Layers, RotateCcw, Sparkles, Target } from "lucide-react";
import { cn } from "@/lib/utils";
import { todayKey } from "@/lib/notes/study";
import { Rating, RATING_LABEL, preview } from "@/lib/notes/srs";
import { FINALS } from "@/lib/focus/finals-plan";
import { CARDS, Card, SUBJECT_NAME, SUBJECT_ORDER, isUnlocked, lessonCards, rateCard, subjectStats, tonightQueue, useCardStore } from "@/lib/cards/store";
import { useLessonStore } from "@/lib/lessons/store";
import { Rich } from "@/components/lessons/rich";

type Mode = "tonight" | "cram" | "browse" | "steps" | "lessons";
const COLOR: Record<string, string> = { MA101BS: "#e0703c", CH102BS: "#2e9a6e", EC104ES: "#2f80c8", CS105ES: "#7b5fd0" };
const unitLabel = (c: Card) => `Unit ${c.subject === "EC104ES" ? c.unit : ["", "I", "II", "III", "IV", "V"][c.unit]}`;
const nice = (d: string) => new Date(d + "T00:00:00").toLocaleDateString(undefined, { day: "numeric", month: "short" });

function shuffle<T>(a: T[]): T[] {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}

export default function CardsPage() {
  const store = useCardStore();
  const lessonStore = useLessonStore();
  const extra = React.useMemo(() => lessonCards(lessonStore), [lessonStore]);
  const today = todayKey();
  const nextExam = FINALS.subjects.filter((s) => s.planned && s.exam >= today).sort((a, b) => a.exam.localeCompare(b.exam))[0];
  const [mode, setMode] = React.useState<Mode>("tonight");
  const [subject, setSubject] = React.useState<string>(nextExam?.code ?? "MA101BS");
  const [unit, setUnit] = React.useState<number | null>(null);
  const [queue, setQueue] = React.useState<string[]>([]);
  const [flipped, setFlipped] = React.useState(false);
  const [doneCount, setDoneCount] = React.useState(0);
  const [started, setStarted] = React.useState(false);

  const byId = React.useMemo(() => new Map([...CARDS, ...extra].map((c) => [c.id, c])), [extra]);
  const build = React.useCallback(
    (m: Mode, subj: string, u: number | null) => {
      if (m === "tonight") return tonightQueue(store, Date.now(), todayKey(), extra).map((c) => c.id);
      if (m === "lessons") return [...extra.filter((c) => c.kind === "missed"), ...extra.filter((c) => c.kind === "formula")].map((c) => c.id);
      const pool = CARDS.filter((c) => c.subject === subj && (u === null || c.unit === u));
      if (m === "steps") return CARDS.filter((c) => c.kind === "steps" && (u === null || c.unit === u)).map((c) => c.id);
      if (m === "cram") return shuffle(pool).map((c) => c.id);
      return pool.map((c) => c.id);
    },
    // used only when you start a deck, so ratings don't reshuffle the current one
    [store, extra]
  );
  const start = (m: Mode, subj = subject, u: number | null = unit) => {
    setMode(m);
    setSubject(subj);
    setUnit(u);
    setQueue(build(m, subj, u));
    setFlipped(false);
    setDoneCount(0);
    setStarted(true);
  };

  const card = queue.length ? byId.get(queue[0]) : undefined;
  const rate = React.useCallback(
    (g: Rating) => {
      if (!card) return;
      rateCard(card.id, g);
      setFlipped(false);
      setQueue((q) => (g === 1 ? [...q.slice(1), q[0]] : q.slice(1)));
      if (g !== 1) setDoneCount((n) => n + 1);
    },
    [card]
  );

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!started || !card) return;
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        setFlipped((f) => !f);
      } else if (flipped && ["1", "2", "3", "4"].includes(e.key)) rate(Number(e.key) as Rating);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [started, card, flipped, rate]);

  const tonightCount = React.useMemo(() => tonightQueue(store, Date.now(), todayKey(), extra).length, [store, extra]);
  const pv = card ? preview(store[card.id]?.srs) : null;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[13px] font-medium text-app-ink-muted">Finals 2026–27 · {CARDS.length} cards from your question banks</p>
          <h1 className="font-display text-[34px] font-semibold leading-tight tracking-[-0.025em] text-app-ink">Flashcards</h1>
        </div>
        {started && (
          <button onClick={() => setStarted(false)} className="rounded-full border border-app-border px-3 py-1.5 text-sm text-app-ink-muted hover:text-app-ink">
            All decks
          </button>
        )}
      </header>

      {!started && (
        <>
          <section className="grid gap-3 sm:grid-cols-2">
            <button onClick={() => start("tonight")} className="vc-tile space-y-1 p-4 text-left hover:border-app-accent">
              <p className="flex items-center gap-1.5 text-xs font-medium text-app-ink-muted"><Sparkles className="h-3.5 w-3.5" /> Tonight</p>
              <p className="font-display text-2xl text-app-ink tabular-nums">{tonightCount} <span className="text-sm text-app-ink-muted">cards</span></p>
              <p className="text-xs text-app-ink-muted">Cards from questions you have studied so far that are new or due. About 10 minutes before sleep.</p>
            </button>
            {nextExam && (
              <button onClick={() => start("cram", nextExam.code, null)} className="vc-tile space-y-1 p-4 text-left hover:border-app-accent">
                <p className="flex items-center gap-1.5 text-xs font-medium text-app-ink-muted"><Target className="h-3.5 w-3.5" /> Exam cram · {SUBJECT_NAME[nextExam.code]} on {nice(nextExam.exam)}</p>
                <p className="font-display text-2xl text-app-ink tabular-nums">{CARDS.filter((c) => c.subject === nextExam.code).length} <span className="text-sm text-app-ink-muted">cards, shuffled</span></p>
                <p className="text-xs text-app-ink-muted">Every card for your next paper, in random order. Best on the day before the exam.</p>
              </button>
            )}
          </section>

          <section className="vc-tile space-y-2 p-4" style={{ borderLeft: `4px solid ${COLOR.MA101BS}` }}>
            <p className="flex items-center gap-1.5 text-xs font-medium text-app-ink-muted"><Layers className="h-3.5 w-3.5" /> M&amp;C next steps · active recall for sums</p>
            <p className="text-sm text-app-ink">Each long sum as a chain: the card says where you are, you say the next step. {CARDS.filter((c) => c.kind === "steps").length} cards, in order.</p>
            <div className="flex flex-wrap gap-1.5">
              <button onClick={() => start("steps", "MA101BS", null)} className="rounded-full bg-[var(--accent-soft)] px-2.5 py-1 text-xs font-medium text-app-ink">All sums</button>
              {[1, 2, 3, 4, 5].map((u) => (
                <button key={u} onClick={() => start("steps", "MA101BS", u)} className="rounded-full border border-app-border px-2.5 py-1 text-xs text-app-ink-muted hover:text-app-ink">
                  Unit {["", "I", "II", "III", "IV", "V"][u]}
                </button>
              ))}
            </div>
          </section>

          <button onClick={() => start("lessons")} className="vc-tile block w-full space-y-1 p-4 text-left hover:border-app-accent">
            <p className="flex items-center gap-1.5 text-xs font-medium text-app-ink-muted"><Sparkles className="h-3.5 w-3.5" /> From your lessons</p>
            <p className="text-sm text-app-ink">{extra.filter((c) => c.kind === "missed").length} practice questions you missed (until you get them right) + {extra.filter((c) => c.kind === "formula").length} formula "why" cards from the lessons you've opened.</p>
          </button>

          <section className="space-y-3">
            <h2 className="text-sm font-semibold text-app-ink">By subject</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {SUBJECT_ORDER.map((code) => {
                const st = subjectStats(store, code);
                const exam = FINALS.subjects.find((s) => s.code === code)?.exam;
                return (
                  <div key={code} className="vc-tile space-y-2 p-4" style={{ borderLeft: `4px solid ${COLOR[code]}` }}>
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="font-semibold text-app-ink">{SUBJECT_NAME[code]}</p>
                      {exam && <p className="text-xs text-app-ink-muted">exam {nice(exam)}</p>}
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-[var(--ctl-fill)]">
                      <div className="h-full rounded-full" style={{ width: `${Math.round((st.learned / st.total) * 100)}%`, background: COLOR[code] }} />
                    </div>
                    <p className="text-xs text-app-ink-muted tabular-nums">{st.learned} of {st.total} known · {st.unlocked} unlocked so far</p>
                    <div className="flex flex-wrap gap-1.5">
                      <button onClick={() => start("browse", code, null)} className="rounded-full bg-[var(--accent-soft)] px-2.5 py-1 text-xs font-medium text-app-ink">All units</button>
                      {Array.from(new Set(CARDS.filter((c) => c.subject === code).map((c) => c.unit))).sort().map((u) => (
                        <button key={u} onClick={() => start("browse", code, u)} className="rounded-full border border-app-border px-2.5 py-1 text-xs text-app-ink-muted hover:text-app-ink">
                          Unit {code === "EC104ES" ? u : ["", "I", "II", "III", "IV", "V"][u]}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
          <p className="text-xs text-app-ink-muted">Cards unlock on the day the finals plan has you study their question. Rate honestly: <b>Again</b> brings it back this session, <b>Good</b> and <b>Easy</b> push it days ahead.</p>
        </>
      )}

      {started && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-app-ink-muted">
            <span>
              {mode === "tonight" ? "Tonight" : mode === "lessons" ? "From your lessons" : mode === "steps" ? `M&C next steps${unit !== null ? ` · ${unitLabel({ subject: "MA101BS", unit } as Card)}` : ""}` : mode === "cram" ? `Exam cram · ${SUBJECT_NAME[subject]}` : `${SUBJECT_NAME[subject]}${unit !== null ? ` · ${unitLabel({ subject, unit } as Card)}` : ""}`}
            </span>
            <span className="tabular-nums">{doneCount} done · {queue.length} left</span>
          </div>

          {card ? (
            <>
              <button
                onClick={() => setFlipped((f) => !f)}
                className={cn("vc-tile block min-h-[240px] w-full p-6 text-left transition-colors", flipped && "bg-[var(--accent-soft)]")}
                style={{ borderTop: `4px solid ${COLOR[card.subject]}` }}
                aria-label={flipped ? "Show question" : "Show answer"}
              >
                <p className="text-xs font-medium" style={{ color: COLOR[card.subject] }}>
                  {SUBJECT_NAME[card.subject]} · {unitLabel(card)} · {card.qno}
                  <span className="text-app-ink-muted"> · {isUnlocked(card, today) ? `studied ${nice(card.date)}` : `planned ${nice(card.date)}`}</span>
                </p>
                {card.kind !== "fact" && <p className="mt-3 text-sm font-medium text-app-ink-muted">{card.context}</p>}
                <Rich text={card.front} className="mt-4 font-display text-[22px] font-semibold leading-snug text-app-ink" />
                {flipped ? (
                  <Rich text={card.back} className="mt-5 border-t border-app-border pt-4 text-[17px] leading-relaxed text-app-ink" />
                ) : (
                  <p className="mt-6 text-sm text-app-ink-muted">{card.kind === "steps" ? "Say the next step out loud (or jot it), then tap to flip (Space)." : "Say the answer in your head, then tap to flip (Space)."}</p>
                )}
              </button>
              {flipped && pv && (
                <div className="grid grid-cols-4 gap-2">
                  {([1, 2, 3, 4] as Rating[]).map((g) => (
                    <button
                      key={g}
                      onClick={() => rate(g)}
                      className={cn(
                        "rounded-xl border px-2 py-2.5 text-sm font-semibold",
                        g === 1 ? "border-red-300 text-red-600" : g === 2 ? "border-amber-300 text-amber-700" : g === 3 ? "border-emerald-300 text-emerald-700" : "border-sky-300 text-sky-700"
                      )}
                    >
                      {RATING_LABEL[g]}
                      <span className="block text-[11px] font-normal text-app-ink-muted">{pv[g]}</span>
                    </button>
                  ))}
                </div>
              )}
            </>
          ) : (
            <div className="vc-tile space-y-2 p-6 text-center">
              <Layers className="mx-auto h-8 w-8 text-app-ink-muted" />
              <p className="font-semibold text-app-ink">{doneCount ? `Deck done: ${doneCount} cards.` : "Nothing due here right now."}</p>
              <p className="text-sm text-app-ink-muted">{mode === "tonight" ? "Sleep well. New cards unlock as you study tomorrow's questions." : "Pick another subject or unit."}</p>
              <button onClick={() => start(mode)} className="mx-auto mt-2 inline-flex items-center gap-1.5 rounded-full border border-app-border px-3 py-1.5 text-sm text-app-ink-muted hover:text-app-ink">
                <RotateCcw className="h-3.5 w-3.5" /> Go again
              </button>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
