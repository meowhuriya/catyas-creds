"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { ReaderRoot } from "@/components/lessons/reader";
import { Figure, TI } from "@/components/tutor/answer";
import { QuickTest, Recall, mmss, useCountdown } from "@/components/tutor/stages";
import { PlanView } from "@/components/tutor/plan";
import { UnitMindMap } from "@/components/tutor/mindmap";
import { StructuresCard } from "@/components/lessons/structure";
import {
  STATUS_LABEL, Status, TQS, TUTOR, TestItem, TutorQ, buildTest, fmtDue, sinceCheckpoint, lastScore, markLabel, masterEquations, qLabel, statusOf, unitStats, useTutor, vaultList,
} from "@/lib/tutor/store";

const TABS = [["today", "Today"], ["plan", "Plan"], ["test", "Quick test"], ["maps", "Mind maps"], ["all", "All questions"], ["sheet", "Morning sheet"], ["mock", "Mock"], ["sprint", "Diagram sprint"]] as const;
type Tab = (typeof TABS)[number][0];
const ROMAN = ["I", "II", "III", "IV", "V"];

export default function TutorHome() {
  const [tab, setTab] = React.useState<Tab>("today");
  React.useEffect(() => {
    const read = () => { const h = window.location.hash.slice(1) as Tab; if (TABS.some(([k]) => k === h)) setTab(h); };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);
  const pick = (t: Tab) => { setTab(t); history.replaceState(null, "", `#${t}`); };
  const [autoTest, setAutoTest] = React.useState(false);
  const store = useTutor();
  const days = Math.max(0, Math.ceil((+new Date(TUTOR.exam + "T10:00:00") - Date.now()) / 86400e3));
  const ready = TQS.filter((q) => statusOf(store.q[q.id]) === "ready").length;
  return (
    <ReaderRoot className="-mx-2 sm:mx-0">
      <div className="mx-auto max-w-[980px] px-4 py-6 sm:px-6 space-y-6">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="rd-label">{TUTOR.subject} · exam {new Date(TUTOR.exam).toLocaleDateString([], { day: "numeric", month: "short" })}{days > 0 ? ` · ${days} day${days > 1 ? "s" : ""} left` : ""}</p>
            <h1 className="rd-title text-[2em]">Chemistry Tutor</h1>
            <p className="rd-muted">Understand it, practise it, recall it, prove it. {TQS.length} slip questions.</p>
          </div>
          <div className="text-right"><p className="rd-title text-[1.8em] tabular-nums">{ready}/{TQS.length}</p><p className="rd-label">exam-ready</p></div>
        </header>
        <div className="grid grid-cols-5 gap-2">
          {[1, 2, 3, 4, 5].map((u) => {
            const s = unitStats(store, u);
            return (
              <div key={u} className="rd-card p-3 min-w-0">
                <p className="rd-label truncate">Unit {ROMAN[u - 1]}</p>
                <p className="tabular-nums font-semibold">{s.ready}/{s.total}</p>
                <div className="rd-track mt-1"><div style={{ width: `${(100 * (s.ready + s.learning * 0.4)) / s.total}%` }} /></div>
              </div>
            );
          })}
        </div>
        <nav className="tu-stages">{TABS.map(([k, l]) => <button key={k} type="button" className={cn("tu-stage", tab === k && "is-on")} onClick={() => pick(k)}>{l}</button>)}</nav>
        {tab === "today" && <Today onCheckpoint={() => { setAutoTest(true); pick("test"); }} />}
        {tab === "plan" && <PlanView />}
        {tab === "maps" && <Maps />}
        {tab === "test" && <TestTab auto={autoTest} onAutoUsed={() => setAutoTest(false)} />}
        {tab === "all" && <AllQs />}
        {tab === "sheet" && <Sheet />}
        {tab === "mock" && <Mock />}
        {tab === "sprint" && <Sprint />}
      </div>
    </ReaderRoot>
  );
}

function QRow({ q, note }: { q: TutorQ; note?: string }) {
  const store = useTutor();
  const p = store.q[q.id];
  const st = statusOf(p);
  const ls = lastScore(p);
  return (
    <Link href={`/tutor/${q.id}`} className="rd-row flex items-center gap-3 rounded-xl px-3 py-2.5">
      <span className={cn("tu-dot", `is-${st}`, p?.illusion && "is-illusion")} />
      <div className="min-w-0 flex-1">
        <p className="rd-label">{qLabel(q)}{q.ext ? " · +10M" : ""}{note ? ` · ${note}` : ""}</p>
        <p className="truncate"><TI text={q.q} noBlur /></p>
      </div>
      {ls !== null && <span className={cn("rd-grade", ls >= 0.9 ? "g" : ls >= 0.6 ? "w" : "b")}>{Math.round(ls * 100)}%</span>}
      <ArrowRight className="h-4 w-4 flex-none rd-muted" />
    </Link>
  );
}

function Today({ onCheckpoint }: { onCheckpoint: () => void }) {
  const store = useTutor();
  const since = sinceCheckpoint(store);
  const now = new Date();
  const due = TQS.filter((q) => { const p = store.q[q.id]; return p?.due && new Date(p.due) <= now; })
    .sort((a, b) => (+!!store.q[b.id].illusion - +!!store.q[a.id].illusion) || ((lastScore(store.q[a.id]) ?? 0) - (lastScore(store.q[b.id]) ?? 0)));
  const fresh = TQS.filter((q) => !store.q[q.id]?.sessions.length);
  const later = TQS.filter((q) => { const p = store.q[q.id]; return p?.due && new Date(p.due) > now; }).sort((a, b) => +new Date(store.q[a.id].due!) - +new Date(store.q[b.id].due!));
  const next = due[0] ?? fresh[0];
  const late = now.getHours() >= 21 && now.getDate() === 22 && now.getMonth() === 11;
  return (
    <div className="space-y-5">
      {since.length >= 3 && (
        <section className="rd-card p-5 space-y-2" style={{ boxShadow: "inset 0 0 0 1.5px var(--r-accent)" }}>
          <p className="rd-label">Checkpoint</p>
          <p className="rd-h">Test yourself on the last {since.length} questions</p>
          <p className="rd-muted">About 5 minutes, mixed up: reactions, steps, whys. Testing after a gap is what makes it stick.</p>
          <button type="button" className="rd-primary" onClick={onCheckpoint}>Start the checkpoint</button>
        </section>
      )}
      {late && <p className="rd-note">It's after 9 pm before the exam: reviews only, no new questions. Then sleep. Sleep is when today's recall sets in.</p>}
      {next && (
        <Link href={`/tutor/${next.id}`} className="rd-card rd-hover block p-5">
          <p className="rd-label">{due.length ? (store.q[next.id]?.illusion ? "Up next · illusion alert" : "Up next · review due") : "Up next · new question"}</p>
          <p className="rd-h mt-1"><TI text={next.q} noBlur /></p>
          <p className="rd-muted mt-1">{qLabel(next)} · {next.unitName}</p>
          <span className="rd-primary mt-3">Start <ArrowRight className="h-4 w-4" /></span>
        </Link>
      )}
      {due.length > 1 && <section className="space-y-1"><p className="rd-label px-3">Reviews due ({due.length})</p>{due.slice(1).map((q) => <QRow key={q.id} q={q} />)}</section>}
      {fresh.length > 0 && <section className="space-y-1"><p className="rd-label px-3">New, in order ({fresh.length} left)</p>{fresh.slice(due.length ? 0 : 1, 6).map((q) => <QRow key={q.id} q={q} />)}</section>}
      {later.length > 0 && <section className="space-y-1"><p className="rd-label px-3">Coming back later</p>{later.slice(0, 8).map((q) => <QRow key={q.id} q={q} note={fmtDue(store.q[q.id].due)} />)}</section>}
      <section className="rd-soft p-4 text-[15px] space-y-1">
        <p className="rd-label">How to use this</p>
        <p>Open the card at the top. Go through Understand → Exam answer → Practice → Recall. Recall on paper, bet your confidence, then mark each point. Misses come back in 20 minutes, then in 3 hours, then tomorrow morning.</p>
      </section>
    </div>
  );
}

const FILTERS: [string, string][] = [["all", "All"], ["new", "Not started"], ["learning", "Learning"], ["ready", "Exam-ready"], ["ext", "+10M"], ["fig", "Diagrams"], ["num", "Numericals"], ["shaky", "Shaky / illusion"]];
function AllQs() {
  const store = useTutor();
  const [unit, setUnit] = React.useState(0);
  const [f, setF] = React.useState("all");
  const list = TQS.filter((q) => {
    const p = store.q[q.id]; const st: Status = statusOf(p); const ls = lastScore(p);
    if (unit && q.unit !== unit) return false;
    if (f === "new" || f === "learning" || f === "ready") return st === f;
    if (f === "ext") return !!q.ext;
    if (f === "fig") return q.figs.length > 0;
    if (f === "num") return !!q.num;
    if (f === "shaky") return !!p?.illusion || (ls !== null && ls < 0.9);
    return true;
  });
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1.5">
        <button type="button" className={cn("rd-pill", !unit && "is-on")} onClick={() => setUnit(0)}>All units</button>
        {[1, 2, 3, 4, 5].map((u) => <button key={u} type="button" className={cn("rd-pill", unit === u && "is-on")} onClick={() => setUnit(u)}>Unit {ROMAN[u - 1]}</button>)}
      </div>
      <div className="flex flex-wrap gap-1.5">{FILTERS.map(([k, l]) => <button key={k} type="button" className={cn("rd-pill", f === k && "is-on")} onClick={() => setF(k)}>{l}</button>)}</div>
      <div className="space-y-0.5">{list.map((q) => <QRow key={q.id} q={q} note={STATUS_LABEL[statusOf(store.q[q.id])]} />)}</div>
      {!list.length && <p className="rd-muted px-3">Nothing here yet.</p>}
    </div>
  );
}

