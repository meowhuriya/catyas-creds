"use client";

import * as React from "react";
import { Code, CodeLine } from "@/components/pps/code";
import { useCourse } from "@/components/learn/ctx";

/* ---------------------------------------------------------------- inline text
   **bold**  *italic*  `code`  x^{2}  y_{1}  frac{a}{b}  (one level: no braces inside) */
export function Inline({ t }: { t: string }) {
  const parts: React.ReactNode[] = [];
  const re = /(\*\*[^*]+\*\*|`[^`]+`|(?<![\w*])\*[A-Za-z][^*\n]*?\*(?![\w*])|\^\{[^}]+\}|_\{[^}]+\}|frac\{[^}]*\}\{[^}]*\})/g;
  let last = 0; let m: RegExpExecArray | null; let k = 0;
  while ((m = re.exec(t))) {
    if (m.index > last) parts.push(t.slice(last, m.index));
    const s = m[0];
    if (s.startsWith("**")) parts.push(<strong key={k++}><Inline t={s.slice(2, -2)} /></strong>);
    else if (s.startsWith("`")) parts.push(<code key={k++} className="pp-ic">{s.slice(1, -1)}</code>);
    else if (s.startsWith("^{")) parts.push(<sup key={k++}>{s.slice(2, -1)}</sup>);
    else if (s.startsWith("_{")) parts.push(<sub key={k++}>{s.slice(2, -1)}</sub>);
    else if (s.startsWith("frac{")) {
      const f = /^frac\{([^}]*)\}\{([^}]*)\}$/.exec(s)!;
      parts.push(<span key={k++} className="ln-frac"><span>{f[1]}</span><span>{f[2]}</span></span>);
    } else parts.push(<em key={k++}>{s.slice(1, -1)}</em>);
    last = m.index + s.length;
  }
  if (last < t.length) parts.push(t.slice(last));
  return <>{parts}</>;
}

/* ---------------------------------------------------------------- pictures */
export function Fig({ id, cap }: { id: string; cap?: string }) {
  const c = useCourse(); const svg = c.figs[id]; if (!svg) return null;
  return (
    <figure className="ln-fig">
      {/* Authored SVG from the course file, not user content. */}
      <div className="ln-fig-svg" dangerouslySetInnerHTML={{ __html: svg }} />
      {cap ? <figcaption><Inline t={cap} /></figcaption> : null}
    </figure>
  );
}
export function Frames({ id }: { id: string }) {
  const c = useCourse(); const fr = c.frames[id] ?? []; const [i, setI] = React.useState(0);
  if (!fr.length) return null;
  const f = fr[Math.min(i, fr.length - 1)];
  return (
    <figure className="ln-frames">
      <div className="ln-fig-svg" dangerouslySetInnerHTML={{ __html: f.svg }} />
      <figcaption>
        <span className="ln-frames-n">Step {i + 1} of {fr.length}</span>
        <p><Inline t={f.cap} /></p>
        <div className="pp-row pp-row-tight">
          <button className="pp-btn pp-btn-ghost pp-btn-sm" disabled={i === 0} onClick={() => setI(i - 1)}>← Back</button>
          <button className="pp-btn pp-btn-sm" disabled={i === fr.length - 1} onClick={() => setI(i + 1)}>Next step →</button>
          {i > 0 ? <button className="pp-link-btn pp-small" onClick={() => setI(0)}>Start again</button> : null}
        </div>
      </figcaption>
    </figure>
  );
}

/* ---------------------------------------------------------------- programs */
function LineTable({ pid }: { pid: string }) {
  const p = useCourse().programs[pid]; if (!p) return null;
  const rows = p.code.split("\n").map((l, i) => ({ n: i + 1, l, note: p.notes[String(i + 1)] })).filter((r) => r.note);
  return (
    <div className="pp-lines">
      <p className="pp-lines-h">Line by line</p>
      {rows.map((r) => (
        <div key={r.n} className="pp-lines-row"><code className="pp-lines-code"><CodeLine text={r.l.trim()} /></code><p><Inline t={r.note!} /></p></div>
      ))}
    </div>
  );
}
function Program({ pid }: { pid: string }) {
  const p = useCourse().programs[pid]; if (!p) return null;
  return (
    <div className="pp-prog">
      <Code code={p.code} label={p.title} />
      {p.input ? <figure className="pp-code pp-out"><figcaption>You type</figcaption><pre>{p.input}</pre></figure> : null}
      <figure className="pp-code pp-out"><figcaption>Output (from really running it)</figcaption><pre>{p.output.replace(/\n$/, "")}</pre></figure>
    </div>
  );
}

