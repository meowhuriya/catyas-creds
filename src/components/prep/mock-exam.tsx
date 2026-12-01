"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { Clock, FileText, Play, Shuffle, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { QEntry } from "@/lib/notes/questions";
import { readKey, useNoteTopics, useStored, writeKey } from "@/lib/notes/study";
import { MISS_LABEL, MissWhy, Rating } from "@/lib/notes/srs";
import { cn } from "@/lib/utils";

interface Pattern {
  aCount: number; // Part A: short questions, all compulsory
  aMarks: number;
  bShow: number; // Part B: long questions shown
  bAnswer: number; // ... of which you answer this many
  bMarks: number;
  minutes: number;
}
const DEFAULT: Pattern = { aCount: 5, aMarks: 2, bShow: 5, bAnswer: 3, bMarks: 5, minutes: 90 };
const PATTERN_KEY = "vc_mock_pattern_v1";
const HISTORY_KEY = "vc_mocks_v1";
export interface MockResult { examId: string; at: string; score: number; max: number }

const isShort = (e: QEntry) => (e.item.marks ? e.item.marks <= 3 : e.item.text.length < 80 && !/\b(explain|describe|derive|discuss|compare|illustrate|write a program)\b/i.test(e.item.text));

/** Picks a paper: weighted towards repeated / weak / unmastered questions, one per chapter in turn. */
function pick(pool: QEntry[], n: number, repeats: Map<string, number>): QEntry[] {
  const w = (e: QEntry) => (repeats.get(e.key) ?? 1) * 2 + (e.item.done ? 0 : 2) + (e.item.weak || e.item.conf === 1 ? 2 : 0) + Math.random() * 3;
  const byCh = new Map<string, QEntry[]>();
  for (const e of [...pool].sort((a, b) => w(b) - w(a))) byCh.set(e.chapter, [...(byCh.get(e.chapter) ?? []), e]);
  const lanes = Array.from(byCh.values()).sort(() => Math.random() - 0.5);
  const out: QEntry[] = [];
  for (let round = 0; out.length < n && lanes.some((l) => l.length > round); round++) for (const l of lanes) if (l[round] && out.length < n) out.push(l[round]);
  return out;
}

export function useMockHistory(examId: string) {
  return useStored<MockResult[]>(HISTORY_KEY, []).filter((m) => m.examId === examId);
}

