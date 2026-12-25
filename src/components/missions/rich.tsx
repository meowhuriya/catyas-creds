"use client";

import * as React from "react";
import type { Fig } from "@/lib/missions/store";

/** Inline markup: **bold**, _{sub}, ^{sup} (nesting allowed). */
export function Inl({ t }: { t: string }) {
  return <>{parse(String(t ?? ""), "i")}</>;
}

function close(s: string, from: number) {
  let d = 0;
  for (let i = from; i < s.length; i++) {
    if (s[i] === "{") d++;
    else if (s[i] === "}") { d--; if (d === 0) return i; }
  }
  return -1;
}

function parse(s: string, key: string): React.ReactNode[] {
  const out: React.ReactNode[] = [];
  let buf = "", i = 0, n = 0;
  const flush = () => { if (buf) { out.push(buf); buf = ""; } };
  while (i < s.length) {
    if (s.startsWith("**", i)) {
      const j = s.indexOf("**", i + 2);
      if (j > i) { flush(); out.push(<b key={`${key}b${n++}`}>{parse(s.slice(i + 2, j), `${key}b${n}`)}</b>); i = j + 2; continue; }
    }
    if ((s[i] === "_" || s[i] === "^") && s[i + 1] === "{") {
      const j = close(s, i + 1);
      if (j > 0) {
        flush();
        const inner = parse(s.slice(i + 2, j), `${key}s${n}`);
        out.push(s[i] === "_" ? <sub key={`${key}s${n++}`}>{inner}</sub> : <sup key={`${key}s${n++}`}>{inner}</sup>);
        i = j + 1; continue;
      }
    }
    buf += s[i]; i++;
  }
  flush();
  return out;
}

export function FigureBox({ f, cap, fig, parts = true }: { f: string; cap: string; fig?: Fig; parts?: boolean }) {
  return (
    <>
      <figure className="ms-fig">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/tutor/edc/${f}`} alt={cap} loading="lazy" />
        <figcaption><Inl t={cap} /></figcaption>
      </figure>
      {parts && fig && fig.parts.length > 0 && (
        <details className="ms-dg">
          <summary>Read this diagram, part by part</summary>
          <ul>{fig.parts.map(([a, b], k) => <li key={k}><b><Inl t={a} />:</b> <Inl t={b} /></li>)}</ul>
          {fig.draw.length > 0 && (<><p><b>Draw it in this order:</b></p><ol>{fig.draw.map((x, k) => <li key={k}><Inl t={x} /></li>)}</ol></>)}
          {fig.watch && <p className="ms-warn">⚠️ <Inl t={fig.watch} /></p>}
        </details>
      )}
    </>
  );
}

/** Block markup used in lessons and answers: "- " bullets, "T:" table rows, FIG:, "## ", "= " equations, "! " boxed. */
export function Md({ text, figs = [], parts = true }: { text: string; figs?: Fig[]; parts?: boolean }) {
  const out: React.ReactNode[] = [];
  let ul: string[] | null = null, tb: string[][] | null = null, k = 0;
  const flush = () => {
    if (ul) { const items = ul; out.push(<ul key={k++}>{items.map((x, i) => <li key={i}><Inl t={x} /></li>)}</ul>); ul = null; }
    if (tb) {
      const rows = tb;
      out.push(<div className="ms-tbl" key={k++}><table><tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, j) => (i ? <td key={j}><Inl t={c} /></td> : <th key={j}><Inl t={c} /></th>))}</tr>)}</tbody></table></div>);
      tb = null;
    }
  };
  for (const raw of String(text || "").split("\n")) {
    const l = raw.trimEnd();
    if (!l.trim()) { flush(); continue; }
    const lt = l.trimStart();
    if (lt.startsWith("- ")) { if (tb) flush(); (ul ||= []).push(lt.slice(2)); continue; }
    if (l.startsWith("T:")) { if (ul) flush(); (tb ||= []).push(l.slice(2).split("|").map((x) => x.trim())); continue; }
    flush();
    if (l.startsWith("FIG:")) {
      const m = l.match(/FIG:\/tutor\/edc\/([^|]+)\|?(.*)/);
      if (m) { const f = m[1].trim(); out.push(<FigureBox key={k++} f={f} cap={m[2].trim()} fig={figs.find((x) => x.f === f)} parts={parts} />); }
      continue;
    }
    if (l.startsWith("## ")) { out.push(<p className="ms-sech" key={k++}><Inl t={l.slice(3)} /></p>); continue; }
    if (l.startsWith("🔗")) { out.push(<p className="ms-bridge" key={k++}><Inl t={l.replace(/^🔗\s*/, "")} /></p>); continue; }
    if (l.startsWith("📘")) { out.push(<div className="ms-word" key={k++}><span>New word</span><Inl t={l.replace(/^📘\s*/, "")} /></div>); continue; }
    if (l.startsWith("= ")) { out.push(<div className="ms-eq" key={k++}><Inl t={l.slice(2)} /></div>); continue; }
    if (l.startsWith("! ")) { out.push(<div key={k++}><span className="ms-boxed"><Inl t={l.slice(2)} /></span></div>); continue; }
    out.push(<p key={k++}><Inl t={l} /></p>);
  }
  flush();
  return <>{out}</>;
}