/* ---------------------------------------------------------------- block renderer
   LINK: / RULE: / WATCH: / WHY: / EQ: / FIG: id | cap / FRAMES: id / PROG: id / LINES: id / T: a | b / - list / 1. steps / ## heading */
export function Md({ text }: { text: string }) {
  const L = text.split("\n"); const out: React.ReactNode[] = [];
  let i = 0; let k = 0;
  while (i < L.length) {
    const s = L[i];
    if (s.startsWith("```")) {
      const buf: string[] = []; i++;
      while (i < L.length && !L[i].startsWith("```")) buf.push(L[i++]);
      i++; out.push(<Code key={k++} code={buf.join("\n")} />); continue;
    }
    if (s.startsWith("EQ: ")) {
      const eqs: string[] = [];
      while (i < L.length && L[i].startsWith("EQ: ")) eqs.push(L[i++].slice(4));
      out.push(<div key={k++} className="ln-eqs">{eqs.map((e, j) => {
        const [lhs, note] = e.split("  ## ");
        return <p key={j} className="ln-eq"><span><Inline t={lhs} /></span>{note ? <span className="ln-eq-note"><Inline t={note} /></span> : null}</p>;
      })}</div>);
      continue;
    }
    if (s.startsWith("T: ")) {
      const rows: string[][] = [];
      while (i < L.length && L[i].startsWith("T: ")) rows.push(L[i++].slice(3).split(" | "));
      out.push(<div key={k++} className="pp-table-wrap"><table className="pp-table">
        <thead><tr>{rows[0].map((c, j) => <th key={j}><Inline t={c} /></th>)}</tr></thead>
        <tbody>{rows.slice(1).map((r, a) => <tr key={a}>{r.map((c, j) => <td key={j}><Inline t={c} /></td>)}</tr>)}</tbody>
      </table></div>);
      continue;
    }
    if (s.startsWith("- ")) {
      const items: string[] = [];
      while (i < L.length && L[i].startsWith("- ")) items.push(L[i++].slice(2));
      out.push(<ul key={k++} className="pp-ul">{items.map((t, j) => <li key={j}><Inline t={t} /></li>)}</ul>); continue;
    }
    if (/^\d+\. /.test(s)) {
      const items: string[] = [];
      while (i < L.length && /^\d+\. /.test(L[i])) items.push(L[i++].replace(/^\d+\. /, ""));
      out.push(<ol key={k++} className="ln-ol">{items.map((t, j) => <li key={j}><Inline t={t} /></li>)}</ol>); continue;
    }
    i++;
    if (!s.trim()) continue;
    if (s.startsWith("LINK: ")) out.push(<p key={k++} className="pp-link"><Inline t={s.slice(6)} /></p>);
    else if (s.startsWith("RULE: ")) out.push(<div key={k++} className="pp-box pp-rule"><span className="pp-box-k">Rule</span><p><Inline t={s.slice(6)} /></p></div>);
    else if (s.startsWith("WATCH: ")) out.push(<div key={k++} className="pp-box pp-watch"><span className="pp-box-k">Watch out</span><p><Inline t={s.slice(7)} /></p></div>);
    else if (s.startsWith("WHY: ")) out.push(<div key={k++} className="pp-box ln-why"><span className="pp-box-k">Why</span><p><Inline t={s.slice(5)} /></p></div>);
    else if (s.startsWith("FIG: ")) { const [id, cap] = s.slice(5).split(" | "); out.push(<Fig key={k++} id={id.trim()} cap={cap} />); }
    else if (s.startsWith("FRAMES: ")) out.push(<Frames key={k++} id={s.slice(8).trim()} />);
    else if (s.startsWith("PROG: ")) out.push(<Program key={k++} pid={s.slice(6).trim()} />);
    else if (s.startsWith("LINES: ")) out.push(<LineTable key={k++} pid={s.slice(7).trim()} />);
    else if (s.startsWith("## ")) out.push(<h4 key={k++} className="pp-h4"><Inline t={s.slice(3)} /></h4>);
    else out.push(<p key={k++}><Inline t={s} /></p>);
  }
  return <div className="pp-md">{out}</div>;
}
