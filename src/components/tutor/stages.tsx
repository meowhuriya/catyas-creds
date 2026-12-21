"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { AnswerView, TI } from "@/components/tutor/answer";
import { AnswerMap } from "@/components/tutor/mindmap";
import {
  Conf, Mark, TestItem, TutorQ, answerCheck, finishTest, fmtDue, markCloze, markLabel, markOrder, markQuiz, markStage, qLabel, saveSession, scoreOf, setExtMode, useTutor,
} from "@/lib/tutor/store";

/* ---------- 1. Understand ---------- */
export function Understand({ q, onDone }: { q: TutorQ; onDone: () => void }) {
  const store = useTutor();
  const p = store.q[q.id];
  const answered = (i: number) => p?.checks[String(i)];
  const firstOpen = q.chunks.findIndex((c, i) => c.check && answered(i) === undefined);
  const upto = firstOpen < 0 ? q.chunks.length - 1 : firstOpen;
  if (!q.chunks.length) return <p className="rd-muted">The teaching chunks for this question are still being written. Use the exam answer for now.</p>;
  return (
    <div className="space-y-5">
      {q.chunks.slice(0, upto + 1).map((c, i) => {
        const a = answered(i);
        return (
          <section key={i} className="rd-card p-5 space-y-3">
            <div className="flex items-start gap-3">
              <span className="rd-stepn">{i + 1}</span>
              <h3 className="rd-h !text-[1.15em]">{c.t}</h3>
            </div>
            <p><TI text={c.simple} /></p>
            {c.why && <WhyBox text={c.why} />}
            {c.ex && <div className="rd-soft p-3 text-[0.95em]"><span className="rd-label block mb-1">Example</span><TI text={c.ex} /></div>}
            {c.check && (
              <div className="space-y-2 pt-1">
                <p className="rd-label">Check before you move on</p>
                <p className="font-semibold"><TI text={c.check.q} /></p>
                <div className="grid gap-2">
                  {c.check.options.map((o, j) => (
                    <button key={j} type="button" disabled={a !== undefined} onClick={() => answerCheck(q.id, i, j)}
                      className={cn("rd-opt", a !== undefined && j === c.check!.answer && "is-right", a === j && j !== c.check!.answer && "is-wrong")}>
                      <TI text={o} />
                    </button>
                  ))}
                </div>
                {a !== undefined && (
                  <p className={cn("text-[0.95em]", a === c.check.answer ? "rd-accent" : "rd-bad")}>
                    {a === c.check.answer ? "Right. " : "Not quite. "}<TI text={c.check.why} />
                    {a !== c.check.answer && <button type="button" className="rd-pill ml-2" onClick={() => answerCheck(q.id, i, -1 as number)}>Try again</button>}
                  </p>
                )}
              </div>
            )}
          </section>
        );
      })}
      {firstOpen < 0 && (
        <div className="space-y-4">
          {q.hooks.length > 0 && (
            <section className="rd-soft p-5 space-y-2">
              <p className="rd-label">Memory hooks</p>
              <ul className="tu-ul">{q.hooks.map((h, i) => <li key={i}><TI text={h} /></li>)}</ul>
            </section>
          )}
          <button type="button" className="rd-primary" onClick={() => { markStage(q.id, "learnDone"); onDone(); }}>I get it. Show me the exam answer →</button>
        </div>
      )}
    </div>
  );
}

function WhyBox({ text }: { text: string }) {
  const [open, setOpen] = React.useState(false);
  return (
    <div>
      <button type="button" className="rd-pill" onClick={() => setOpen(!open)}>{open ? "Hide the why" : "Why does this happen?"}</button>
      {open && <p className="rd-note mt-2"><TI text={text} /></p>}
    </div>
  );
}