export function MockExam({ examId, examName, entries, repeats, onClose }: { examId: string; examName: string; entries: QEntry[]; repeats: Map<string, number>; onClose: () => void }) {
  const nt = useNoteTopics();
  const [p, setP] = React.useState<Pattern>(() => ({ ...DEFAULT, ...readKey<Partial<Pattern>>(PATTERN_KEY, {}) }));
  const [phase, setPhase] = React.useState<"setup" | "write" | "mark" | "done">("setup");
  const [paper, setPaper] = React.useState<{ a: QEntry[]; b: QEntry[] }>({ a: [], b: [] });
  const [endsAt, setEndsAt] = React.useState(0);
  const [now, setNow] = React.useState(Date.now());
  const [scores, setScores] = React.useState<Record<string, number | undefined>>({});
  const [whys, setWhys] = React.useState<Record<string, MissWhy | undefined>>({});
  const history = useMockHistory(examId);

  React.useEffect(() => {
    if (phase !== "write") return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [phase]);

  const shorts = entries.filter(isShort);
  const longs = entries.filter((e) => !isShort(e));
  const make = () => {
    writeKey(PATTERN_KEY, p);
    // if one pool is too small, borrow from the other
    const a = pick(shorts.length >= p.aCount ? shorts : entries, p.aCount, repeats);
    const b = pick((longs.length >= p.bShow ? longs : entries).filter((e) => !a.includes(e)), p.bShow, repeats);
    setPaper({ a, b });
  };
  const start = () => {
    if (!paper.a.length && !paper.b.length) make();
    setEndsAt(Date.now() + p.minutes * 60_000);
    setNow(Date.now());
    setPhase("write");
  };
  React.useEffect(() => {
    if (phase === "setup" && !paper.a.length && !paper.b.length && entries.length) make();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const left = Math.max(0, Math.round((endsAt - now) / 1000));
  React.useEffect(() => {
    if (phase === "write" && left === 0) setPhase("mark");
  }, [left, phase]);

  const max = p.aCount * p.aMarks + p.bAnswer * p.bMarks;
  const aScore = paper.a.reduce((x, e) => x + (scores[e.key] ?? 0), 0);
  const bScores = paper.b.map((e) => scores[e.key] ?? 0).sort((x, y) => y - x).slice(0, p.bAnswer);
  const total = aScore + bScores.reduce((x, y) => x + y, 0);
  const marked = [...paper.a, ...paper.b].filter((e) => scores[e.key] !== undefined).length;

  const finish = () => {
    for (const [list, mk] of [[paper.a, p.aMarks], [paper.b, p.bMarks]] as const) {
      for (const e of list) {
        const sc = scores[e.key];
        if (sc === undefined) continue; // not attempted (Part B choice)
        const r = sc / mk;
        const g: Rating = r >= 0.95 ? 4 : r >= 0.7 ? 3 : r >= 0.4 ? 2 : 1;
        nt.rate(e.noteId, e.itemId, g, g <= 2 ? whys[e.key] : undefined);
      }
    }
    const all = readKey<MockResult[]>(HISTORY_KEY, []);
    writeKey(HISTORY_KEY, [...all, { examId, at: new Date().toISOString(), score: total, max }].slice(-200));
    setPhase("done");
  };

  const num = (k: keyof Pattern, label: string, min: number, maxV: number) => (
    <label className="space-y-1 text-xs text-app-ink-muted">
      <span className="block">{label}</span>
      <input inputMode="numeric" value={p[k]} onChange={(e) => setP({ ...p, [k]: Math.max(min, Math.min(maxV, Number(e.target.value.replace(/\D/g, "")) || min)) })} className="w-full rounded-control border border-app-border bg-app-surface px-2 py-1.5 text-sm text-app-ink" />
    </label>
  );

  const Q = ({ e, n, marks, markMode }: { e: QEntry; n: string; marks: number; markMode: boolean }) => (
    <li className="space-y-2 py-3">
      <div className="flex gap-3">
        <span className="w-8 shrink-0 font-semibold text-app-ink">{n}</span>
        <span className="flex-1 text-[15px] leading-snug text-app-ink">{e.item.text}</span>
        <span className="shrink-0 text-xs text-app-ink-muted">[{marks}M]</span>
      </div>
      {markMode && (
        <div className="ml-11 space-y-1.5">
          <div className="flex flex-wrap items-center gap-1">
            {Array.from({ length: marks + 1 }, (_, v) => (
              <button key={v} onClick={() => setScores((s) => ({ ...s, [e.key]: v }))} className={cn("h-7 min-w-7 rounded-full border px-2 text-xs font-semibold", scores[e.key] === v ? "border-app-accent bg-app-accent text-white" : "border-app-border text-app-ink")}>{v}</button>
            ))}
            {scores[e.key] !== undefined && <button onClick={() => setScores((s) => ({ ...s, [e.key]: undefined }))} className="ml-1 text-[11px] text-app-ink-muted">Didn&apos;t attempt</button>}
          </div>
          {scores[e.key] !== undefined && scores[e.key]! / marks < 0.7 && (
            <div className="flex flex-wrap gap-1">
              {(Object.keys(MISS_LABEL) as MissWhy[]).map((w) => (
                <button key={w} onClick={() => setWhys((x) => ({ ...x, [e.key]: x[e.key] === w ? undefined : w }))} className={cn("rounded-full border px-2 py-0.5 text-[11px]", whys[e.key] === w ? "border-amber-500 bg-amber-500/15 text-amber-800" : "border-app-border text-app-ink-muted")}>{MISS_LABEL[w]}</button>
              ))}
            </div>
          )}
        </div>
      )}
    </li>
  );

  return createPortal(
    <div className="fixed inset-0 z-[300] overflow-y-auto bg-app-bg">
      <div className="mx-auto max-w-3xl space-y-5 px-4 py-6">
        <div className="flex items-center gap-3">
          <FileText className="h-5 w-5 text-[var(--color-accent)]" />
          <div className="min-w-0 flex-1">
            <p className="text-xs text-app-ink-muted">Mock exam</p>
            <h2 className="truncate font-display text-2xl text-app-ink">{examName}</h2>
          </div>
          {phase === "write" && (
            <span className={cn("inline-flex items-center gap-1 rounded-full px-3 py-1 font-display text-lg tabular-nums", left < 300 ? "bg-red-500/10 text-red-600" : "bg-app-surface text-app-ink")}>
              <Clock className="h-4 w-4" />{Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
            </span>
          )}
          <button onClick={() => { if (phase !== "write" || window.confirm("Leave the mock exam?")) onClose(); }} aria-label="Close" className="rounded-full p-2 text-app-ink-muted hover:bg-app-surface-muted"><X className="h-5 w-5" /></button>
        </div>

        {phase === "setup" && (
          <div className="vc-tile space-y-4 p-5">
            <p className="text-sm text-app-ink">Set the paper pattern your teacher uses. Questions are picked from this exam&apos;s Q-banks, favouring repeated and weak ones, spread over chapters. Write your answers on paper, then mark yourself.</p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {num("aCount", "Part A: short questions", 0, 20)}
              {num("aMarks", "Part A: marks each", 1, 5)}
              {num("bShow", "Part B: long questions given", 0, 12)}
              {num("bAnswer", "Part B: answer how many", 0, 12)}
              {num("bMarks", "Part B: marks each", 1, 20)}
              {num("minutes", "Time (minutes)", 5, 240)}
            </div>
            <p className="text-xs text-app-ink-muted">Total {max} marks · {shorts.length} short and {longs.length} long questions available.</p>
            {history.length > 0 && (
              <p className="text-xs text-app-ink-muted">Your mocks: {history.slice(-6).map((h) => `${Math.round((h.score / h.max) * 100)}%`).join(" → ")}</p>
            )}
            <div className="flex flex-wrap gap-2">
              <Button onClick={start} disabled={!entries.length}><Play className="h-4 w-4" /> Start the clock</Button>
              <Button variant="outline" onClick={make}><Shuffle className="h-4 w-4" /> New paper</Button>
            </div>
            {(paper.a.length > 0 || paper.b.length > 0) && <p className="text-[11px] text-app-ink-muted">A paper is ready ({paper.a.length} + {paper.b.length} questions). It stays hidden until you start.</p>}
          </div>
        )}

        {(phase === "write" || phase === "mark") && (
          <div className="vc-tile p-5">
            {phase === "mark" && <p className="mb-3 rounded-control bg-[var(--accent-soft)] px-3 py-2 text-sm text-app-ink">Mark each answer like your teacher would. In Part B only your best {p.bAnswer} count. {marked} marked so far.</p>}
            {paper.a.length > 0 && (
              <>
                <h3 className="text-sm font-bold uppercase tracking-wide text-app-ink">Part A <span className="font-normal normal-case text-app-ink-muted">· answer all · {p.aCount} × {p.aMarks} = {p.aCount * p.aMarks} marks</span></h3>
                <ol className="divide-y divide-app-border">{paper.a.map((e, i) => <Q key={e.key} e={e} n={`${i + 1}.`} marks={p.aMarks} markMode={phase === "mark"} />)}</ol>
              </>
            )}
            {paper.b.length > 0 && (
              <>
                <h3 className="mt-4 text-sm font-bold uppercase tracking-wide text-app-ink">Part B <span className="font-normal normal-case text-app-ink-muted">· answer any {p.bAnswer} of {paper.b.length} · {p.bAnswer} × {p.bMarks} = {p.bAnswer * p.bMarks} marks</span></h3>
                <ol className="divide-y divide-app-border">{paper.b.map((e, i) => <Q key={e.key} e={e} n={`${paper.a.length + i + 1}.`} marks={p.bMarks} markMode={phase === "mark"} />)}</ol>
              </>
            )}
            <div className="mt-4 flex flex-wrap gap-2">
              {phase === "write" ? (
                <Button onClick={() => setPhase("mark")}>I&apos;m done writing</Button>
              ) : (
                <Button onClick={finish} disabled={!marked}>Save my marks ({total}/{max})</Button>
              )}
            </div>
          </div>
        )}

        {phase === "done" && (
          <div className="vc-tile space-y-3 p-6 text-center">
            <p className="text-xs uppercase tracking-[0.3em] text-app-ink-muted">Your score</p>
            <p className="font-display text-6xl text-app-ink">{total}<span className="text-2xl text-app-ink-muted">/{max}</span></p>
            <p className="text-lg font-semibold" style={{ color: total / max >= 0.75 ? "#059669" : total / max >= 0.5 ? "#D97706" : "#DC2626" }}>{Math.round((total / max) * 100)}%</p>
            <p className="text-sm text-app-ink-muted">Every question you marked updated its review schedule: low scores come back soon, full marks much later. Reasons went into your mistake notebook.</p>
            {history.length > 1 && <p className="text-xs text-app-ink-muted">Trend: {history.slice(-6).map((h) => `${Math.round((h.score / h.max) * 100)}%`).join(" → ")}</p>}
            <div className="flex justify-center gap-2">
              <Button onClick={() => { setScores({}); setWhys({}); make(); setPhase("setup"); }}><Shuffle className="h-4 w-4" /> Another paper</Button>
              <Button variant="outline" onClick={onClose}>Close</Button>
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}
