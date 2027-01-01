"use client";

import * as React from "react";
import type { Check } from "@/lib/learn/types";
import { Code } from "@/components/pps/code";
import { Inline } from "@/components/learn/rich";
import { useCourse } from "@/components/learn/ctx";
import { cs, lessonState, recordCheck, today, useLearn } from "@/lib/learn/store";

const norm = (s: string) => s.replace(/\r/g, "").split("\n").map((l) => l.replace(/\s+$/, "")).join("\n").replace(/^\n+|\n+$/g, "");

function Mcq({ c, done, onResult }: { c: Extract<Check, { kind: "mcq" }>; done: boolean; onResult: (ok: boolean) => void }) {
  const [picked, setPicked] = React.useState<number[]>([]); const [hint, setHint] = React.useState(false);
  const right = done || picked.includes(c.correct); const last = picked[picked.length - 1];
  return (
    <div>
      <p className="pp-q"><Inline t={c.prompt} /></p>
      {c.code ? <Code code={c.code} /> : null}
      <div className="pp-opts">{c.options.map((o, i) => {
        const was = picked.includes(i); const cls = right && i === c.correct ? " pp-opt-ok" : was ? " pp-opt-no" : "";
        return <button key={i} className={"pp-opt" + cls} disabled={right || was} onClick={() => { setPicked((p) => [...p, i]); onResult(i === c.correct); }}><span className="pp-opt-l">{String.fromCharCode(65 + i)}</span><span><Inline t={o} /></span></button>;
      })}</div>
      {last !== undefined && last !== c.correct && !right ? <div className="pp-fb pp-fb-no"><strong>Not this one.</strong> <Inline t={c.whys[last]} /> Try again.</div> : null}
      {right ? <div className="pp-fb pp-fb-ok"><strong>{picked.length <= 1 ? "Right." : "Now you've got it."}</strong> <Inline t={c.whys[c.correct].replace(/^Right\.\s*/, "")} /></div> : null}
      {!right && c.hint ? (hint ? <p className="pp-hint">Hint: <Inline t={c.hint} /></p> : <button className="pp-link-btn" onClick={() => setHint(true)}>Need a hint?</button>) : null}
    </div>
  );
}

function Num({ c, done, onResult }: { c: Extract<Check, { kind: "num" }>; done: boolean; onResult: (ok: boolean) => void }) {
  const [v, setV] = React.useState(""); const [tries, setTries] = React.useState(0);
  const [state, setState] = React.useState<"" | "ok" | "no" | "shown">(done ? "ok" : ""); const [hint, setHint] = React.useState(false);
  const parse = (x: string) => { const t = x.trim().replace(/,/g, ""); const f = /^(-?\d+(?:\.\d+)?)\s*\/\s*(-?\d+(?:\.\d+)?)$/.exec(t); return f ? Number(f[1]) / Number(f[2]) : Number(t); };
  function check() {
    const n = parse(v); const tol = c.tol ?? Math.max(1e-9, Math.abs(c.answer) * 0.01);
    const ok = Number.isFinite(n) && Math.abs(n - c.answer) <= tol;
    setTries((t) => t + 1); setState(ok ? "ok" : "no"); onResult(ok);
  }
  return (
    <div>
      <p className="pp-q"><Inline t={c.prompt} /></p>
      {state !== "ok" && state !== "shown" ? (
        <>
          <div className="pp-row">
            <input className="pp-ta ln-num" inputMode="decimal" value={v} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && v.trim()) check(); }} placeholder="Your answer" aria-label="Your answer" />
            {c.unit ? <span className="pp-muted">{c.unit}</span> : null}
            <button className="pp-btn" disabled={!v.trim()} onClick={check}>Check</button>
            {tries >= 2 ? <button className="pp-btn pp-btn-ghost" onClick={() => { setState("shown"); onResult(true); }}>Show me</button> : null}
            {c.hint && !hint ? <button className="pp-link-btn" onClick={() => setHint(true)}>Need a hint?</button> : null}
          </div>
          {hint && c.hint ? <p className="pp-hint">Hint: <Inline t={c.hint} /></p> : null}
          {state === "no" ? <div className="pp-fb pp-fb-no"><strong>Not quite.</strong> Redo it on paper one line at a time.{tries >= 2 ? " You can also press Show me." : ""}</div> : null}
        </>
      ) : null}
      {state === "ok" || state === "shown" ? <div className={"pp-fb " + (state === "ok" ? "pp-fb-ok" : "pp-fb-no")}><strong>{state === "ok" ? "Right." : `The answer is ${c.answer}${c.unit ? " " + c.unit : ""}.`}</strong> <Inline t={c.why} /></div> : null}
    </div>
  );
}