function Sheet() {
  const store = useTutor();
  const v = vaultList(store).slice(0, 40);
  const eqs = masterEquations();
  const [u, setU] = React.useState(0);
  return (
    <div className="space-y-6">
      <StructuresCard />
      <section className="rd-card p-5 space-y-3">
        <h2 className="rd-h">Your leaks</h2>
        <p className="rd-muted text-[15px]">Every point you missed or only partly got, most-missed first. Read these on exam morning.</p>
        {!v.length ? <p className="rd-muted">Nothing yet. Misses from Recall and Practice land here automatically.</p> : (
          <ul className="space-y-2">{v.map(([k, it]) => { const q = TQS.find((x) => x.id === it.qid); return (
            <li key={k} className="rd-soft px-3 py-2">
              <p className="rd-label">{q ? qLabel(q) : ""} · missed {it.miss}×{it.last === "got" ? " · fixed last time" : ""}</p>
              <p><TI text={it.text} noBlur /></p>
            </li>); })}</ul>
        )}
      </section>
      <section className="rd-card p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="rd-h">Master equations</h2>
          <div className="flex flex-wrap gap-1.5">
            <button type="button" className={cn("rd-pill", !u && "is-on")} onClick={() => setU(0)}>All</button>
            {[1, 2, 3, 4, 5].map((x) => <button key={x} type="button" className={cn("rd-pill", u === x && "is-on")} onClick={() => setU(x)}>{ROMAN[x - 1]}</button>)}
          </div>
        </div>
        {eqs.filter((e) => !u || e.q.unit === u).map(({ q, eqs }) => (
          <div key={q.id} className="space-y-1">
            <p className="rd-label">{qLabel(q)}</p>
            {eqs.map((e, i) => <p key={i} className="tu-eq !my-0.5"><TI text={e} noBlur /></p>)}
          </div>
        ))}
      </section>
    </div>
  );
}

