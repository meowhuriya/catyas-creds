"use client";

import * as React from "react";
import type { Check } from "@/lib/pps/course";
import { lessonById } from "@/lib/pps/course";
import { today } from "@/lib/pps/store";
import { Inline } from "@/components/pps/rich";
import { Code } from "@/components/pps/code";
import { lessonState, recordCheck, usePps } from "@/lib/pps/store";

const norm = (s: string) => s.replace(/\r/g, "").split("\n").map((l) => l.replace(/\s+$/, "")).join("\n").replace(/^\n+|\n+$/g, "");

function Mcq({ c, done, onResult }: { c: Extract<Check, { kind: "mcq" }>; done: boolean; onResult: (ok: boolean) => void }) {
  const [picked, setPicked] = React.useState<number[]>([]);
  const [hint, setHint] = React.useState(false);
  const right = done || picked.includes(c.correct);
  const last = picked[picked.length - 1];
  return (
    <div>
      <p className="pp-q"><Inline t={c.prompt} /></p>
      {c.code ? <Code code={c.code} /> : null}
      <div className="pp-opts">
        {c.options.map((o, i) => {
          const was = picked.includes(i);
          const cls = right && i === c.correct ? " pp-opt-ok" : was ? " pp-opt-no" : "";
          return (
            <button key={i} className={"pp-opt" + cls} disabled={right || was}
              onClick={() => { setPicked((p) => [...p, i]); onResult(i === c.correct); }}>
              <span className="pp-opt-l">{String.fromCharCode(65 + i)}</span><span><Inline t={o} /></span>
            </button>
          );
        })}
      </div>
      {last !== undefined && last !== c.correct && !right ? (
        <div className="pp-fb pp-fb-no"><strong>Not this one.</strong> <Inline t={c.whys[last]} /> Try again.</div>
      ) : null}
      {right ? <div className="pp-fb pp-fb-ok"><strong>{picked.length <= 1 ? "Right." : "Now you've got it."}</strong> <Inline t={c.whys[c.correct].replace(/^Right\.\s*/, "")} /></div> : null}
      {!right && c.hint ? (hint ? <p className="pp-hint">Hint: <Inline t={c.hint} /></p> : <button className="pp-link-btn" onClick={() => setHint(true)}>Need a hint?</button>) : null}
    </div>
  );
}

function Out({ c, done, onResult }: { c: Extract<Check, { kind: "out" }>; done: boolean; onResult: (ok: boolean) => void }) {
  const [v, setV] = React.useState("");
  const [tries, setTries] = React.useState(0);
  const [state, setState] = React.useState<"" | "ok" | "no" | "shown">(done ? "ok" : "");
  const [hint, setHint] = React.useState(false);
  function check() {
    const ok = norm(v) === norm(c.expected);
    setTries((t) => t + 1); setState(ok ? "ok" : "no"); onResult(ok);
  }
  return (
    <div>
      <p className="pp-q"><Inline t={c.prompt} /></p>
      <Code code={c.code} />
      {state !== "ok" && state !== "shown" ? (
        <>
          <textarea className="pp-ta pp-mono" rows={Math.max(2, c.expected.split("\n").length + 1)} value={v} onChange={(e) => setV(e.target.value)}
            placeholder="Type the output exactly, one line per line" spellCheck={false} />
          <div className="pp-row">
            <button className="pp-btn" disabled={!v.trim()} onClick={check}>Check</button>
            {tries >= 2 ? <button className="pp-btn pp-btn-ghost" onClick={() => { setState("shown"); onResult(true); }}>Show me</button> : null}
            {c.hint && !hint ? <button className="pp-link-btn" onClick={() => setHint(true)}>Need a hint?</button> : null}
          </div>
          {hint && c.hint ? <p className="pp-hint">Hint: <Inline t={c.hint} /></p> : null}
          {state === "no" ? <div className="pp-fb pp-fb-no"><strong>Not quite.</strong> Trace it line by line: what does each printf put on the screen, and where does \n start a new line?{tries >= 2 ? " You can also press Show me." : ""}</div> : null}
        </>
      ) : null}
      {state === "ok" || state === "shown" ? (
        <div className={"pp-fb " + (state === "ok" ? "pp-fb-ok" : "pp-fb-no")}>
          <strong>{state === "ok" ? "Right." : "The output is:"}</strong>
          <pre className="pp-mono pp-fb-pre">{c.expected}</pre>
          <Inline t={c.why} />
        </div>
      ) : null}
    </div>
  );
}

/** The checks under one lesson part. Calls onAllDone once every check is right. */
export function SectionChecks({ lessonId, si, checks }: { lessonId: string; si: number; checks: Check[] }) {
  const s = usePps(); const ls = lessonState(s, lessonId);
  if (!checks.length) return null;
  const okCount = checks.filter((_, ci) => ls.checks[`${si}-${ci}`]?.ok).length;
  return (
    <div className="pp-checks">
      <p className="pp-checks-h">Test yourself <span className="pp-muted">· {okCount} of {checks.length}</span></p>
      {checks.map((c, ci) => {
        const key = `${si}-${ci}`; const done = !!ls.checks[key]?.ok;
        const on = (ok: boolean) => recordCheck(lessonId, key, ok);
        return (
          <div key={ci} className={"pp-check" + (done ? " pp-check-done" : "")}>
            {c.kind === "mcq" ? <Mcq c={c} done={done} onResult={on} /> : <Out c={c} done={done} onResult={on} />}
          </div>
        );
      })}
    </div>
  );
}

/** Two quick questions from the previous lesson, different each day: a short recall warm-up. */
export function Warmup({ prevId }: { prevId?: string }) {
  const prev = prevId ? lessonById(prevId) : undefined;
  const [open, setOpen] = React.useState(true);
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => setMounted(true), []);
  if (!prev || !mounted) return null;
  const all = prev.sections.flatMap((s) => s.checks).filter((c) => c.kind === "mcq") as Extract<Check, { kind: "mcq" }>[];
  if (!all.length) return null;
  const seed = today().split("-").reduce((a, b) => a * 31 + Number(b), 7) + prev.n;
  const pick = [all[seed % all.length], all[(seed * 7 + 3) % all.length]].filter((c, i, a) => a.indexOf(c) === i);
  return (
    <section className="pp-card pp-warm">
      <div className="pp-row pp-row-tight">
        <p className="pp-card-k">Warm-up from Lesson {prev.n}</p>
        <button className="pp-link-btn pp-small" onClick={() => setOpen((x) => !x)}>{open ? "Skip" : "Show"}</button>
      </div>
      {open ? (
        <>
          <p className="pp-muted pp-small">Answer from memory before you start. Pulling something back out of your head is what makes it stay.</p>
          {pick.map((c, i) => <div key={i} className="pp-check"><Mcq c={c} done={false} onResult={() => {}} /></div>)}
        </>
      ) : null}
    </section>
  );
}