function Out({ c, done, onResult }: { c: Extract<Check, { kind: "out" }>; done: boolean; onResult: (ok: boolean) => void }) {
  const [v, setV] = React.useState(""); const [tries, setTries] = React.useState(0);
  const [state, setState] = React.useState<"" | "ok" | "no" | "shown">(done ? "ok" : "");
  return (
    <div>
      <p className="pp-q"><Inline t={c.prompt} /></p><Code code={c.code} />
      {state !== "ok" && state !== "shown" ? (
        <>
          <textarea className="pp-ta pp-mono" rows={Math.max(2, c.expected.split("\n").length + 1)} value={v} onChange={(e) => setV(e.target.value)} placeholder="Type the output exactly" spellCheck={false} />
          <div className="pp-row">
            <button className="pp-btn" disabled={!v.trim()} onClick={() => { const ok = norm(v) === norm(c.expected); setTries((t) => t + 1); setState(ok ? "ok" : "no"); onResult(ok); }}>Check</button>
            {tries >= 2 ? <button className="pp-btn pp-btn-ghost" onClick={() => { setState("shown"); onResult(true); }}>Show me</button> : null}
          </div>
          {state === "no" ? <div className="pp-fb pp-fb-no"><strong>Not quite.</strong> Trace it line by line.{c.hint ? <> Hint: <Inline t={c.hint} /></> : null}</div> : null}
        </>
      ) : <div className={"pp-fb " + (state === "ok" ? "pp-fb-ok" : "pp-fb-no")}><strong>{state === "ok" ? "Right." : "The output is:"}</strong><pre className="pp-mono pp-fb-pre">{c.expected}</pre><Inline t={c.why} /></div>}
    </div>
  );
}

function One({ c, done, onResult }: { c: Check; done: boolean; onResult: (ok: boolean) => void }) {
  return c.kind === "mcq" ? <Mcq c={c} done={done} onResult={onResult} /> : c.kind === "num" ? <Num c={c} done={done} onResult={onResult} /> : <Out c={c} done={done} onResult={onResult} />;
}

export function SectionChecks({ lessonId, si, checks }: { lessonId: string; si: number; checks: Check[] }) {
  const course = useCourse(); const ls = lessonState(cs(useLearn(), course.key), lessonId);
  if (!checks.length) return null;
  const okCount = checks.filter((_, ci) => ls.checks[`${si}-${ci}`]?.ok).length;
  return (
    <div className="pp-checks">
      <p className="pp-checks-h">Test your knowledge <span className="pp-muted">· {okCount} of {checks.length}</span></p>
      {checks.map((c, ci) => {
        const key = `${si}-${ci}`; const done = !!ls.checks[key]?.ok;
        return <div key={ci} className={"pp-check" + (done ? " pp-check-done" : "")}><One c={c} done={done} onResult={(ok) => recordCheck(course.key, lessonId, key, ok)} /></div>;
      })}
    </div>
  );
}

/** Two questions from earlier lessons of the same subject, different each day. */
export function Warmup({ lessonN }: { lessonN: number }) {
  const course = useCourse(); const [open, setOpen] = React.useState(false); const [m, setM] = React.useState(false);
  React.useEffect(() => setM(true), []);
  const earlier = course.lessons.filter((l) => l.n < lessonN);
  if (!m || !earlier.length) return null;
  const all = earlier.flatMap((l) => l.sections.flatMap((s) => s.checks)).filter((c) => c.kind !== "out" && !/\b(above|below)\b|\bth(is|e) (tree|figure|circuit|diagram|graph|picture|table|program|code)\b/i.test(c.prompt) && !("code" in c && c.code));
  if (!all.length) return null;
  const seed = today().split("-").reduce((a, b) => a * 31 + Number(b), 7) + lessonN;
  const pick = [all[seed % all.length], all[(seed * 7 + 3) % all.length]].filter((c, i, a) => a.indexOf(c) === i);
  return (
    <section className={"pp-card pp-warm" + (open ? " is-open" : "")}>
      <div className="pp-row pp-row-tight"><p className="pp-card-k">Warm-up · {pick.length} quick questions from earlier lessons</p><button className={open ? "pp-link-btn pp-small" : "pp-btn pp-btn-sm"} onClick={() => setOpen((x) => !x)}>{open ? "Hide" : "Start warm-up"}</button></div>
      {open ? <><p className="pp-muted pp-small">Answer from memory before you start. Pulling it back out of your head is what makes it stay.</p>
        {pick.map((c, i) => <div key={i} className="pp-check"><One c={c} done={false} onResult={() => {}} /></div>)}</> : null}
    </section>
  );
}
