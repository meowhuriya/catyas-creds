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
  const re = /\|\[([^\]]+)\]\||\[\[([^\]]+)\]\]|\*\*(.+?)\*\*|_\{([^}]*)\}|\^\{([^}]*)\}|`([^`\n]+)`/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let k = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) parts.push(text.slice(last, m.index));
    if (m[1] !== undefined) parts.push(<Mat key={k++} src={m[1]} det />);
    else if (m[2] !== undefined) parts.push(<Mat key={k++} src={m[2]} />);
    else if (m[3] !== undefined) parts.push(<strong key={k++} className="font-semibold"><Inline text={m[3]} /></strong>);
    else if (m[4] !== undefined) parts.push(<sub key={k++}>{m[4]}</sub>);
    else if (m[5] !== undefined) parts.push(<sup key={k++}>{m[5]}</sup>);
    else parts.push(<code key={k++} className="lesson-code-inline">{m[6]}</code>);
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
            {lines.map((l, j) => (
              <React.Fragment key={j}>
                {j > 0 && <br />}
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
