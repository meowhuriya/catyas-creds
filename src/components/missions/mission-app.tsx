"use client";

import * as React from "react";
import Link from "next/link";
import { ReaderRoot } from "@/components/lessons/reader";
import { todayKey } from "@/lib/notes/study";
import {
  Anchor, CheckItem, EDC_EXAM, MState, MStore, Mission, MissionData, PLAN, addXp, dayOf, label, logMissionMinutes,
  nextMorning, readMissions, stOf, targetToday, tickTracker, updateMission, useMissions,
} from "@/lib/missions/store";
import { FigureBox, Inl, Md } from "./rich";
import { MissionLab, useWide } from "./mission-lab";

type View =
  | { name: "home" }
  | { name: "m"; id: string; step: number }
  | { name: "review" } | { name: "quick" } | { name: "mock" } | { name: "sheet" };

/* Five stages. Each maps onto the stored step flags, so earlier progress keeps counting:
   0 learn · 5 visualise (new) · 1 story · 2 must-know + 3 draw · 4 write */
const STAGES: { name: string; steps: number[] }[] = [
  { name: "Learn", steps: [0] }, { name: "Visualise", steps: [5] }, { name: "Understand", steps: [1] },
  { name: "Practice", steps: [2, 3] }, { name: "Exam answer", steps: [4] },
];
const stageDone = (st: MState, q: Mission, i: number) =>
  STAGES[i].steps.every((s) => st.steps[s] || (s === 3 && !q.figs.length) || (s === 5 && !q.links.some((l) => l.lab)));
const KIND: Record<CheckItem["k"], string> = { head: "Heading", point: "Point", eq: "Equation", box: "Final result", fig: "Diagram", row: "Table row" };

function seeded<T>(a: T[], seed: number): T[] { const r = a.slice(); let s = seed || 7; for (let i = r.length - 1; i > 0; i--) { s = (s * 16807) % 2147483647; const j = s % (i + 1); [r[i], r[j]] = [r[j], r[i]]; } return r; }
function hash(str: string) { let h = 7; for (const c of str) h = (h * 31 + c.charCodeAt(0)) % 2147483647; return h || 11; }
const pad = (n: number) => String(n).padStart(2, "0");

/* ---------- toasts & confetti ---------- */
type Toast = { id: number; text: string };
const ToastCtx = React.createContext<(t: string) => void>(() => {});
const useToast = () => React.useContext(ToastCtx);
function confetti() {
  if (typeof window === "undefined" || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
  const c = document.createElement("div"); c.className = "ms-confetti";
  const cols = ["#4f46e5", "#8b85ff", "#15803d", "#0ea5e9", "#a78bfa"];
  c.innerHTML = Array.from({ length: 34 }, (_, i) => `<i style="left:${Math.random() * 100}%;background:${cols[i % 5]};animation-delay:${Math.random() * 0.35}s"></i>`).join("");
  document.body.appendChild(c); setTimeout(() => c.remove(), 1900);
}

/* ---------- study clock: counts towards Focus, calls 50/10 breaks ---------- */
function useStudyClock(active: boolean) {
  const toast = useToast();
  const [mins, setMins] = React.useState(0);
  React.useEffect(() => {
    if (!active) return;
    let since = 0;
    const t = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      logMissionMinutes(1);
      since++; setMins((m) => m + 1);
      if (since === 50) { toast("50 minutes done. Take a 10-minute break."); since = 0; }
    }, 60_000);
    return () => clearInterval(t);
  }, [active, toast]);
  return mins;
}

export default function MissionApp() {
  const [data, setData] = React.useState<MissionData | null>(null);
  const [err, setErr] = React.useState(false);
  const [view, setView] = React.useState<View>({ name: "home" });
  const [toasts, setToasts] = React.useState<Toast[]>([]);
  const store = useMissions();
  const push = React.useCallback((text: string) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, text }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 2000);
  }, []);
  React.useEffect(() => {
    fetch("/data/edc-missions.json").then((r) => r.json()).then(setData).catch(() => setErr(true));
  }, []);
  const go = React.useCallback((v: View) => { setView(v); window.scrollTo({ top: 0 }); }, []);
  const studying = view.name !== "home" && view.name !== "sheet";
  const mins = useStudyClock(studying);

  return (
    <ToastCtx.Provider value={push}>
      <ReaderRoot className="-mx-2 sm:mx-0 ms-root">
        <div className="ms-wrap">
          {err ? <p className="ms-card">Couldn&apos;t load the missions. Please reload the page.</p>
            : !data ? <p className="rd-muted">Loading your missions…</p>
            : <Router data={data} store={store} view={view} go={go} mins={mins} />}
        </div>
        <div className="ms-toasts" aria-live="polite">{toasts.map((t) => <div key={t.id} className="ms-toast">{t.text}</div>)}</div>
      </ReaderRoot>
    </ToastCtx.Provider>
  );
}

type P = { data: MissionData; store: MStore; go: (v: View) => void; mins: number };
function Router({ view, ...p }: P & { view: View }) {
  const byId = React.useMemo(() => Object.fromEntries(p.data.questions.map((q) => [q.id, q])), [p.data]);
  if (view.name === "m" && byId[view.id]) return <MissionView {...p} q={byId[view.id]} step={view.step} />;
  if (view.name === "review") return <ReviewView {...p} />;
  if (view.name === "quick") return <QuickView {...p} />;
  if (view.name === "mock") return <MockView {...p} />;
  if (view.name === "sheet") return <SheetView {...p} />;
  return <HomeView {...p} />;
}