/* ---------- 2. Exam answer ---------- */
export function MarkMap({ q }: { q: TutorQ }) {
  if (!q.markmap.length) return null;
  const total = q.markmap.reduce((a, [, m]) => a + m, 0);
  return (
    <section className="rd-card p-4 space-y-2">
      <p className="rd-label">Mark map · where the {total} marks come from</p>
      <div className="tu-markbar">{q.markmap.map(([t, m], i) => <span key={i} style={{ flexGrow: m }} title={`${t}: ${m}`} />)}</div>
      <ul className="grid gap-1 text-[0.95em]">{q.markmap.map(([t, m], i) => <li key={i} className="flex justify-between gap-3"><span><TI text={t} /></span><span className="rd-muted tabular-nums whitespace-nowrap">{m} m</span></li>)}</ul>
    </section>
  );
}

export function ExamAnswer({ q, onDone }: { q: TutorQ; onDone: () => void }) {
  const store = useTutor();
  const [blur, setBlur] = React.useState(false);
  const [extOpen, setExtOpen] = React.useState(!!store.ext);
  const lab = (fig: string, l: string, got: boolean) => markLabel(q.id, fig, l, got ? "got" : "miss");
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={cn("rd-pill", blur && "is-on")} onClick={() => setBlur(!blur)}>{blur ? "Blur anchors: on" : "Blur anchors: off"}</button>
        <span className="rd-muted text-[13px]">{blur ? "Recall each blurred reaction, number or term, then tap it to check." : "Turn on to recall reactions, numbers and key terms while you read."}</span>
      </div>
      <MarkMap q={q} />
      <section className="rd-card p-5"><AnswerView text={q.answer} blur={blur} labels={q.labels} onLabel={lab} /></section>
      {q.ext && (
        <section className="rd-card p-5 space-y-3">
          <button type="button" className="flex w-full items-center justify-between" onClick={() => { setExtOpen(!extOpen); }}>
            <span className="rd-h !text-[1.1em]">+10M extension</span><span className="rd-pill">{extOpen ? "Hide" : "Show"}</span>
          </button>
          {extOpen && <AnswerView text={q.ext} blur={blur} labels={q.labels} onLabel={lab} />}
        </section>
      )}
      <button type="button" className="rd-primary" onClick={() => { markStage(q.id, "examRead"); onDone(); }}>Practise it →</button>
    </div>
  );
}

/* ---------- 3. Practice ---------- */
function shuffle<T>(a: T[], seed: number) { const r = [...a]; let s = seed || 7; for (let i = r.length - 1; i > 0; i--) { s = (s * 16807) % 2147483647; const j = s % (i + 1); [r[i], r[j]] = [r[j], r[i]]; } return r; }

export function Practice({ q, onDone }: { q: TutorQ; onDone: () => void }) {
  const store = useTutor();
  const p = store.q[q.id];
  return (
    <div className="space-y-5">
      {q.num && <Numerical q={q} />}
      {q.clozes.length > 0 && (
        <section className="rd-card p-5 space-y-3">
          <h3 className="rd-h !text-[1.1em]">Complete it</h3>
          <p className="rd-muted text-[14px]">Say or write the missing part, then reveal and mark yourself honestly.</p>
          <div className="space-y-2">{q.clozes.map((c, i) => <ClozeRow key={i} qid={q.id} i={i} p={c.p} a={c.a} mark={p?.clozes[String(i)]} />)}</div>
        </section>
      )}
      {q.order && <OrderGame q={q} done={p?.order} />}
      {q.why.length > 0 && (
        <section className="rd-card p-5 space-y-3">
          <h3 className="rd-h !text-[1.1em]">Explain why</h3>
          {q.why.map((w, i) => <Reveal key={i} q={w.q} a={w.a} />)}
        </section>
      )}
      <button type="button" className="rd-primary" onClick={() => { markStage(q.id, "practiceDone"); onDone(); }}>Now recall it from memory →</button>
    </div>
  );
}

function ClozeRow({ qid, i, p, a, mark }: { qid: string; i: number; p: string; a: string; mark?: Mark }) {
  const [show, setShow] = React.useState(false);
  return (
    <div className="rd-soft px-3 py-2.5">
      <p><TI text={p} noBlur /> {show ? <strong className="rd-accent"><TI text={a} noBlur /></strong> : <span className="tu-gap">?</span>}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {!show ? <button type="button" className="rd-pill" onClick={() => setShow(true)}>Reveal</button> : (
          <>
            <button type="button" className={cn("rd-pill", mark === "got" && "is-good")} onClick={() => markCloze(qid, i, "got")}>I had it</button>
            <button type="button" className={cn("rd-pill", mark === "miss" && "is-bad")} onClick={() => markCloze(qid, i, "miss")}>Missed</button>
          </>
        )}
      </div>
    </div>
  );
}

