"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

/** A matrix (brackets) or determinant (bars) from "a b; c d". */
export function Mat({ src, det }: { src: string; det?: boolean }) {
  const rows = src.split(";").map((r) => r.trim().split(/\s+/).filter(Boolean));
  const cols = Math.max(...rows.map((r) => r.length));
  return (
    <span className={cn("mx-0.5 inline-flex items-stretch align-middle", det ? "lesson-det" : "lesson-mat")}>
      <span className="lesson-mat-l" aria-hidden />
      <span className="inline-grid gap-x-2.5 px-1.5 py-0.5 text-center tabular-nums" style={{ gridTemplateColumns: `repeat(${cols}, auto)` }}>
        {rows.flatMap((r, i) => Array.from({ length: cols }, (_, j) => <span key={`${i}-${j}`}>{r[j] ?? ""}</span>))}
      </span>
      <span className="lesson-mat-r" aria-hidden />
    </span>
  );
}

/** Inline markup: **bold**, `code`, _{sub}, ^{sup}, [[a b; c d]] matrix, |[a b; c d]| determinant. */
export function Inline({ text }: { text: string }) {
  const parts: React.ReactNode[] = [];
  const re = /\|\[([^\]]+)\]\||\[\[([^\]]+)\]\]|\*\*(.+?)\*\*|(_|\^)\{|`([^`\n]+)`/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let k = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) parts.push(text.slice(last, m.index));
    if (m[1] !== undefined) parts.push(<Mat key={k++} src={m[1]} det />);
    else if (m[2] !== undefined) parts.push(<Mat key={k++} src={m[2]} />);
    else if (m[3] !== undefined) parts.push(<strong key={k++} className="font-semibold"><Inline text={m[3]} /></strong>);
    else if (m[4] !== undefined) {
      // _{...} / ^{...}, braces may nest: e^{V/ηV_{T}}
      let d = 0, j = m.index + 1;
      for (; j < text.length; j++) { if (text[j] === "{") d++; else if (text[j] === "}" && --d === 0) break; }
      if (j >= text.length) { parts.push(m[0]); last = m.index + m[0].length; continue; }
      const inner = <Inline text={text.slice(m.index + 2, j)} />;
      parts.push(m[4] === "_" ? <sub key={k++}>{inner}</sub> : <sup key={k++}>{inner}</sup>);
      last = j + 1; re.lastIndex = j + 1; continue;
    }
    else parts.push(<code key={k++} className="lesson-code-inline">{m[5]}</code>);
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return <>{parts}</>;
}

function Table({ lines }: { lines: string[] }) {
  const rows = lines.map((l) => l.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim()));
  const [head, ...body] = rows;
  return (
    <div className="lesson-table-wrap">
      <table className="lesson-table">
        <thead><tr>{head.map((c, i) => <th key={i}><Inline text={c} /></th>)}</tr></thead>
        <tbody>{body.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}><Inline text={c} /></td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}

/** A line that is a reaction or a stand-alone equation: shown as its own indented block. */
export function isEq(l: string) {
  const t = l.trim();
  if (t.length > 170 || /[.?!]\s+[A-Z]/.test(t)) return false;
  if (/→|⇌|⟶|⇒/.test(t)) return !/^[A-Z][a-z]+( [a-z]+){4,}/.test(t) || /^\S+.{0,40}→/.test(t);
  return /^[A-Za-zΔ°εE][\w°₀-₉⁰-⁹^{}()+\-−×/·∝ ]{0,40}=\s*\S/.test(t) && !/\b(is|are|the|and|so|of)\b/i.test(t.split("=")[0]);
}

function Blocks({ text }: { text: string }) {
  const blocks = text.split(/\n\s*\n/);
  return (
    <>
      {blocks.map((b, i) => {
        const lines = b.split("\n").filter((l) => l.trim());
        if (!lines.length) return null;
        if (lines.every((l) => l.trim().startsWith("|"))) return <Table key={i} lines={lines} />;
        if (lines.every((l) => /^- /.test(l.trim())))
          return (
            <ul key={i} className="list-disc space-y-1 pl-5">
              {lines.map((l, j) => <li key={j}><Inline text={l.trim().slice(2)} /></li>)}
            </ul>
          );
        if (lines.every((l) => /^\d+\. /.test(l.trim())))
          return (
            <ol key={i} className="list-decimal space-y-1 pl-5">
              {lines.map((l, j) => <li key={j}><Inline text={l.trim().replace(/^\d+\. /, "")} /></li>)}
            </ol>
          );
        return (
          <p key={i}>
            {lines.map((l, j) => isEq(l) ? (
              <span key={j} className="lesson-eq"><Inline text={l.trim()} /></span>
            ) : (
              <React.Fragment key={j}>
                {j > 0 && !isEq(lines[j - 1]) && <br />}
                <Inline text={l} />
              </React.Fragment>
            ))}
          </p>
        );
      })}
    </>
  );
}

/** Blocks: blank line = paragraph, "- " bullets, "1. " steps, "| a | b |" tables, ``` code ``` blocks. */
export function Rich({ text, className }: { text: string; className?: string }) {
  const segs = text.split(/```[a-z]*\n?([\s\S]*?)```/);
  return (
    <div className={cn("space-y-3", className)}>
      {segs.map((s, i) =>
        i % 2 === 1 ? (
          <pre key={i} className="lesson-code"><code>{s.replace(/\n$/, "")}</code></pre>
        ) : s.trim() ? (
          <Blocks key={i} text={s.trim()} />
        ) : null
      )}
    </div>
  );
}