function pickMock(seed: number) {
  let s = seed;
  const r = () => { s = (s * 16807) % 2147483647; return s; };
  const laqs = [1, 2, 3, 4, 5].map((u) => { const c = TQS.filter((q) => q.unit === u && q.kind === "laq"); return c[r() % c.length]; });
  const saqs = TQS.filter((q) => q.kind === "saq");
  const a = saqs[r() % saqs.length]; let b = saqs[r() % saqs.length]; if (b === a) b = saqs[(saqs.indexOf(a) + 1) % saqs.length];
  return [a, b, ...laqs];
}
function Mock() {
  const [seed, setSeed] = React.useState<number | null>(null);
  const [i, setI] = React.useState(0);
  const [scores, setScores] = React.useState<number[]>([]);
  const set = React.useMemo(() => (seed ? pickMock(seed) : []), [seed]);
  if (!seed) return (
    <section className="rd-card p-5 space-y-3">
      <h2 className="rd-h">Mock paper</h2>
      <p>2 short answers (2 min each) and one long answer from every unit (8 min each): about 44 minutes, like a third of the paper at exam speed.</p>
      <p className="rd-muted text-[15px]">Write on paper. After each one, mark yourself against the checklist. Results count as recall sessions.</p>
      <button type="button" className="rd-primary" onClick={() => { setSeed((Date.now() % 2147483646) + 1); setI(0); setScores([]); }}>Start a mock</button>
    </section>
  );
  if (i >= set.length) {
    const avg = scores.reduce((a, b) => a + b, 0) / Math.max(1, scores.length);
    return (
      <section className="rd-card p-5 space-y-3">
        <h2 className="rd-h">Mock done · {Math.round(avg * 100)}%</h2>
        <ul className="space-y-1">{set.map((q, j) => <li key={q.id} className="flex justify-between gap-3"><span>{qLabel(q)}</span><span className="tabular-nums">{Math.round((scores[j] ?? 0) * 100)}%</span></li>)}</ul>
        <button type="button" className="rd-pill" onClick={() => setSeed(null)}>New mock</button>
      </section>
    );
  }
  const q = set[i];
  return (
    <div className="space-y-3">
      <p className="rd-label">Question {i + 1} of {set.length} · {qLabel(q)}</p>
      <Recall key={q.id + seed} q={q} mock onSaved={(sc) => setScores((s) => [...s, sc])} />
      {scores.length > i && <button type="button" className="rd-primary" onClick={() => setI(i + 1)}>Next question →</button>}
    </div>
  );
}