function Reveal({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = React.useState(false);
  return (
    <div className="rd-soft p-3">
      <p className="font-semibold"><TI text={q} /></p>
      {open ? <p className="mt-1"><TI text={a} /></p> : <button type="button" className="rd-pill mt-2" onClick={() => setOpen(true)}>Think first, then reveal</button>}
    </div>
  );
}

function OrderGame({ q, done }: { q: TutorQ; done?: boolean }) {
  const steps = q.order!.steps;
  const [pool, setPool] = React.useState(() => shuffle(steps.map((_, i) => i), q.id.length * 31 + steps.length));
  const [picked, setPicked] = React.useState<number[]>([]);
  const [wrong, setWrong] = React.useState<number | null>(null);
  const finished = picked.length === steps.length;
  const tap = (i: number) => {
    if (i === picked.length) { const np = [...picked, i]; setPicked(np); setPool(pool.filter((x) => x !== i)); setWrong(null); if (np.length === steps.length) markOrder(q.id, true); }
    else { setWrong(i); markOrder(q.id, false); }
  };
  return (
    <section className="rd-card p-5 space-y-3">
      <h3 className="rd-h !text-[1.1em]">{q.order!.t}</h3>
      <ol className="space-y-1.5">{picked.map((i, n) => <li key={i} className="flex gap-2"><span className="rd-stepn">{n + 1}</span><span><TI text={steps[i]} noBlur /></span></li>)}</ol>
      {!finished ? (
        <div className="grid gap-2">{pool.map((i) => <button key={i} type="button" className={cn("rd-opt", wrong === i && "is-wrong")} onClick={() => tap(i)}><TI text={steps[i]} noBlur /></button>)}</div>
      ) : <p className="rd-accent font-semibold">{done === false ? "Done, with a slip on the way. Try once more later." : "Perfect order."}</p>}
      {(finished || picked.length > 0) && <button type="button" className="rd-pill" onClick={() => { setPicked([]); setPool(shuffle(steps.map((_, i) => i), Date.now() % 9973)); setWrong(null); }}>Shuffle again</button>}
    </section>
  );
}

function Numerical({ q }: { q: TutorQ }) {
  const [n, setN] = React.useState(1);
  const [v, setV] = React.useState<number | null>(null);
  const set = v === null ? { steps: q.num!.steps, given: null as string | null, answer: null as string | null } : { ...q.num!.variants[v] };
  return (
    <section className="rd-card p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="rd-h !text-[1.1em]">Step-unfolder</h3>
        <div className="flex flex-wrap gap-1.5">
          <button type="button" className={cn("rd-pill", v === null && "is-on")} onClick={() => { setV(null); setN(1); }}>Exam numbers</button>
          {q.num!.variants.map((_, i) => <button key={i} type="button" className={cn("rd-pill", v === i && "is-on")} onClick={() => { setV(i); setN(0); }}>Practice variant {i + 1}</button>)}
        </div>
      </div>
      {set.given && <p className="rd-soft p-3"><span className="rd-label block">Given</span><TI text={set.given} noBlur /></p>}
      {v !== null && <p className="rd-muted text-[14px]">Solve it on paper with your calculator first, then unfold the steps to check.</p>}
      <ol className="space-y-2">{set.steps.slice(0, n).map(([h, t], i) => <li key={i} className="flex gap-3"><span className="rd-stepn">{i + 1}</span><div><p className="rd-label">{h}</p><p><TI text={t} noBlur /></p></div></li>)}</ol>
      {n < set.steps.length ? <button type="button" className="rd-pill" onClick={() => setN(n + 1)}>Show next step</button> : set.answer && <p className="rd-answer"><TI text={set.answer} noBlur /></p>}
    </section>
  );
}

/* ---------- 4. Recall ---------- */
export function useCountdown(total: number, running: boolean) {
  const [left, setLeft] = React.useState(total);
  React.useEffect(() => setLeft(total), [total]);
  React.useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setLeft((l) => Math.max(0, l - 1)), 1000);
    return () => clearInterval(t);
  }, [running]);
  return left;
}
export const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

