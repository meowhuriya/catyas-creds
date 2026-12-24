"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft, BookOpen, Flame, Lock, RotateCcw, Target, Undo2, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { todayKey } from "@/lib/notes/study";
import { Rating, RATING_LABEL, preview } from "@/lib/notes/srs";
import { FINALS } from "@/lib/focus/finals-plan";
import { useLessonStore } from "@/lib/lessons/store";
import { missionCards, useMissions } from "@/lib/missions/store";
import { Rich } from "@/components/lessons/rich";
import { ReaderRoot } from "@/components/lessons/reader";
import { Sticker } from "@/components/brand/sticker";
import {
  CARDS, Card, CardState, NEW_PER_DAY, SUBJECT_NAME, SUBJECT_ORDER, availableCards, examQueue, isDue, isLearned, isWeak, lessonCards,
  newToday, questionText, rateCard, restoreCard, subjectStats, todayQueue, useCardStore, useStudiedQids, weakQueue,
} from "@/lib/cards/store";

type Deck =
  | { kind: "today" }
  | { kind: "exam"; subject: string }
  | { kind: "weak" }
  | { kind: "lessons" }
  | { kind: "subject"; subject: string; unit: number | null };

const COLOR: Record<string, string> = { MA101BS: "#c4552a", CH102BS: "#2b7a59", EC104ES: "#36659f", CS105ES: "#6b4bb0" };
const ROMAN = ["", "I", "II", "III", "IV", "V"];
const nice = (d: string) => new Date(d + "T00:00:00").toLocaleDateString(undefined, { day: "numeric", month: "short" });
const minutes = (n: number) => Math.max(1, Math.round((n * 20) / 60));
const deckName = (d: Deck) =>
  d.kind === "today" ? "Today's review" : d.kind === "exam" ? `Exam mode · ${SUBJECT_NAME[d.subject]}` : d.kind === "weak" ? "Weak spots" : d.kind === "lessons" ? "From your lessons" : `${SUBJECT_NAME[d.subject]}${d.unit ? ` · Unit ${ROMAN[d.unit]}` : ""}`;

export default function CardsPage() {
  return (
    <ReaderRoot className="-mx-2 sm:mx-0">
      <Flashcards />
    </ReaderRoot>
  );
}

