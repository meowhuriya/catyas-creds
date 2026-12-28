"use client";

import * as React from "react";
import { PROGRAMS } from "@/lib/pps/course";
import { Stepper } from "@/components/pps/stepper";
import { Code, CodeLine } from "@/components/pps/code";

/* ---------------------------------------------------------------- inline text */
export function Inline({ t }: { t: string }) {
  const parts: React.ReactNode[] = [];
  const re = /(\*\*[^*]+\*\*|`[^`]+`|\*[A-Za-z][^*]*\*|\^\{[^}]+\})/g;
  let last = 0; let m: RegExpExecArray | null; let k = 0;
  while ((m = re.exec(t))) {
    if (m.index > last) parts.push(t.slice(last, m.index));
    const s = m[0];
    if (s.startsWith("**")) parts.push(<strong key={k++}>{s.slice(2, -2)}</strong>);
    else if (s.startsWith("`")) parts.push(<code key={k++} className="pp-ic">{s.slice(1, -1)}</code>);
    else if (s.startsWith("^{")) parts.push(<sup key={k++}>{s.slice(2, -1)}</sup>);
    else parts.push(<em key={k++}>{s.slice(1, -1)}</em>);
    last = m.index + s.length;
  }
  if (last < t.length) parts.push(t.slice(last));
  return <>{parts}</>;
}

/* ---------------------------------------------------------------- line by line table */
function LineTable({ pid }: { pid: string }) {
  const p = PROGRAMS[pid]; if (!p) return null;
  const lines = p.code.split("\n");
  const rows = lines.map((l, i) => ({ n: i + 1, l, note: p.notes[String(i + 1)] })).filter((r) => r.note);
  return (
    <div className="pp-lines">
      <p className="pp-lines-h">Line by line</p>
      {rows.map((r) => (
        <div key={r.n} className="pp-lines-row">
          <code className="pp-lines-code"><CodeLine text={r.l.trim()} /></code>
          <p><Inline t={r.note!} /></p>
        </div>
      ))}
    </div>
  );
}

function Chart() {
  return (
    <div className="pp-chart">
      <svg viewBox="0 0 520 150" role="img" aria-label="Structure chart: main calls readMarks, findAvg and printGrade">
        <g fill="none" stroke="currentColor" strokeWidth="1.4">
          <rect x="205" y="10" width="110" height="34" rx="4" /><rect x="15" y="100" width="140" height="34" rx="4" />
          <rect x="190" y="100" width="140" height="34" rx="4" /><rect x="365" y="100" width="140" height="34" rx="4" />
          <path d="M260 44 V72 M85 72 H435 M85 72 V100 M260 72 V100 M435 72 V100" />
        </g>
        <g fontFamily="var(--pp-mono)" fontSize="14" textAnchor="middle" fill="currentColor">
          <text x="260" y="32">main()</text><text x="85" y="122">readMarks()</text><text x="260" y="122">findAvg()</text><text x="435" y="122">printGrade()</text>
        </g>
      </svg>
    </div>
  );
}

function ProgramWithOutput({ code, pid }: { code: string; pid?: string }) {
  const [trace, setTrace] = React.useState(false);
  const p = pid ? PROGRAMS[pid] : undefined;
  const out = p?.trace?.[p.trace.length - 1]?.k;
  return (
    <div className="pp-prog">
      <Code code={code} label="Program" />
      {out !== undefined ? (
        <figure className="pp-code pp-out"><figcaption>Output</figcaption><pre>{out.replace(/\n$/, "")}</pre></figure>
      ) : null}
      {p ? (
        <div>
          <button className="pp-btn pp-btn-ghost" onClick={() => setTrace((x) => !x)}>{trace ? "Hide the trace" : "Trace this program line by line"}</button>
          {trace ? <Stepper pid={pid!} /> : null}
        </div>
      ) : null}
    </div>
  );
}

/* ---------------------------------------------------------------- block renderer */
export function Md({ text, progs = [] }: { text: string; progs?: string[] }) {
  const L = text.split("\n");
  const out: React.ReactNode[] = [];
  let i = 0; let k = 0; let prog = 0;
  while (i < L.length) {
    const s = L[i];
    if (s.startsWith("```")) {
      const lang = s.slice(3); const buf: string[] = []; i++;
      while (i < L.length && !L[i].startsWith("```")) buf.push(L[i++]);
      i++;
      if (i < L.length && L[i].startsWith("INPUT: ")) i++;
      const code = buf.join("\n");
      if (lang === "c" && progs.length) out.push(<ProgramWithOutput key={k++} code={code} pid={progs[prog++]} />);
      else out.push(<Code key={k++} code={code} />);
      continue;
    }
    if (s.startsWith("T: ")) {
      const rows: string[][] = [];
      while (i < L.length && L[i].startsWith("T: ")) rows.push(L[i++].slice(3).split(" | "));
      out.push(
        <div key={k++} className="pp-table-wrap"><table className="pp-table">
          <thead><tr>{rows[0].map((c, j) => <th key={j}><Inline t={c} /></th>)}</tr></thead>
          <tbody>{rows.slice(1).map((r, a) => <tr key={a}>{r.map((c, j) => <td key={j}><Inline t={c} /></td>)}</tr>)}</tbody>
        </table></div>,
      );
      continue;
    }
    if (s.startsWith("- ")) {
      const items: string[] = [];
      while (i < L.length && L[i].startsWith("- ")) items.push(L[i++].slice(2));
      out.push(<ul key={k++} className="pp-ul">{items.map((t, j) => <li key={j}><Inline t={t} /></li>)}</ul>);
      continue;
    }
    i++;
    if (!s.trim()) continue;
    if (s.startsWith("LINK: ")) out.push(<p key={k++} className="pp-link"><Inline t={s.slice(6)} /></p>);
    else if (s.startsWith("RULE: ")) out.push(<div key={k++} className="pp-box pp-rule"><span className="pp-box-k">Rule</span><p><Inline t={s.slice(6)} /></p></div>);
    else if (s.startsWith("WATCH: ")) out.push(<div key={k++} className="pp-box pp-watch"><span className="pp-box-k">Watch out</span><p><Inline t={s.slice(7)} /></p></div>);
    else if (s.startsWith("STEP: ")) out.push(<Stepper key={k++} pid={s.slice(6).trim()} />);
    else if (s.startsWith("LINES: ")) out.push(<LineTable key={k++} pid={s.slice(7).trim()} />);
    else if (s.trim() === "CHART") out.push(<Chart key={k++} />);
    else if (s.startsWith("## ")) out.push(<h4 key={k++} className="pp-h4"><Inline t={s.slice(3)} /></h4>);
    else if (s.startsWith("= ")) out.push(<p key={k++} className="pp-eq"><Inline t={s.slice(2)} /></p>);
    else out.push(<p key={k++}><Inline t={s} /></p>);
  }
  return <div className="pp-md">{out}</div>;
}