function Sprint() {
  const figs = TQS.flatMap((q) => (q.answer + "\n" + (q.ext ?? "")).split("\n").filter((l) => l.trim().startsWith("FIG:")).map((l) => {
    const [f, cap] = l.trim().slice(4).split("|"); const files = f.split(",").map((x) => x.trim());
    return { q, files, cap: (cap ?? "").trim(), labels: files.flatMap((x) => q.labels[x] ?? []) };
  })).filter((x) => x.labels.length > 0 || x.q.type === "diagram");
  const [i, setI] = React.useState(0);
  const [phase, setPhase] = React.useState<"draw" | "check">("draw");
  const [run, setRun] = React.useState(false);
  const left = useCountdown(120, run);
  React.useEffect(() => { if (left === 0) { setRun(false); setPhase("check"); } }, [left]);
  const f = figs[i % figs.length];
  if (!f) return <p className="rd-muted">No diagrams yet.</p>;
  return (
    <section className="rd-card p-5 space-y-3">
      <p className="rd-label">Diagram {(i % figs.length) + 1} of {figs.length} · {qLabel(f.q)}</p>
      <h2 className="rd-h">{f.cap}</h2>
      {phase === "draw" ? (
        <>
          <p className="rd-muted">Draw it on paper with every label in 2 minutes.</p>
          <p className="tu-clock">{mmss(left)}</p>
          <div className="flex gap-2">{!run ? <button type="button" className="rd-primary" onClick={() => setRun(true)}>Start 2:00</button> : <button type="button" className="rd-pill" onClick={() => { setRun(false); setPhase("check"); }}>Done, show the figure</button>}</div>
        </>
      ) : (
        <>
          <p className="rd-muted text-[15px]">Tap each label you drew correctly. Untapped labels go to your morning sheet when you move on.</p>
          <SprintCheck key={i} f={f} onNext={() => { setI(i + 1); setPhase("draw"); }} />
        </>
      )}
    </section>
  );
}
function SprintCheck({ f, onNext }: { f: { q: TutorQ; files: string[]; cap: string; labels: string[] }; onNext: () => void }) {
  const got = React.useRef<Record<string, boolean>>({});
  return (
    <>
      <Figure files={f.files} cap={f.cap} labels={f.labels} onLabel={(l, g) => { got.current[l] = g; }} />
      <button type="button" className="rd-primary" onClick={() => { for (const l of f.labels) markLabel(f.q.id, f.files[0], l, got.current[l] ? "got" : "miss"); onNext(); }}>Next diagram →</button>
    </>
  );
}