function Flashcards() {
  const store = useCardStore();
  const ls = useLessonStore();
  const ms = useMissions();
  const studied = useStudiedQids(ls);
  const extra = React.useMemo(() => [...lessonCards(ls), ...missionCards(ms)], [ls, ms]);
  const pool = React.useMemo(() => availableCards(studied, extra), [studied, extra]);
  const byId = React.useMemo(() => new Map([...CARDS, ...extra].map((c) => [c.id, c])), [extra]);
  const today = todayKey();
  const nextExam = FINALS.subjects.filter((s) => s.planned && s.exam >= today).sort((a, b) => a.exam.localeCompare(b.exam))[0];

  const [deck, setDeck] = React.useState<Deck | null>(null);
  const [reading, setReading] = React.useState<string | null>(null);
  const [queue, setQueue] = React.useState<string[]>([]);
  const [flipped, setFlipped] = React.useState(false);
  const [history, setHistory] = React.useState<{ id: string; prev: CardState | undefined; g: Rating; queue: string[] }[]>([]);

  const build = (d: Deck): Card[] => {
    if (d.kind === "today") return todayQueue(pool, store);
    if (d.kind === "exam") return examQueue(pool, store, d.subject);
    if (d.kind === "weak") return weakQueue(pool, store);
    if (d.kind === "lessons") return extra;
    return pool.filter((c) => c.subject === d.subject && (d.unit === null || c.unit === d.unit)).sort((a, b) => (store[a.id] ? store[a.id].conf : 0) - (store[b.id] ? store[b.id].conf : 0));
  };
  const start = (d: Deck) => {
    setDeck(d);
    setQueue(build(d).map((c) => c.id));
    setFlipped(false);
    setHistory([]);
    setReading(null);
  };

  const card = queue.length ? byId.get(queue[0]) : undefined;
  const rate = React.useCallback(
    (g: Rating) => {
      if (!card) return;
      setHistory((h) => [...h, { id: card.id, prev: store[card.id], g, queue }]);
      rateCard(card.id, g);
      setFlipped(false);
      // Again: see it again after a few cards, not straight away
      setQueue((q) => (g === 1 ? [...q.slice(1, 4), q[0], ...q.slice(4)] : q.slice(1)));
    },
    [card, store, queue]
  );
  const undo = React.useCallback(() => {
    setHistory((h) => {
      const last = h[h.length - 1];
      if (!last) return h;
      restoreCard(last.id, last.prev);
      setQueue(last.queue);
      setFlipped(true);
      return h.slice(0, -1);
    });
  }, []);

  React.useEffect(() => {
    if (!deck) return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if (e.key === " " || e.key === "Enter") { if (card) { e.preventDefault(); setFlipped((f) => !f); } }
      else if (flipped && ["1", "2", "3", "4"].includes(e.key)) rate(Number(e.key) as Rating);
      else if (e.key.toLowerCase() === "z") undo();
      else if (e.key === "Escape") setDeck(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [deck, card, flipped, rate, undo]);

  if (reading) return <ReadThrough subject={reading} studied={studied} store={store} onBack={() => setReading(null)} />;
  if (deck) return <Session deck={deck} card={card} flipped={flipped} setFlipped={setFlipped} rate={rate} undo={undo} canUndo={history.length > 0} left={queue.length} history={history} store={store} onEnd={() => setDeck(null)} onAgain={() => start(deck)} />;

  const todayList = todayQueue(pool, store);
  const dueN = todayList.filter((c) => store[c.id]).length;
  const newN = todayList.length - dueN;
  const weakN = weakQueue(pool, store).length;
  const examN = nextExam ? pool.filter((c) => c.subject === nextExam.code).length : 0;
  const learned = CARDS.filter((c) => isLearned(store[c.id])).length;

  return (
    <div className="space-y-10 px-5 py-7 sm:px-8 sm:py-10 xl:px-12">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div className="flex items-center gap-4">
          <Sticker name="starcat" size={64} tilt={-6} />
          <div>
            <p role="heading" aria-level={1} className="rd-title text-[clamp(2rem,4vw,3rem)]">Flashcards</p>
            <p className="rd-muted mt-1 text-[0.95em]">Only questions you have studied show up. New cards are capped at {NEW_PER_DAY} a day.</p>
          </div>
        </div>
        <dl className="grid grid-cols-3 gap-x-8 text-right">
          {[[String(learned), "known"], [String(pool.length), "unlocked"], [String(CARDS.length), "in total"]].map(([v, l]) => (
            <div key={l}><dd className="rd-title text-[1.8rem] leading-none tabular-nums">{v}</dd><dt className="rd-muted mt-1 text-[13px]">{l}</dt></div>
          ))}
        </dl>
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <div className="rd-card flex flex-col justify-between gap-6 p-6 sm:p-8">
          {todayList.length ? (
            <>
              <div>
                <p className="rd-accent text-[14px] font-semibold">Today&apos;s review</p>
                <p className="rd-title mt-2 text-[clamp(2.6rem,6vw,4rem)] leading-none tabular-nums">{todayList.length}<span className="rd-muted ml-2 text-[0.35em] font-normal">cards · about {minutes(todayList.length)} min</span></p>
                <p className="rd-muted mt-3 text-[0.95em]">{dueN} due for review · {newN} new{newToday(store) ? ` · ${newToday(store)} new done today` : ""}</p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <button onClick={() => start({ kind: "today" })} className="rd-primary">Start review</button>
                <span className="rd-muted text-[13px]">Space to flip · 1–4 to rate · Z to undo</span>
              </div>
            </>
          ) : (
            <div className="flex items-center gap-5">
              <Sticker name="sleeper" size={88} />
              <div>
                <p className="rd-title text-[1.6em]">All caught up</p>
                <p className="rd-muted mt-1">{pool.length ? "Nothing is due. New cards appear as you tick questions and finish lessons." : "Tick a question or finish a lesson, and its cards appear here."}</p>
              </div>
            </div>
          )}
        </div>

        <div className="grid gap-3">
          {nextExam && (
            <DeckButton icon={<Target className="h-4 w-4" />} title={`Exam mode · ${SUBJECT_NAME[nextExam.code]}`} sub={`${examN} studied cards, weakest first · exam ${nice(nextExam.exam)}`} disabled={!examN} onClick={() => start({ kind: "exam", subject: nextExam.code })} />
          )}
          <DeckButton icon={<Flame className="h-4 w-4" />} title="Weak spots" sub={weakN ? `${weakN} cards you rated Again or Hard, and lesson questions you missed` : "Nothing weak yet"} disabled={!weakN} onClick={() => start({ kind: "weak" })} />
          <DeckButton icon={<BookOpen className="h-4 w-4" />} title="From your lessons" sub={extra.length ? `${extra.filter((c) => c.kind === "formula").length} formula "why" cards · ${extra.filter((c) => c.kind === "missed").length} missed questions` : "Finish a lesson to get its formula cards"} disabled={!extra.length} onClick={() => start({ kind: "lessons" })} />
        </div>
      </div>

      <section className="space-y-4">
        <p role="heading" aria-level={2} className="rd-h">Subjects</p>
        <div className="grid gap-4 md:grid-cols-2">
          {SUBJECT_ORDER.map((code) => {
            const st = subjectStats(store, studied, code);
            const exam = FINALS.subjects.find((s) => s.code === code)?.exam;
            const units = Array.from(new Set(CARDS.filter((c) => c.subject === code).map((c) => c.unit))).sort();
            return (
              <div key={code} className="rd-card space-y-4 p-5">
                <div className="flex items-baseline justify-between gap-3">
                  <p className="text-[1.1em] font-semibold"><span className="mr-2 inline-block h-2.5 w-2.5 rounded-full align-middle" style={{ background: COLOR[code] }} />{SUBJECT_NAME[code]}</p>
                  {exam && <p className="rd-muted text-[13px]">exam {nice(exam)}</p>}
                </div>
                <div>
                  <div className="rd-track relative">
                    <div style={{ width: `${(st.open / st.total) * 100}%`, background: `color-mix(in srgb, ${COLOR[code]} 30%, transparent)` }} className="absolute inset-y-0 left-0" />
                    <div style={{ width: `${(st.learned / st.total) * 100}%`, background: COLOR[code] }} className="relative" />
                  </div>
                  <p className="rd-muted mt-2 text-[13px] tabular-nums">{st.learned} known · {st.open} unlocked · {st.total} total{st.due ? ` · ${st.due} due` : ""}{st.weak ? ` · ${st.weak} weak` : ""}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button onClick={() => start({ kind: "subject", subject: code, unit: null })} disabled={!st.open} className={cn("rd-pill", !st.open && "opacity-40")}>Review all</button>
                  {units.map((u) => (
                    <button key={u} onClick={() => start({ kind: "subject", subject: code, unit: u })} disabled={!pool.some((c) => c.subject === code && c.unit === u)} className={cn("rd-pill", !pool.some((c) => c.subject === code && c.unit === u) && "opacity-40")}>Unit {ROMAN[u]}</button>
                  ))}
                  <button onClick={() => setReading(code)} className="rd-pill ml-auto">Read through</button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function DeckButton({ icon, title, sub, onClick, disabled }: { icon: React.ReactNode; title: string; sub: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button onClick={onClick} disabled={disabled} className={cn("rd-card rd-hover flex items-start gap-3 p-4 text-left", disabled && "opacity-50")}>
      <span className="rd-accent mt-0.5">{icon}</span>
      <span className="min-w-0">
        <span className="block font-semibold">{title}</span>
        <span className="rd-muted block text-[13px]">{sub}</span>
      </span>
    </button>
  );
}

function Session({ deck, card, flipped, setFlipped, rate, undo, canUndo, left, history, store, onEnd, onAgain }: {
  deck: Deck; card?: Card; flipped: boolean; setFlipped: (f: (x: boolean) => boolean) => void; rate: (g: Rating) => void; undo: () => void; canUndo: boolean;
  left: number; history: { g: Rating }[]; store: Record<string, CardState>; onEnd: () => void; onAgain: () => void;
}) {
  const done = history.filter((h) => h.g !== 1).length;
  const total = done + left;
  const pv = card ? preview(store[card.id]?.srs) : null;
  const counts = ([1, 2, 3, 4] as Rating[]).map((g) => history.filter((h) => h.g === g).length);
  return (
    <div className="mx-auto max-w-3xl space-y-6 px-5 py-7 sm:px-8 sm:py-10">
      <div className="flex items-center gap-4">
        <button onClick={onEnd} className="rd-muted inline-flex items-center gap-1.5 text-[14px] hover:underline"><ArrowLeft className="h-4 w-4" /> Decks</button>
        <div className="flex-1">
          <div className="rd-track"><div style={{ width: `${total ? (done / total) * 100 : 100}%` }} /></div>
        </div>
        <span className="rd-muted text-[13px] tabular-nums">{done}/{total}</span>
        <button onClick={undo} disabled={!canUndo} className={cn("rd-pill", !canUndo && "opacity-40")} title="Undo (Z)"><Undo2 className="h-4 w-4" /></button>
      </div>
      <p className="rd-label">{deckName(deck)}</p>

      {card ? (
        <>
          <button onClick={() => setFlipped((f) => !f)} className="rd-card block min-h-[300px] w-full p-6 text-left sm:p-9" aria-label={flipped ? "Show question" : "Show answer"}>
            <p className="flex flex-wrap items-center gap-x-2 text-[13px]">
              <span className="inline-block h-2 w-2 rounded-full" style={{ background: COLOR[card.subject] }} />
              <span className="font-semibold">{SUBJECT_NAME[card.subject]}</span>
              <span className="rd-muted">Unit {ROMAN[card.unit]} · {card.qno}</span>
              {card.kind === "missed" && <span className="rd-tag">missed in a lesson</span>}
              {card.kind === "formula" && <span className="rd-tag">formula</span>}
              {store[card.id] && isDue(store[card.id]) && <span className="rd-tag">review</span>}
              {!store[card.id] && <span className="rd-tag">new</span>}
            </p>
            {card.kind === "fact" && questionText(card.qid) && <p className="rd-muted mt-2 text-[13px]">From: {questionText(card.qid)}</p>}
            {card.kind !== "fact" && card.context && <p className="rd-muted mt-2 text-[13px]">{card.context}</p>}
            <Rich text={card.front} className="rd-title mt-6 text-[1.45em] font-semibold leading-snug" />
            {flipped ? (
              <div className="mt-6 border-t pt-5" style={{ borderColor: "var(--r-line)" }}>
                <Rich text={card.back} className="text-[1.05em] leading-relaxed" />
              </div>
            ) : (
              <p className="rd-muted mt-10 text-[13px]">Answer it in your head, then tap or press Space.</p>
            )}
          </button>
          {flipped && pv ? (
            <div className="grid grid-cols-4 gap-2">
              {([1, 2, 3, 4] as Rating[]).map((g) => (
                <button key={g} onClick={() => rate(g)} className={cn("rd-pill flex-col justify-center py-3", g === 1 ? "is-bad" : g === 2 ? "is-warn" : "is-good")}>
                  <span>{RATING_LABEL[g]} <span className="opacity-50">{g}</span></span>
                  <span className="rd-muted text-[12px] font-normal">{pv[g]}</span>
                </button>
              ))}
            </div>
          ) : (
            <button onClick={() => setFlipped(() => true)} className="rd-primary w-full justify-center py-3">Show answer</button>
          )}
        </>
      ) : (
        <div className="rd-card space-y-4 p-8 text-center">
          <Sticker name="partyhat" size={84} className="mx-auto" />
          <p className="rd-title text-[1.8em]">{done ? `${done} cards done` : "Nothing here right now"}</p>
          {done > 0 && (
            <div className="flex justify-center gap-6 text-[14px]">
              {(["Again", "Hard", "Good", "Easy"] as const).map((l, i) => <span key={l}><b className="tabular-nums">{counts[i]}</b> <span className="rd-muted">{l}</span></span>)}
            </div>
          )}
          <p className="rd-muted">{counts[0] + counts[1] > 0 ? "The ones you found hard come back sooner. They're also in Weak spots." : "Good work. See you at the next review."}</p>
          <div className="flex justify-center gap-2">
            <button onClick={onEnd} className="rd-primary">Back to decks</button>
            <button onClick={onAgain} className="rd-pill"><RotateCcw className="h-4 w-4" /> Go again</button>
          </div>
        </div>
      )}
      <button onClick={onEnd} className="rd-muted mx-auto flex items-center gap-1 text-[13px] hover:underline"><X className="h-3.5 w-3.5" /> End session (Esc)</button>
    </div>
  );
}

function ReadThrough({ subject, studied, store, onBack }: { subject: string; studied: Set<string>; store: Record<string, CardState>; onBack: () => void }) {
  const cards = CARDS.filter((c) => c.subject === subject);
  const units = Array.from(new Set(cards.map((c) => c.unit))).sort();
  return (
    <div className="space-y-8 px-5 py-7 sm:px-8 sm:py-10 xl:px-12">
      <div>
        <button onClick={onBack} className="rd-muted inline-flex items-center gap-1.5 text-[14px] hover:underline"><ArrowLeft className="h-4 w-4" /> Decks</button>
        <p role="heading" aria-level={1} className="rd-title mt-3 text-[clamp(1.8rem,3.5vw,2.6rem)]">{SUBJECT_NAME[subject]}: read through</p>
        <p className="rd-muted mt-1">Every card as a list, for a quick skim. Locked ones open when you study their question.</p>
      </div>
      {units.map((u) => (
        <section key={u} className="space-y-3">
          <p className="rd-h">Unit {ROMAN[u]}</p>
          <div className="grid gap-x-8 md:grid-cols-2">
            {cards.filter((c) => c.unit === u).map((c) => {
              const open = studied.has(c.qid);
              return (
                <div key={c.id} className={cn("rd-rule-top py-3", !open && "opacity-50")}>
                  <p className="flex items-start gap-2 font-semibold">
                    <span className="rd-muted w-10 flex-none text-[13px] font-normal">{c.qno}</span>
                    <span className="flex-1"><Rich text={c.front} /></span>
                    {open ? (isWeak(store[c.id]) ? <span className="rd-tag">weak</span> : isLearned(store[c.id]) ? <span className="rd-tag">known</span> : null) : <Lock className="rd-muted h-3.5 w-3.5 flex-none" />}
                  </p>
                  {open && <div className="rd-muted mt-1 pl-12 text-[0.93em]"><Rich text={c.back} /></div>}
                </div>
              );
            })}
          </div>
        </section>
      ))}
      <Link href="/lessons" className="rd-pill">Go to lessons</Link>
    </div>
  );
}
