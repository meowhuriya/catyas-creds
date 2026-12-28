"use client";

import * as React from "react";
import { PROGRAMS } from "@/lib/pps/course";
import { CodeLine } from "@/components/pps/code";

/** What a line does when it has no written note. */
function generic(line: string): string {
  const t = line.trim();
  if (/^for\s*\(/.test(t)) return "The for line. The first time it sets the counter. Every time after that it does the update, then checks the condition: true → run the body again, false → leave the loop.";
  if (/^\}\s*while/.test(t)) return "End of a do-while: check the condition now. True → go back to do. False → leave the loop.";
  if (/^while\s*\(/.test(t)) return "Check the condition. True → run the body. False → jump past the loop.";
  if (/^(else\s+)?if\s*\(/.test(t)) return "Check the condition. True → run the statement under it. False → skip it.";
  if (t === "else") return "Runs only when the if above was false.";
  if (t === "}") return "End of a block. Inside a loop this goes back to the loop's condition; at the end of a function it returns to the caller.";
  if (t === "{") return "Start of a block.";
  if (/^return 0;/.test(t)) return "main ends. 0 means the program finished without problems.";
  if (/^return\b/.test(t)) return "Work out the value after return and send it back to the caller.";
  if (/^printf/.test(t)) return "Print to the screen. Each % code is replaced by the next value after the comma.";
  if (/^scanf/.test(t)) return "Wait for the user to type, then store the values at the given addresses.";
  if (/^\w+\s*\(.*\);$/.test(t)) return "A function call: jump into the function, run it, come back here.";
  if (/=/.test(t)) return "Work out the right side, then store it in the variable on the left.";
  return "";
}

export function Stepper({ pid }: { pid: string }) {
  const p = PROGRAMS[pid];
  const [i, setI] = React.useState(0);
  const [play, setPlay] = React.useState(false);
  const [speed, setSpeed] = React.useState(1);
  const box = React.useRef<HTMLDivElement>(null);
  const codeRef = React.useRef<HTMLDivElement>(null);
  const n = p?.trace.length ?? 0;

  React.useEffect(() => {
    if (!play) return;
    if (i >= n - 1) { setPlay(false); return; }
    const t = window.setTimeout(() => setI((x) => Math.min(n - 1, x + 1)), 1100 / speed);
    return () => window.clearTimeout(t);
  }, [play, i, n, speed]);

  React.useEffect(() => {
    const el = codeRef.current?.querySelector(".pp-st-cur") as HTMLElement | null;
    if (el && codeRef.current) {
      const c = codeRef.current;
      const top = el.getBoundingClientRect().top - c.getBoundingClientRect().top + c.scrollTop - c.clientHeight / 2 + el.clientHeight / 2;
      c.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
    }
  }, [i]);

  if (!p) return <p className="pp-muted">Program not found: {pid}</p>;
  const st = p.trace[i];
  const lines = p.code.split("\n");
  const cur = st.end ? 0 : st.l;
  const isMainOpen = (lines[cur - 1] ?? "").trim() === "{" && /\bmain\s*\(/.test(lines[cur - 2] ?? "");
  const note = st.end ? "The program has finished." : (p.notes[String(cur)] ?? (isMainOpen ? "The program starts running here, inside main()." : generic(lines[cur - 1] ?? "")));
  const frames = st.fr ?? [];
  const local = frames.filter((f) => f.fn !== "(global)");
  const glob = frames.find((f) => f.fn === "(global)");
  const prevLines = new Set(p.trace.slice(0, i).map((x) => x.l));

  function key(e: React.KeyboardEvent) {
    if (e.key === "ArrowRight") { e.preventDefault(); setI((x) => Math.min(n - 1, x + 1)); }
    if (e.key === "ArrowLeft") { e.preventDefault(); setI((x) => Math.max(0, x - 1)); }
  }

  return (
    <div className="pp-st" ref={box} tabIndex={0} onKeyDown={key} aria-label={`Code stepper: ${p.title}`}>
      <div className="pp-st-top">
        <p className="pp-st-title">Trace · {p.title}</p>
        {p.input.length ? <p className="pp-st-in">Typed input: <code>{p.input.join(" ⏎ ")}</code></p> : null}
      </div>
      <div className="pp-st-grid">
        <div className="pp-st-code" ref={codeRef}>
          {lines.map((l, j) => (
            <div key={j} className={"pp-st-line" + (j + 1 === cur ? " pp-st-cur" : prevLines.has(j + 1) ? " pp-st-ran" : "")}>
              <span className="pp-st-n">{j + 1}</span>
              <span className="pp-st-t"><CodeLine text={l || " "} /></span>
            </div>
          ))}
        </div>
        <div className="pp-st-side">
          <div className="pp-st-now">
            <p className="pp-st-k">{st.end ? "Finished" : `About to run line ${cur}`}</p>
            <p>{note}</p>
            {st.c ? (
              <p className="pp-st-cond">Check: <code>{st.c[0]}</code> → <strong className={st.c[1] ? "pp-yes" : "pp-no"}>{st.c[1] ? "true" : "false"}</strong></p>
            ) : null}
            {st.r ? <p className="pp-st-cond">This call returns <strong>{st.r}</strong></p> : null}
          </div>
          <div className="pp-st-vars">
            <p className="pp-st-k">Variables <span className="pp-muted">(values before this line runs)</span></p>
            {local.length === 0 && !glob ? <p className="pp-muted">No variables yet.</p> : null}
            {local.map((f, fi) => (
              <div key={fi} className={"pp-st-frame" + (fi === 0 ? "" : " pp-st-frame-old")}>
                <p className="pp-st-fn">{fi === 0 ? `Inside ${f.fn}()` : `${f.fn}() is waiting`}{fi === 0 && local.length > 1 ? <span className="pp-muted"> · called from {local[1].fn}()</span> : null}</p>
                {f.v.length ? (
                  <table><tbody>{f.v.map(([name, val, ch]) => (
                    <tr key={name} className={ch && fi === 0 ? "pp-st-ch" : ""}><td className="pp-st-name">{name}</td><td className="pp-st-val">{val === "?" ? <span className="pp-muted">? (no value yet)</span> : val}</td></tr>
                  ))}</tbody></table>
                ) : <p className="pp-muted">No variables of its own.</p>}
              </div>
            ))}
            {glob ? (
              <div className="pp-st-frame">
                <p className="pp-st-fn">Global variables</p>
                <table><tbody>{glob.v.map(([name, val, ch]) => (
                  <tr key={name} className={ch ? "pp-st-ch" : ""}><td className="pp-st-name">{name}</td><td className="pp-st-val">{val}</td></tr>
                ))}</tbody></table>
              </div>
            ) : null}
          </div>
          <div className="pp-st-con">
            <p className="pp-st-k">Screen</p>
            <pre>{st.k}<span className="pp-caret" /></pre>
          </div>
        </div>
      </div>
      <div className="pp-st-ctl">
        <button className="pp-btn pp-btn-ghost" onClick={() => { setPlay(false); setI(0); }} aria-label="Restart">⟲ Restart</button>
        <button className="pp-btn pp-btn-ghost" disabled={i === 0} onClick={() => setI((x) => Math.max(0, x - 1))}>← Back</button>
        <button className="pp-btn" disabled={i >= n - 1} onClick={() => setI((x) => Math.min(n - 1, x + 1))}>Next step →</button>
        <button className="pp-btn pp-btn-ghost" onClick={() => setPlay((x) => !x)} disabled={i >= n - 1 && !play}>{play ? "Pause" : "Play"}</button>
        <select className="pp-sel" value={speed} onChange={(e) => setSpeed(Number(e.target.value))} aria-label="Speed">
          <option value={0.5}>Slow</option><option value={1}>Normal</option><option value={2}>Fast</option>
        </select>
        <span className="pp-st-count">Step {i + 1} of {n}</span>
      </div>
      <input className="pp-st-range" type="range" min={0} max={n - 1} value={i} onChange={(e) => { setPlay(false); setI(Number(e.target.value)); }} aria-label="Jump to step" />
    </div>
  );
}