export function Recall({ q, mock, onSaved }: { q: TutorQ; mock?: boolean; onSaved?: (score: number) => void }) {
  const store = useTutor();
  const ext = !!store.ext && !!q.ext;
  const base = mock ? (q.kind === "laq" ? 8 * 60 : 2 * 60) : q.kind === "laq" ? 4 * 60 : 60;
  const total = base + (ext ? 120 : 0);
  const [phase, setPhase] = React.useState<"ready" | "writing" | "bet" | "mark" | "saved">("ready");
  const left = useCountdown(total, phase === "writing");
  const [conf, setConf] = React.useState<Conf | null>(null);
  const [marks, setMarks] = React.useState<Record<string, Mark>>({});
  const [result, setResult] = React.useState<{ score: number; due: Date; illusion: boolean } | null>(null);
  const items = [...q.rubric, ...(ext ? q.extRubric : [])];
  React.useEffect(() => { if (phase === "writing" && left === 0) setPhase("bet"); }, [left, phase]);
  React.useEffect(() => { setPhase("ready"); setConf(null); setMarks({}); setResult(null); }, [q.id]);
  const allMarked = items.every((it) => marks[it.id]);
  return (
    <div className="space-y-4">
      {phase === "ready" && (
        <section className="rd-card p-5 space-y-3">
          <p className="font-semibold"><TI text={q.q} noBlur /></p>
          {!mock && <ShapeCue q={q} />}
          <p className="rd-muted">Close your notes. Write {q.kind === "laq" ? "the headings, every reaction and the diagram" : "the answer"} on paper, as you would in the exam. You have {mmss(total)}.</p>
          {q.ext && (
            <label className="flex items-center gap-2 text-[15px]"><input type="checkbox" checked={!!store.ext} onChange={(e) => setExtMode(e.target.checked)} /> Include the +10M extension (+2 min)</label>
          )}
          <button type="button" className="rd-primary" onClick={() => setPhase("writing")}>Start the timer</button>
        </section>
      )}
      {phase === "writing" && (
        <section className="rd-card p-6 text-center space-y-3">
          <p className="rd-label">Write on paper</p>
          <p className={cn("tu-clock", left <= 30 && "rd-bad")}>{mmss(left)}</p>
          <p className="rd-muted"><TI text={q.q} noBlur /></p>
          <button type="button" className="rd-pill" onClick={() => setPhase("bet")}>I'm done</button>
        </section>
      )}
      {phase === "bet" && (
        <section className="rd-card p-5 space-y-3">
          <p className="font-semibold">Before you look: how sure are you that you got every point?</p>
          <div className="grid grid-cols-3 gap-2">
            {(["low", "med", "high"] as Conf[]).map((c) => <button key={c} type="button" className="rd-opt text-center" onClick={() => { setConf(c); setPhase("mark"); }}>{c === "low" ? "Low" : c === "med" ? "Medium" : "High"}</button>)}
          </div>
          <p className="rd-muted text-[14px]">If you say High and miss something, it's flagged as an illusion of competence and comes back first.</p>
        </section>
      )}
      {phase === "mark" && (
        <section className="rd-card p-5 space-y-3">
          <p className="font-semibold">Check your paper against each point</p>
          <p className="rd-muted text-[14px]">"Partly" means it was there but incomplete or with a mistake. It counts as a miss for review.</p>
          <ul className="space-y-2">
            {items.map((it) => (
              <li key={it.id} className="rd-soft p-3">
                <p className="text-[0.95em]"><span className="rd-label mr-2">{KLABEL[it.k]}</span><TI text={it.t} noBlur /></p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {(["got", "part", "miss"] as Mark[]).map((m) => (
                    <button key={m} type="button" onClick={() => setMarks({ ...marks, [it.id]: m })}
                      className={cn("rd-pill", marks[it.id] === m && (m === "got" ? "is-good" : m === "part" ? "is-warn" : "is-bad"))}>
                      {m === "got" ? "Got it" : m === "part" ? "Partly" : "Missed"}
                    </button>
                  ))}
                </div>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="rd-pill" onClick={() => setMarks(Object.fromEntries(items.map((it) => [it.id, "got"])))}>Mark all got</button>
            <button type="button" className="rd-primary" disabled={!allMarked} style={{ opacity: allMarked ? 1 : 0.5 }}
              onClick={() => { const r = saveSession(q.id, conf!, marks, ext, mock); setResult(r); setPhase("saved"); onSaved?.(r.score); }}>
              Save ({Math.round(scoreOf(marks, items) * 100)}%)
            </button>
          </div>
        </section>
      )}
      {phase === "saved" && result && (
        <section className="rd-card p-5 space-y-2">
          <p className="rd-h !text-[1.2em]">{Math.round(result.score * 100)}%</p>
          {result.illusion && <p className="rd-bad font-semibold">Illusion of competence: you felt sure but missed points. They are in your morning sheet and this comes back first.</p>}
          <p>{result.score >= 0.9 ? "Strong. " : "Missed points are saved to your morning sheet. "}Next review: <strong>{fmtDue(result.due.toISOString())}</strong>.</p>
          {!mock && <button type="button" className="rd-pill" onClick={() => { setPhase("ready"); setMarks({}); setConf(null); }}>Try again now</button>}
        </section>
      )}
    </div>
  );
}
export const KLABEL: Record<string, string> = { def: "Definition", head: "Section", eq: "Reaction / equation", fig: "Diagram", table: "Table", final: "Final answer", point: "Point" };

/* ---------- Quick test (checkpoint) ---------- */
export function QuickTest({ items, title, onExit }: { items: TestItem[]; title: string; onExit: () => void }) {
  const [i, setI] = React.useState(0);
  const [res, setRes] = React.useState<boolean[]>([]);
  const done = i >= items.length;
  const record = (ok: boolean) => {
    const it = items[i];
    const text = it.kind === "cloze" ? `${it.prompt} ${it.answer}` : it.kind === "order" ? it.prompt : it.prompt + " → " + (it.kind === "mcq" ? it.options[it.answer] : it.answer);
    markQuiz(it.q.id, it.key, text, it.kind, ok ? "got" : "miss");
    const nr = [...res, ok];
    setRes(nr);
    if (nr.length === items.length) finishTest(nr.filter(Boolean).length / nr.length, nr.length);
  };
  if (!items.length) return <section className="rd-card p-5"><p>Nothing to test yet. Study a question first.</p><button type="button" className="rd-pill mt-3" onClick={onExit}>Back</button></section>;
  if (done) {
    const got = res.filter(Boolean).length;
    return (
      <section className="rd-card p-5 space-y-3">
        <p className="rd-label">{title}</p>
        <p className="rd-title text-[2em] tabular-nums">{got}/{items.length}</p>
        <p>{got === items.length ? "Clean sweep. These are sticking." : "Every miss is now on your morning sheet and comes back in reviews."}</p>
        <ul className="space-y-1.5">{items.map((it, j) => !res[j] && <li key={j} className="rd-soft px-3 py-2 text-[0.95em]"><span className="rd-label block">{qLabel(it.q)}</span><TI text={it.prompt} noBlur /></li>)}</ul>
        <button type="button" className="rd-primary" onClick={onExit}>Done</button>
      </section>
    );
  }
  const it = items[i];
  return (
    <section className="rd-card p-5 space-y-3">
      <div className="flex items-center justify-between gap-3">
        <p className="rd-label">{title} · {i + 1} of {items.length}</p>
        <button type="button" className="rd-pill" onClick={onExit}>Stop</button>
      </div>
      <div className="rd-track"><div style={{ width: `${(100 * i) / items.length}%` }} /></div>
      <p className="rd-label">{qLabel(it.q)} · {it.kind === "mcq" ? "Pick one" : it.kind === "cloze" ? "Complete it" : it.kind === "why" ? "Explain why" : "Put in order"}</p>
      <TestCard key={i} it={it} onResult={record} onNext={() => setI(i + 1)} answered={res.length > i} />
    </section>
  );
}

function TestCard({ it, onResult, onNext, answered }: { it: TestItem; onResult: (ok: boolean) => void; onNext: () => void; answered: boolean }) {
  const [pick, setPick] = React.useState<number | null>(null);
  const [show, setShow] = React.useState(false);
  const next = answered && <button type="button" className="rd-primary" onClick={onNext}>Next →</button>;
  if (it.kind === "mcq") return (
    <div className="space-y-2">
      <p className="font-semibold"><TI text={it.prompt} /></p>
      <div className="grid gap-2">{it.options.map((o, j) => (
        <button key={j} type="button" disabled={pick !== null} onClick={() => { setPick(j); onResult(j === it.answer); }}
          className={cn("rd-opt", pick !== null && j === it.answer && "is-right", pick === j && j !== it.answer && "is-wrong")}><TI text={o} /></button>
      ))}</div>
      {pick !== null && <p className={pick === it.answer ? "rd-accent" : "rd-bad"}><TI text={it.why} /></p>}
      {next}
    </div>
  );
  if (it.kind === "order") return <TestOrder it={it} onResult={onResult} next={next} />;
  return (
    <div className="space-y-3">
      <p className="font-semibold">{it.kind === "cloze" ? <><TI text={it.prompt} noBlur /> <span className="tu-gap">?</span></> : <TI text={it.prompt} />}</p>
      {!show ? <button type="button" className="rd-pill" onClick={() => setShow(true)}>Say it in your head, then reveal</button> : (
        <>
          <p className="rd-soft p-3"><TI text={it.answer} noBlur /></p>
          {!answered ? (
            <div className="flex gap-2">
              <button type="button" className="rd-pill is-good" onClick={() => onResult(true)}>I had it</button>
              <button type="button" className="rd-pill is-bad" onClick={() => onResult(false)}>Missed</button>
            </div>
          ) : next}
        </>
      )}
    </div>
  );
}

function TestOrder({ it, onResult, next }: { it: Extract<TestItem, { kind: "order" }>; onResult: (ok: boolean) => void; next: React.ReactNode }) {
  const steps = it.steps;
  const [pool, setPool] = React.useState(() => shuffle(steps.map((_, i) => i), steps.length * 97 + it.q.no));
  const [picked, setPicked] = React.useState<number[]>([]);
  const [slip, setSlip] = React.useState(false);
  const [fin, setFin] = React.useState(false);
  const tap = (i: number) => {
    if (fin) return;
    if (i !== picked.length) { setSlip(true); return; }
    const np = [...picked, i]; setPicked(np); setPool(pool.filter((x) => x !== i));
    if (np.length === steps.length) { setFin(true); onResult(!slip); }
  };
  return (
    <div className="space-y-2">
      <p className="font-semibold"><TI text={it.prompt} /></p>
      <ol className="space-y-1.5">{picked.map((i, n) => <li key={i} className="flex gap-2"><span className="rd-stepn">{n + 1}</span><span><TI text={steps[i]} noBlur /></span></li>)}</ol>
      {!fin && <div className="grid gap-2">{pool.map((i) => <button key={i} type="button" className="rd-opt" onClick={() => tap(i)}><TI text={steps[i]} noBlur /></button>)}</div>}
      {slip && !fin && <p className="rd-bad text-[0.95em]">Not that one yet. Think about what has to happen first.</p>}
      {fin && <p className={slip ? "rd-bad" : "rd-accent"}>{slip ? "Got there, with a slip. It counts as a miss so it comes back." : "Perfect order."}</p>}
      {fin && next}
    </div>
  );
}

function ShapeCue({ q }: { q: TutorQ }) {
  const [open, setOpen] = React.useState(false);
  if (!q.markmap.length) return null;
  return open ? <div className="rd-soft p-3"><p className="rd-label mb-2">Shape of the answer (no content, just the parts)</p><AnswerMap q={q} /></div>
    : <button type="button" className="rd-pill" onClick={() => setOpen(true)}>Stuck starting? Show the shape of the answer</button>;
}