function TestTab({ auto, onAutoUsed }: { auto: boolean; onAutoUsed: () => void }) {
  const store = useTutor();
  const [run, setRun] = React.useState<{ items: TestItem[]; title: string } | null>(null);
  const since = sinceCheckpoint(store);
  const studied = TQS.filter((q) => { const p = store.q[q.id]; return p?.learnDone || p?.examRead || p?.sessions.length; });
  const start = (qs: TutorQ[], title: string, max = 10) => setRun({ items: buildTest(qs, max), title });
  React.useEffect(() => { if (auto) { onAutoUsed(); if (since.length) start(since, "Checkpoint"); } }, [auto]); // eslint-disable-line react-hooks/exhaustive-deps
  if (run) return <QuickTest items={run.items} title={run.title} onExit={() => setRun(null)} />;
  const tests = store.tests ?? [];
  return (
    <div className="space-y-4">
      <section className="rd-card p-5 space-y-3">
        <h2 className="rd-h">Quick test</h2>
        <p className="rd-muted text-[15px]">Short mixed tests from what you've studied: complete the reaction, put steps in order, explain why, plus a few quick checks. Every miss goes to your morning sheet.</p>
        <div className="grid gap-2 sm:grid-cols-2">
          <button type="button" className="rd-opt" disabled={!since.length} style={{ opacity: since.length ? 1 : 0.5 }} onClick={() => start(since, "Checkpoint")}>
            <strong>Just studied</strong><span className="rd-muted block text-[14px]">{since.length ? `${since.length} question${since.length > 1 ? "s" : ""} since your last test` : "Nothing new since your last test"}</span>
          </button>
          <button type="button" className="rd-opt" disabled={!studied.length} style={{ opacity: studied.length ? 1 : 0.5 }} onClick={() => start(studied, "Mixed review", 12)}>
            <strong>Everything studied so far</strong><span className="rd-muted block text-[14px]">{studied.length} questions, mixed across units</span>
          </button>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {[1, 2, 3, 4, 5].map((u) => { const qs = TQS.filter((q) => q.unit === u); return <button key={u} type="button" className="rd-pill" onClick={() => start(qs, `Unit ${ROMAN[u - 1]} test`)}>Unit {ROMAN[u - 1]} test</button>; })}
        </div>
      </section>
      {tests.length > 0 && (
        <section className="rd-card p-5 space-y-2">
          <p className="rd-label">Your tests</p>
          <ul className="space-y-1">{tests.slice(-8).reverse().map((t, i) => <li key={i} className="flex justify-between gap-3"><span>{new Date(t.at).toLocaleString([], { weekday: "short", hour: "numeric", minute: "2-digit" })}</span><span className={cn("rd-grade", t.score >= 0.9 ? "g" : t.score >= 0.6 ? "w" : "b")}>{Math.round(t.score * 100)}% · {t.n}</span></li>)}</ul>
        </section>
      )}
    </div>
  );
}

function Maps() {
  const [u, setU] = React.useState(1);
  return (
    <section className="rd-card p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="rd-h">Mind maps</h2>
        <div className="flex flex-wrap gap-1.5">{[1, 2, 3, 4, 5].map((x) => <button key={x} type="button" className={cn("rd-pill", u === x && "is-on")} onClick={() => setU(x)}>Unit {ROMAN[x - 1]}</button>)}</div>
      </div>
      <p className="rd-muted text-[15px]">The whole unit on one screen: every question, and what each answer must contain. Look at it, close your eyes, and walk through it. Tap a question to open it.</p>
      <UnitMindMap key={u} unit={u} />
    </section>
  );
}