/* ---------- helpers on the store ---------- */
const doneSteps = (s: MStore, q: Mission) => STAGES.filter((_, i) => stageDone(stOf(s, q.id), q, i)).length;
const firstTodo = (s: MStore, q: Mission) => { const st = stOf(s, q.id); for (let i = 0; i < 5; i++) if (!stageDone(st, q, i)) return i; return 4; };
const nextMission = (s: MStore, Q: Mission[]) => Q.find((q) => stOf(s, q.id).lvl < 2) || null;
const dueList = (s: MStore, Q: Mission[]) => Q.filter((q) => { const st = stOf(s, q.id); return st.lvl >= 2 && st.due && st.due <= Date.now(); });
function countdown() { const ms = +new Date(EDC_EXAM) - Date.now(); if (ms <= 0) return "Exam day"; const h = Math.floor(ms / 3.6e6); return `${Math.floor(h / 24)}d ${h % 24}h to the exam`; }
function finishStep(q: Mission, i: number, xp: number) {
  updateMission(q.id, (m) => {
    const steps = { ...m.steps, [i]: true };
    const lvl = m.lvl < 1 && steps[0] && steps[1] ? 1 : m.lvl;
    return { ...m, steps, lvl, at: m.at || todayKey() };
  }, xp);
}

/* ---------- home ---------- */
function HomeView({ data, store, go }: P) {
  const Q = data.questions;
  const nm = nextMission(store, Q), due = dueList(store, Q);
  const written = Q.filter((q) => stOf(store, q.id).lvl >= 2).length, mastered = Q.filter((q) => stOf(store, q.id).lvl >= 3).length;
  const tgt = targetToday(), left = Math.max(0, tgt - written), learned = Q.filter((q) => stOf(store, q.id).steps[2]).length;
  const t = todayKey(), xp = store.xp || 0, started = nm ? doneSteps(store, nm) > 0 : false;
  return (
    <>
      <header className="ms-top">
        <div className="ms-title"><p className="rd-label">EDC · EC104ES · 49 slip questions</p><h1 className="rd-title">Missions</h1></div>
        <div className="ms-chips"><span className="ms-chip">{countdown()}</span><span className="ms-chip">{(store.days || []).length} study day{(store.days || []).length === 1 ? "" : "s"}</span></div>
      </header>
      <div className="ms-grid2">
        <section className="ms-hero">
          {nm ? (
            <>
              <p className="ms-hero-k">Mission {Q.indexOf(nm) + 1} of {Q.length}{started ? ` · ${doneSteps(store, nm)} of 5 steps done` : ""}</p>
              <h2><Inl t={nm.q} /></h2>
              <div className="ms-meta"><span>{label(nm)} · {nm.marks} marks</span><span>about {nm.min} min</span></div>
              <div className="ms-meta">{STAGES.map((x) => <span key={x.name}>{x.name}</span>)}</div>
              <div><button className="ms-btn ms-sun" onClick={() => go({ name: "m", id: nm.id, step: firstTodo(store, nm) })}>{started ? "Continue" : "Start this mission"}</button></div>
            </>
          ) : (
            <>
              <h2>All 49 answers written.</h2><p>Now: reviews, quick fire and the mock paper until Monday.</p>
              <div><button className="ms-btn ms-sun" onClick={() => go({ name: "mock" })}>Mock paper</button></div>
            </>
          )}
        </section>
        <aside className="ms-side">
          <div className="ms-card">
            <div className="ms-kv"><b>Today</b><span>{left ? `${left} more to write` : tgt ? "Goal reached" : ""}</span></div>
            <div className="ms-bar"><i style={{ width: `${Math.min(100, (written / Math.max(1, tgt || 49)) * 100)}%` }} /></div>
            <div className="ms-plan">{PLAN.map(([d, n, txt, k]) => <div key={d} className={d === t ? "now" : ""}><b>{n}</b><span>{txt}{k ? ` · ${k} written` : ""}</span></div>)}</div>
            <p className="ms-small">Written: {written} of 49 · mastered: {mastered}</p>
          </div>
          <div className="ms-card">
            <div className="ms-kv"><b>Review</b><span>{due.length} due now</span></div>
            <p className="ms-small">Answers you wrote earlier come back to be written again from memory. This is what makes them stick for Monday.</p>
            <div className="ms-row">
              <button className={`ms-btn ms-sm ${due.length ? "ms-pink" : "ms-ghost"}`} disabled={!due.length} onClick={() => go({ name: "review" })}>{due.length ? `Review ${due.length} now` : "Nothing due yet"}</button>
              <button className="ms-btn ms-sm ms-ghost" disabled={!learned} onClick={() => go({ name: "quick" })}>Quick fire</button>
            </div>
          </div>
          <div className="ms-card">
            <div className="ms-kv"><b>Revise</b><span>{xp} XP</span></div>
            <div className="ms-row">
              <button className="ms-btn ms-sm ms-ghost" onClick={() => go({ name: "sheet" })}>Exam sheet</button>
              <button className="ms-btn ms-sm ms-ghost" disabled={!written} onClick={() => go({ name: "mock" })}>Mock paper</button>
            </div>
            <p className="ms-small">Mission minutes count towards your hours in <Link href="/focus" className="rd-accent">Focus</Link>, and a 90%+ answer ticks it in the <Link href="/tracker" className="rd-accent">Question tracker</Link>.</p>
          </div>
        </aside>
      </div>
      <div className="ms-board">
        <div className="ms-legend"><span><i />Not started</span><span><i className="l1" />Learned</span><span><i className="l2" />Written from memory</span><span><i className="l3" />Mastered (written again on a later day)</span></div>
        {[1, 2, 3, 4, 5].map((u) => {
          const qs = Q.filter((q) => q.unit === u);
          return (
            <section key={u} className="ms-unit">
              <h3>Unit {u} <small>{qs[0]?.unitName} · {qs.filter((q) => stOf(store, q.id).lvl >= 2).length}/{qs.length} written</small></h3>
              <div className="ms-tiles">
                {qs.map((q) => (
                  <button key={q.id} className={`ms-tile l${stOf(store, q.id).lvl}${nm && nm.id === q.id ? " next" : ""}`} onClick={() => go({ name: "m", id: q.id, step: firstTodo(store, q) })}>
                    <b>{label(q)}</b><span><Inl t={q.q.replace(/\*\*/g, "")} /></span>
                  </button>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </>
  );
}

/* ---------- mission ---------- */
function TopBar({ go, children, mins }: { go: P["go"]; children?: React.ReactNode; mins: number }) {
  return (
    <div className="ms-mtop">
      <button className="ms-back" onClick={() => go({ name: "home" })}>‹ Missions</button>
      <div className="ms-chips" style={{ justifyContent: "center" }}>{children}</div>
      <span className="ms-mins">{mins} min this session</span>
    </div>
  );
}

function MissionView({ data, store, go, mins, q, step }: P & { q: Mission; step: number }) {
  const st = stOf(store, q.id);
  const setStep = (s: number) => go({ name: "m", id: q.id, step: s });
  const Q = data.questions;
  return (
    <>
      <div className="ms-mtop">
        <button className="ms-back" onClick={() => go({ name: "home" })}>‹ Missions</button>
        <nav className="ms-stepper" aria-label="Mission stages">
          {STAGES.map((x, i) => (
            <React.Fragment key={x.name}>
              {i > 0 && <span className="sep" />}
              <button className={`${i === step ? "cur" : ""} ${stageDone(st, q, i) ? "done" : ""}`} aria-current={i === step ? "step" : undefined} onClick={() => setStep(i)}>
                <span className="n">{stageDone(st, q, i) ? "✓" : i + 1}</span><span className="t">{x.name}</span>
              </button>
            </React.Fragment>
          ))}
        </nav>
        <span className="ms-mins">{mins} min this session</span>
      </div>
      <div className="ms-head">
        <div><p className="ms-crumb">Unit {q.unit}: {q.unitName} · Mission {Q.indexOf(q) + 1} of {Q.length}</p><h1 className="ms-h1"><Inl t={q.q} /></h1></div>
        <span className="ms-qchip">{label(q)} · {q.marks} marks · about {q.min} min</span>
      </div>
      {step === 0 && <Learn key={`l-${q.id}`} q={q} store={store} onDone={() => { finishStep(q, 0, 20); setStep(1); }} />}
      {step === 1 && <Visualise key={`v-${q.id}`} q={q} onDone={() => { finishStep(q, 5, 10); setStep(2); }} />}
      {step === 2 && <Understand key={`s-${q.id}`} q={q} onDone={(xp) => { finishStep(q, 1, xp); setStep(3); }} />}
      {step === 3 && <Practice key={`p-${q.id}`} q={q} store={store} onDone={() => setStep(4)} />}
      {step === 4 && <Write key={`w-${q.id}`} q={q} store={store} mode="mission" onBack={() => go({ name: "home" })}
        onNext={() => { const s = readMissions(); const nm = nextMission(s, Q); if (nm) go({ name: "m", id: nm.id, step: firstTodo(s, nm) }); else go({ name: "home" }); }} />}
    </>
  );
}

/* ---------- visualise: every lab scene of this answer, big ---------- */
function Visualise({ q, onDone }: { q: Mission; onDone: () => void }) {
  const scenes = React.useMemo(() => q.links.map((l, i) => ({ l, i })).filter((x) => x.l.lab), [q]);
  const [s, setS] = React.useState(0);
  const [seen, setSeen] = React.useState<number[]>([0]);
  if (!scenes.length) {
    return <div className="ms-card"><p className="ms-dq">This answer has no lab.</p><p className="ms-small">Nothing to watch for this one, so go straight on.</p><div><button className="ms-btn" onClick={onDone}>Continue to Understand</button></div></div>;
  }
  const cur = scenes[s];
  const to = (k: number) => { setS(k); setSeen((v) => (v.includes(k) ? v : [...v, k])); };
  return (
    <div className="ms-vis">
      <div className="ms-card">
        <p className="ms-small">Watch it happen · scene {s + 1} of {scenes.length}</p>
        <h2 className="ms-h2"><Inl t={cur.l.t} /></h2>
        <p className="ms-lead"><Inl t={cur.l.gist} /></p>
        <ol className="ms-scenes">
          {scenes.map((x, k) => <li key={k}><button className={k === s ? "cur" : seen.includes(k) ? "seen" : ""} onClick={() => to(k)}><span>{seen.includes(k) && k !== s ? "✓" : k + 1}</span><Inl t={x.l.t} /></button></li>)}
        </ol>
        <p className="ms-small">Play, Step and Slow let you replay the moment. Expand makes the lab full screen.</p>
        <div className="ms-row"><button className="ms-btn ms-ghost" disabled={!s} onClick={() => to(s - 1)}>Previous</button><span className="grow" />
          {s < scenes.length - 1 ? <button className="ms-btn" onClick={() => to(s + 1)}>Next scene</button> : <button className="ms-btn" onClick={onDone}>Continue to Understand</button>}</div>
      </div>
      <MissionLab spec={cur.l.lab!} k={`v-${q.id}-${cur.i}`} />
    </div>
  );
}

/* ---------- understand: the big idea, then rebuild the chain ---------- */
function Understand({ q, onDone }: { q: Mission; onDone: (xp: number) => void }) {
  return (
    <div className="ms-stage">
      {q.big && <div className="ms-big"><small>The idea in one go</small><Inl t={q.big} /></div>}
      <Story q={q} onDone={onDone} />
    </div>
  );
}

/* ---------- practice: must-know facts, then diagrams ---------- */
function Practice({ q, store, onDone }: { q: Mission; store: MStore; onDone: () => void }) {
  const st = stOf(store, q.id), hasF = q.figs.length > 0;
  const [part, setPart] = React.useState<"recall" | "draw" | "done">(() => (!st.steps[2] ? "recall" : hasF && !st.steps[3] ? "draw" : "done"));
  return (
    <div className="ms-stage">
      <div className="ms-subtabs">
        <button aria-pressed={part === "recall"} onClick={() => setPart("recall")}>Recall the must-know facts</button>
        {hasF && <button aria-pressed={part === "draw"} onClick={() => setPart("draw")}>Draw the diagrams</button>}
      </div>
      {part === "recall" && <Must key={`m-${q.id}`} q={q} onDone={() => { finishStep(q, 2, 10); if (!hasF) { finishStep(q, 3, 0); setPart("done"); } else setPart("draw"); }} />}
      {part === "draw" && <Draw key={`d-${q.id}`} q={q} onDone={() => { finishStep(q, 3, 15); setPart("done"); }} />}
      {part === "done" && (
        <div className="ms-card"><p className="ms-dq">Practice done.</p><p className="ms-small">You recalled every must-know fact{hasF ? " and drew every diagram" : ""} from memory. Now write the whole answer.</p><div><button className="ms-btn" onClick={onDone}>Continue to Exam answer</button></div></div>
      )}
    </div>
  );
}

function Chain({ q, upto, todo = true }: { q: Mission; upto: number; todo?: boolean }) {
  return (
    <div className="ms-chain">
      {q.links.map((l, k) => k < upto
        ? <div key={k}><b>{k + 1}</b><span><Inl t={l.gist} /></span></div>
        : todo ? <div key={k} className="todo"><b>{k + 1}</b><span>{k === upto ? "you're learning this one now" : "coming up"}</span></div> : null)}
    </div>
  );
}

function Learn({ q, store, onDone }: { q: Mission; store: MStore; onDone: () => void }) {
  const st = stOf(store, q.id), n = q.links.length;
  const [i, setI] = React.useState(() => (st.steps[0] ? 0 : Math.min(st.link || 0, n - 1)));
  const [wrong, setWrong] = React.useState<number[]>([]);
  const [solved, setSolved] = React.useState(false);
  const toast = useToast();
  const L = q.links[i];
  const opts = React.useMemo(() => (L.check ? seeded(L.check.opts, hash(q.id + i)) : []), [L, q.id, i]);
  React.useEffect(() => { setWrong([]); setSolved(!L.check); }, [i, L]);
  const advance = () => {
    updateMission(q.id, (m) => ({ ...m, link: Math.max(m.link || 0, i + 1) }));
    if (i < n - 1) { setI(i + 1); window.scrollTo({ top: 0 }); } else onDone();
  };
  const pick = (k: number) => {
    if (solved || wrong.includes(k)) return;
    if (opts[k].ok) { setSolved(true); if (!wrong.length) { addXp(5); toast("+5 XP · first try"); } }
    else setWrong((w) => [...w, k]);
  };
  const rightIdx = opts.findIndex((o) => o.ok);
  const wide = useWide();
  const lab = L.lab ? <MissionLab spec={L.lab} k={`${q.id}-${i}`} /> : null;
  return (
    <>
      <div className={`ms-learn${lab ? " has-lab" : ""}`}>
        <div className="ms-card">
          {i === 0 && q.need && (
            <div className="ms-intro">
              {q.need && <p className="ms-need"><b>Before you start:</b> <Inl t={q.need} /></p>}
              
            </div>
          )}
          <div className="ms-prog">{q.links.map((_, k) => <i key={k} className={k <= i ? "on" : ""} />)}</div>
          <p className="ms-small">Part {i + 1} of {n}</p>
          <p className="ms-ltitle"><Inl t={L.t} /></p>
          <div className="ms-lbody rd-prose"><Md text={L.body} figs={q.figs} /></div>
          {!wide && lab}
          <div className="ms-check">
            {L.check ? (
              <>
                <p className="ms-dq"><Inl t={L.check.p} /></p>
                <div className="ms-opts">
                  {opts.map((o, k) => (
                    <button key={k} className={`ms-opt${wrong.includes(k) ? " wrong" : ""}${solved && k === rightIdx ? " right" : ""}`} disabled={solved || wrong.includes(k)} onClick={() => pick(k)}><Inl t={o.t} /></button>
                  ))}
                </div>
                {!solved && wrong.length > 0 && <div className="ms-why no"><b>Not quite.</b> <Inl t={opts[wrong[wrong.length - 1]].why} /> Read the link above once more, then try again.</div>}
                {solved && <div className="ms-why ok"><b>Right.</b> <Inl t={opts[rightIdx].why} /></div>}
              </>
            ) : null}
            {solved && (
              <>
                <div className="ms-gist"><small>Part {i + 1} added to your chain</small><Inl t={L.gist} /></div>
                <div><button className="ms-btn" onClick={advance}>{i < n - 1 ? "Next part" : "Continue to Visualise"}</button></div>
              </>
            )}
          </div>
        </div>
        <aside className="ms-aside">
          {wide && lab}
          <details className="ms-card ms-chainbox" open={!lab}><summary className="ms-small">Your chain so far. Each link you learn joins it, and the whole chain is your answer.</summary><Chain q={q} upto={Math.max(i, st.steps[0] ? n : 0)} /></details>
        </aside>
      </div>
      <div className="ms-nav"><button className="ms-btn ms-ghost" disabled={!i} onClick={() => setI(i - 1)}>Previous part</button></div>
    </>
  );
}

function Story({ q, onDone }: { q: Mission; onDone: (xp: number) => void }) {
  const n = q.links.length;
  const [mode, setMode] = React.useState<"show" | "build" | "done">("show");
  const [got, setGot] = React.useState(0);
  const [slips, setSlips] = React.useState(0);
  const [shake, setShake] = React.useState<number | null>(null);
  const [hint, setHint] = React.useState(false);
  const pile = React.useMemo(() => seeded(q.links.map((_, k) => k), hash(q.id + "story")), [q]);
  if (mode === "show" || n < 2) {
    return (
      <div className="ms-grid2">
        <div className="ms-card"><p className="ms-small">This is your whole answer, as a story. Read it top to bottom. Each line happens <b>because of</b> the one before.</p><Chain q={q} upto={n} todo={false} /></div>
        <div className="ms-side">
          {q.hook && <div className="ms-hook"><small>Memory hook: say it out loud</small><Inl t={q.hook} /></div>}
          <div className="ms-card"><p className="ms-small">Next you&apos;ll rebuild this chain from a jumbled pile. If you understand why each link leads to the next, the order is easy.</p>
            <button className="ms-btn" onClick={() => (n < 2 ? onDone(10) : setMode("build"))}>{n < 2 ? "Continue to Practice" : "Hide it and rebuild"}</button></div>
        </div>
      </div>
    );
  }
  const tap = (k: number) => {
    if (k === got) { const g = got + 1; setGot(g); setHint(false); if (g === n) setMode("done"); }
    else { setSlips((s) => s + 1); setShake(k); setHint(true); setTimeout(() => setShake(null), 450); }
  };
  return (
    <div className="ms-card ms-drill">
      <p className="ms-dq">Tap the links in the order they happen.</p>
      <div className="ms-picked">{q.links.slice(0, got).map((l, k) => <div key={k}><Inl t={l.gist} /></div>)}</div>
      {mode === "build" && <div className="ms-opts">{pile.filter((k) => k >= got).map((k) => <button key={k} className={`ms-opt${shake === k ? " wrong shake" : ""}`} onClick={() => tap(k)}><Inl t={q.links[k].gist} /></button>)}</div>}
      {hint && mode === "build" && <div className="ms-why no">Not yet. Ask yourself: what has to happen <b>first</b>, before this can happen?</div>}
      {mode === "done" && (
        <>
          <div className="ms-why ok">Chain rebuilt{slips ? ` (${slips} slip${slips > 1 ? "s" : ""}, that's fine)` : " with no slips"}.</div>
          <p><b>Now the most important minute:</b> look away and say the whole story out loud in your own words, link by link. That spoken story is your answer.</p>
          <div className="ms-row"><button className="ms-btn" onClick={() => onDone(slips ? 10 : 15)}>I said it: continue to Practice</button><button className="ms-btn ms-sm ms-ghost" onClick={() => { setGot(0); setSlips(0); setMode("build"); }}>Rebuild again</button></div>
        </>
      )}
    </div>
  );
}

function Must({ q, onDone }: { q: Mission; onDone: () => void }) {
  const A = q.anchors;
  const [queue, setQueue] = React.useState<number[]>(() => A.map((_, k) => k));
  const [again, setAgain] = React.useState<number[]>([]);
  const [shown, setShown] = React.useState(false);
  if (!queue.length) {
    return (
      <div className="ms-card ms-drill">
        <p className="ms-dq">All must-know facts done.</p>
        <p className="ms-small">These are the only things in this answer you can&apos;t work out from the story. Everything else you rebuild by thinking.</p>
        <div className="ms-sk">{A.map((a, k) => <div key={k}><b><Inl t={a.p} /></b><br /><Inl t={a.a} /></div>)}</div>
        <div><button className="ms-btn" onClick={onDone}>{q.figs.length ? "Next: draw the diagrams" : "Done"}</button></div>
      </div>
    );
  }
  const k = queue[0], a: Anchor = A[k];
  const next = (had: boolean) => {
    const rest = queue.slice(1);
    if (!had) {
      updateMission(q.id, (m) => ({ ...m, weak: m.weak.includes(k) ? m.weak : [...m.weak, k] }));
      if (!again.includes(k)) { setAgain([...again, k]); rest.push(k); }
    }
    setQueue(rest); setShown(false);
  };
  return (
    <div className="ms-card ms-drill">
      <p className="ms-small">Must-know: {queue.length} left{again.includes(k) ? " · second try" : ""}. Say it or scribble it first, then reveal.</p>
      <p className="ms-anc"><Inl t={a.p} /></p>
      {!shown ? <div><button className="ms-btn" onClick={() => setShown(true)}>Reveal</button></div> : (
        <>
          <div className="ms-ansbox"><Inl t={a.a} /></div>
          {a.tip && <p className="ms-tip">Rebuild it: <Inl t={a.tip} /></p>}
          <div className="ms-row"><button className="ms-btn ms-mint" onClick={() => next(true)}>I had it</button><button className="ms-btn ms-pink" onClick={() => next(false)}>Not yet</button></div>
        </>
      )}
    </div>
  );
}

function Draw({ q, onDone }: { q: Mission; onDone: () => void }) {
  const F = q.figs;
  const toast = useToast();
  const [i, setI] = React.useState(0);
  const [shown, setShown] = React.useState(false);
  const [ticks, setTicks] = React.useState<Record<number, boolean>>({});
  if (!F.length) return <div className="ms-card"><p>This answer has no diagram, so nothing to draw.</p><button className="ms-btn" onClick={onDone}>Done</button></div>;
  const f = F[i];
  const parts: [string, string][] = f.parts.length ? f.parts : [[f.cap, "the whole diagram"]];
  const next = () => {
    const got = parts.filter((_, k) => ticks[k]).length;
    updateMission(q.id, (m) => ({ ...m, fig: { ...(m.fig || {}), [f.f]: Math.round((got / parts.length) * 100) } }));
    if (got < parts.length) toast(`${parts.length - got} part${parts.length - got > 1 ? "s" : ""} to fix: it comes back in review`);
    if (i < F.length - 1) { setI(i + 1); setShown(false); setTicks({}); window.scrollTo({ top: 0 }); } else onDone();
  };
  return (
    <div className="ms-card ms-drill">
      <div className="ms-prog">{F.map((_, k) => <i key={k} className={k <= i ? "on" : ""} />)}</div>
      <p className="ms-small">Diagram {i + 1} of {F.length}. Blank page, pencil, no peeking.</p>
      <p className="ms-anc">Draw: <Inl t={f.cap} /></p>
      {f.draw.length > 0 && <details className="ms-dg"><summary>Stuck? The drawing steps</summary><ol>{f.draw.map((x, k) => <li key={k}><Inl t={x} /></li>)}</ol></details>}
      {!shown ? <div><button className="ms-btn" onClick={() => setShown(true)}>I&apos;ve drawn it: show me</button></div> : (
        <>
          <FigureBox f={f.f} cap={f.cap} parts={false} />
          <p className="ms-dq">Tick each part you drew <b>and labelled</b>:</p>
          <div className="ms-checklist">{parts.map(([a, b], k) => (
            <label key={k}><input type="checkbox" checked={!!ticks[k]} onChange={(e) => setTicks({ ...ticks, [k]: e.target.checked })} /><span><b><Inl t={a} /></b> <span className="ms-small"><Inl t={b} /></span></span></label>
          ))}</div>
          {f.watch && <p className="ms-warn"><Inl t={f.watch} /></p>}
          <div><button className="ms-btn" onClick={next}>{i < F.length - 1 ? "Next diagram" : "Done"}</button></div>
        </>
      )}
    </div>
  );
}

/* ---------- write + full checklist (also used by review and mock) ---------- */
type Item = CheckItem & { sec: string; key: string };
const itemsOf = (q: Mission): Item[] => q.check.flatMap((s, si) => s.items.map((it, ii) => ({ ...it, sec: s.h, key: `${si}.${ii}` })));

function Write({ q, store, mode, onBack, onNext, secs }: { q: Mission; store: MStore; mode: "mission" | "review" | "mock"; onBack: () => void; onNext?: () => void; secs?: number }) {
  const total = secs ?? (q.kind === "saq" ? 240 : 720);
  const [left, setLeft] = React.useState(total);
  const [running, setRunning] = React.useState(false);
  const [phase, setPhase] = React.useState<"write" | "check" | "result">("write");
  const [ticks, setTicks] = React.useState<Record<number, boolean>>({});
  const [result, setResult] = React.useState<{ pct: number; miss: Item[]; msg: string } | null>(null);
  const toast = useToast();
  const st = stOf(store, q.id);
  const prevMiss = React.useMemo(() => new Set(st.miss || []), [st.miss]);
  React.useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setLeft((l) => { if (l <= 1) { clearInterval(t); setRunning(false); toast("Time! Finish your sentence, then check."); return 0; } return l - 1; }), 1000);
    return () => clearInterval(t);
  }, [running, toast]);
  const items = React.useMemo(() => itemsOf(q), [q]);

  if (phase === "write") {
    return (
      <div className="ms-grid2">
        <div className="ms-card">
          <p className="ms-dq">{mode === "review" ? "Review: write the whole answer again, from memory" : mode === "mock" ? "Mock: write it like the real paper" : "Write the full answer on paper, from memory"}</p>
          <p className="ms-small">Tell the story link by link, in your own words. Keep every heading, every equation on its own line, and every diagram. {q.kind === "saq" ? "About 4 minutes." : "About 12 minutes."}</p>
          <div className="ms-timer">{Math.floor(left / 60)}:{pad(left % 60)}</div>
          <div className="ms-row ms-center"><button className="ms-btn" onClick={() => setRunning(!running)}>{running ? "Pause" : left < total ? "Resume" : "Start timer"}</button><button className="ms-btn ms-ghost" onClick={() => { setRunning(false); setPhase("check"); window.scrollTo({ top: 0 }); }}>I&apos;ve finished: check it</button></div>
        </div>
        <div className="ms-side"><details className="ms-card"><summary><b>Stuck? Peek at the chain</b> (try 30 seconds first)</summary><Chain q={q} upto={q.links.length} todo={false} /></details></div>
      </div>
    );
  }
  if (phase === "check") {
    const score = () => {
      const miss = items.filter((_, k) => !ticks[k]);
      const pct = Math.round(((items.length - miss.length) / items.length) * 100);
      const now = Date.now();
      let mastered = false;
      updateMission(q.id, (m) => {
        const first = m.first || now;
        const wasWritten = m.lvl >= 2;
        let lvl = Math.max(m.lvl, 2), due = pct >= 60 ? nextMorning() : now + 3 * 3600e3;
        if (pct >= 90 && wasWritten && dayOf(first) !== todayKey()) { lvl = 3; due = now + 2 * 864e5; mastered = true; }
        else if (lvl === 3 && pct < 90) lvl = 2;
        return { ...m, lvl, due, first, score: pct, best: Math.max(m.best || 0, pct), miss: miss.map((x) => x.key), steps: { ...m.steps, 4: true }, at: m.at || todayKey() };
      }, 10 + Math.round(pct / 5));
      if (pct >= 90) { tickTracker(q.finals); confetti(); }
      toast(`+${10 + Math.round(pct / 5)} XP`);
      const msg = pct >= 90 ? (mastered ? "Mastered. It comes back once more before the exam." : "Brilliant. Ticked in your Question tracker, and it comes back tomorrow morning to lock it in.") : pct >= 60 ? "Good. It comes back tomorrow morning; fix the missed lines then." : "This one needs another go. It comes back in 3 hours. That's normal for a first try.";
      setResult({ pct, miss, msg }); setPhase("result"); window.scrollTo({ top: 0 });
    };
    return (
      <div className="ms-card">
        <p className="ms-dq">Check your paper against the professor&apos;s answer. Tick every line you wrote. Your own words are fine, but the <b>bold key words</b>, every equation and every diagram must be there.</p>
        <div className="ms-checklist">
          {items.map((it, k) => {
            const head = k === 0 || items[k - 1].sec !== it.sec ? <p className="ms-grp"><Inl t={it.sec} /></p> : null;
            return (
              <React.Fragment key={k}>
                {head}
                <label><input type="checkbox" checked={!!ticks[k]} onChange={(e) => setTicks({ ...ticks, [k]: e.target.checked })} />
                  <span><span className={`ms-tag ${it.k}`}>{KIND[it.k]}</span><span className={it.k === "eq" || it.k === "box" ? "ms-eqt" : ""}><Inl t={it.k === "fig" ? `Draw: ${it.t}` : it.t} /></span>{mode === "review" && prevMiss.has(it.key) && <span className="ms-tag fig"> missed last time</span>}</span>
                </label>
              </React.Fragment>
            );
          })}
        </div>
        <div className="ms-row"><button className="ms-btn" onClick={score}>Score it</button><button className="ms-btn ms-sm ms-ghost" onClick={() => setTicks(Object.fromEntries(items.map((_, k) => [k, true])))}>I wrote everything</button></div>
      </div>
    );
  }
  const r = result!;
  return (
    <div className="ms-grid2">
      <div className="ms-card">
        <p className="ms-score">{r.pct}%</p><p>{r.msg}</p>
        {r.miss.length ? (
          <><p className="ms-dq">What you missed. Write just these lines once more now, with the answer open:</p>
            <div className="ms-missed">{r.miss.map((m, k) => <div key={k}><span className={`ms-tag ${m.k}`}>{KIND[m.k]}</span><Inl t={m.k === "fig" ? `Draw: ${m.t}` : m.t} /></div>)}</div></>
        ) : <p className="ms-dq">Nothing missed. Every heading, equation and diagram was there.</p>}
        <div className="ms-row"><button className="ms-btn" onClick={onBack}>{mode === "review" ? "Next review" : "Back to Missions"}</button>{mode === "mission" && onNext && <button className="ms-btn ms-ghost" onClick={onNext}>Next mission</button>}</div>
      </div>
      <details className="ms-card" open={r.miss.length > 0}><summary><b>The professor&apos;s full answer</b></summary><div className="rd-prose ms-answer"><Md text={q.answer} figs={q.figs} /></div></details>
    </div>
  );
}

/* ---------- review, quick fire, mock, exam sheet ---------- */
function ReviewView({ data, store, go, mins }: P) {
  const due = dueList(store, data.questions);
  const [cur, setCur] = React.useState<string | null>(null);
  const q = data.questions.find((x) => x.id === cur) || due[0];
  React.useEffect(() => { if (!cur && due[0]) setCur(due[0].id); }, [cur, due]);
  if (!q) return (<><TopBar go={go} mins={mins} /><div className="ms-card"><p className="ms-dq">No reviews due.</p><p className="ms-small">Answers come back the next morning after you write them, sooner if you scored under 60%.</p></div></>);
  return (
    <>
      <TopBar go={go} mins={mins}><span className="ms-chip">{due.length} due</span><span className="ms-chip">{label(q)}</span></TopBar>
      <p className="ms-qtext"><Inl t={q.q} /></p>
      <Write key={`r-${q.id}`} q={q} store={store} mode="review" onBack={() => setCur(null)} />
    </>
  );
}

type QCard = { q: Mission; a?: Anchor; ai?: number; f?: Mission["figs"][number] };
function QuickView({ data, store, go, mins }: P) {
  const toast = useToast();
  const build = React.useCallback((): QCard[] => {
    const pool: { c: QCard; w: number }[] = [];
    for (const q of data.questions) {
      const st = stOf(store, q.id);
      if (st.steps[2]) q.anchors.forEach((a, ai) => pool.push({ c: { q, a, ai }, w: st.weak.includes(ai) ? 3 : 1 }));
      if (st.steps[3]) q.figs.forEach((f) => pool.push({ c: { q, f }, w: (st.fig?.[f.f] ?? 100) < 100 ? 3 : 1 }));
    }
    const bag = pool.flatMap((p) => Array(p.w).fill(p.c) as QCard[]);
    const pick: QCard[] = []; let s = (Date.now() % 2147483646) + 1;
    while (pick.length < Math.min(10, pool.length) && bag.length) { s = (s * 16807) % 2147483647; const c = bag[s % bag.length]; if (!pick.includes(c)) pick.push(c); bag.splice(bag.indexOf(c), 1); }
    return pick;
  }, [data, store]);
  const [cards, setCards] = React.useState<QCard[]>(() => build());
  const [ci, setCi] = React.useState(0);
  const [ok, setOk] = React.useState(0);
  const [shown, setShown] = React.useState(false);
  const restart = () => { setCards(build()); setCi(0); setOk(0); setShown(false); };
  if (!cards.length) return (<><TopBar go={go} mins={mins} /><div className="ms-card"><p>Finish the must-know step of a mission first, then quick fire has cards for you.</p></div></>);
  if (ci >= cards.length) return (
    <><TopBar go={go} mins={mins}><span className="ms-chip">Quick fire</span></TopBar>
      <div className="ms-card"><p className="ms-score">{ok} / {cards.length}</p><p>The ones you missed come up more often next time.</p><button className="ms-btn" onClick={restart}>Another round</button></div></>
  );
  const c = cards[ci];
  const next = (had: boolean) => {
    if (had) setOk(ok + 1);
    else updateMission(c.q.id, (m) => (c.a ? { ...m, weak: m.weak.includes(c.ai!) ? m.weak : [...m.weak, c.ai!] } : { ...m, fig: { ...(m.fig || {}), [c.f!.f]: 50 } }));
    if (ci + 1 >= cards.length) { addXp((ok + (had ? 1 : 0)) * 2); toast(`+${(ok + (had ? 1 : 0)) * 2} XP · quick fire`); }
    setCi(ci + 1); setShown(false);
  };
  return (
    <>
      <TopBar go={go} mins={mins}><span className="ms-chip">Quick fire {ci + 1} / {cards.length}</span></TopBar>
      <div className="ms-card ms-drill">
        <p className="ms-small">{label(c.q)}</p>
        <p className="ms-anc">{c.a ? <Inl t={c.a.p} /> : <>Draw: <Inl t={c.f!.cap} /></>}</p>
        {!shown ? <div><button className="ms-btn" onClick={() => setShown(true)}>Reveal</button></div> : (
          <>
            {c.a ? (<><div className="ms-ansbox"><Inl t={c.a.a} /></div>{c.a.tip && <p className="ms-tip"><Inl t={c.a.tip} /></p>}</>) : <FigureBox f={c.f!.f} cap={c.f!.cap} fig={c.f} />}
            <div className="ms-row"><button className="ms-btn ms-mint" onClick={() => next(true)}>I had it</button><button className="ms-btn ms-pink" onClick={() => next(false)}>Not yet</button></div>
          </>
        )}
      </div>
    </>
  );
}

function MockView({ data, store, go, mins }: P) {
  const pool = data.questions.filter((q) => q.kind !== "saq" && stOf(store, q.id).lvl >= 2);
  const [id] = React.useState(() => {
    if (!pool.length) return null;
    const weak = pool.slice().sort((a, b) => stOf(store, a.id).score - stOf(store, b.id).score).slice(0, 4);
    const from = Math.random() < 0.6 ? weak : pool;
    return from[Math.floor(Math.random() * from.length)].id;
  });
  const q = data.questions.find((x) => x.id === id);
  if (!q) return (<><TopBar go={go} mins={mins} /><div className="ms-card"><p>Write at least one essay first, then the mock paper opens.</p></div></>);
  return (
    <>
      <TopBar go={go} mins={mins}><span className="ms-chip">Mock: like the real paper</span><span className="ms-chip">{label(q)}</span></TopBar>
      <p className="ms-qtext"><Inl t={q.q} /></p>
      <Write q={q} store={store} mode="mock" secs={600} onBack={() => go({ name: "home" })} />
    </>
  );
}

function SheetView({ data, go, mins }: P) {
  return (
    <>
      <TopBar go={go} mins={mins}><span className="ms-chip">Exam sheet</span></TopBar>
      <div className="ms-card ms-sheet">
        <p className="ms-dq">Don&apos;t-miss list for every question: headings, equations, final results and diagrams.</p>
        <p className="ms-small">Read it on Sunday night and Monday morning. If any line doesn&apos;t ring a bell, open that mission.</p>
        {[1, 2, 3, 4, 5].map((u) => (
          <section key={u}>
            <h2>Unit {u}</h2>
            {data.questions.filter((q) => q.unit === u).map((q) => {
              const all = itemsOf(q);
              const it = all.filter((x) => x.k !== "point" && x.k !== "row");
              const rows = all.filter((x) => x.k === "row").length;
              const kw = [...new Set(all.filter((x) => x.k === "point").flatMap((x) => [...x.t.matchAll(/\*\*(.+?)\*\*/g)].map((m) => m[1].replace(/[:.]$/, ""))))];
              return (
                <div key={q.id}>
                  <p className="ms-sq">{label(q)}: <Inl t={q.q} /></p>
                  <ul>
                    {it.map((x, k) => <li key={k}><span className={`ms-tag ${x.k}`}>{KIND[x.k]}</span><Inl t={x.t} /></li>)}
                    {rows > 0 && <li><span className="ms-tag">Table</span>{rows} rows</li>}
                  </ul>
                  {kw.length > 0 && <p className="ms-kw"><b>Key words:</b> {kw.map((w, k) => <React.Fragment key={k}>{k ? " · " : ""}<Inl t={w} /></React.Fragment>)}</p>}
                </div>
              );
            })}
          </section>
        ))}
      </div>
    </>
  );
}
