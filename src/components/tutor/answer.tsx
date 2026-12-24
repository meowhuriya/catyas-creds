"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { FIG_BASE } from "@/lib/tutor/store";

const BlurCtx = React.createContext(false);

/** A click-to-reveal pill (blur anchors). */
export function Blur({ children, block }: { children: React.ReactNode; block?: boolean }) {
  const on = React.useContext(BlurCtx);
  const [shown, setShown] = React.useState(false);
  React.useEffect(() => setShown(false), [on]);
  if (!on) return <>{children}</>;
  return (
    <span
      role="button"
      tabIndex={0}
      onClick={() => setShown((s) => !s)}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setShown((s) => !s); } }}
      className={cn("tu-blur", shown && "is-shown", block && "is-block")}
      title={shown ? "Hide again" : "Recall it, then tap to check"}
    >
      {children}
    </span>
  );
}

const NUM = /(\d[\d.,]*(?:\s?[–-]\s?\d[\d.,]*)?\s?(?:ppm|°C|˚C|kg\/cm\^\{2\}|mg\/L|kcal\/kg|kJ\/kg|nm|V|M|atm|%|hours|mV))/g;

/** Inline markup: **bold**, _{sub}, ^{sup}. With blur on, bold terms and numbers with units become pills. */
export function TI({ text, noBlur }: { text: string; noBlur?: boolean }) {
  const blur = React.useContext(BlurCtx) && !noBlur;
  const out: React.ReactNode[] = [];
  const re = /\*\*(.+?)\*\*|_\{([^}]*)\}|\^\{([^}]*)\}/g;
  let last = 0, k = 0;
  let m: RegExpExecArray | null;
  const plain = (s: string) => {
    if (!blur) { out.push(s); return; }
    let l = 0; let n: RegExpExecArray | null; NUM.lastIndex = 0;
    while ((n = NUM.exec(s))) {
      if (n.index > l) out.push(s.slice(l, n.index));
      out.push(<Blur key={`n${k++}`}>{n[1]}</Blur>);
      l = n.index + n[0].length;
    }
    if (l < s.length) out.push(s.slice(l));
  };
  while ((m = re.exec(text))) {
    if (m.index > last) plain(text.slice(last, m.index));
    if (m[1] !== undefined) out.push(blur ? <Blur key={k++}><strong><TI text={m[1]} noBlur /></strong></Blur> : <strong key={k++} className="font-semibold"><TI text={m[1]} noBlur /></strong>);
    else if (m[2] !== undefined) out.push(<sub key={k++}>{m[2]}</sub>);
    else out.push(<sup key={k++}>{m[3]}</sup>);
    last = m.index + m[0].length;
  }
  if (last < text.length) plain(text.slice(last));
  return <>{out}</>;
}

export function Figure({ files, cap, labels, onLabel }: { files: string[]; cap: string; labels?: string[]; onLabel?: (l: string, got: boolean) => void }) {
  const [ticked, setTicked] = React.useState<Record<string, boolean>>({});
  return (
    <figure className="tu-fig">
      <div className={cn("tu-fig-imgs", files.length > 1 && "is-pair")} role="img" aria-label={cap}>
        {files.map((f) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={f} src={f.startsWith("/") ? f : FIG_BASE + f} alt={cap} loading="lazy" />
        ))}
      </div>
      <figcaption className="rd-muted"><TI text={cap} noBlur /></figcaption>
      {labels && labels.length > 0 && (
        <div className="tu-labels">
          <p className="rd-label">Must-draw labels</p>
          <div className="flex flex-wrap gap-1.5">
            {labels.map((l) => (
              <button key={l} type="button" onClick={() => { const v = !ticked[l]; setTicked({ ...ticked, [l]: v }); onLabel?.(l, v); }} className={cn("rd-pill", ticked[l] && "is-good")}>
                <span>{ticked[l] ? "✓ " : ""}<TI text={l} noBlur /></span>
              </button>
            ))}
          </div>
        </div>
      )}
    </figure>
  );
}

/** Renders an exam answer: ## headings, = equations, ! final answer, T: tables, - bullets, FIG: figures. */
export function AnswerView({ text, blur, labels, onLabel }: { text: string; blur?: boolean; labels?: Record<string, string[]>; onLabel?: (fig: string, l: string, got: boolean) => void }) {
  const lines = text.split("\n");
  const nodes: React.ReactNode[] = [];
  let i = 0, k = 0;
  while (i < lines.length) {
    const s = lines[i].trim();
    if (!s) { i++; continue; }
    if (s.startsWith("T:")) {
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().startsWith("T:")) { rows.push(lines[i].trim().slice(2).split("|").map((c) => c.trim())); i++; }
      const [head, ...body] = rows;
      nodes.push(
        <div key={k++} className="lesson-table-wrap">
          <table className="lesson-table">
            <thead><tr>{head.map((c, j) => <th key={j}><TI text={c} noBlur /></th>)}</tr></thead>
            <tbody>{body.map((r, a) => <tr key={a}>{r.map((c, j) => <td key={j}>{j === 0 ? <TI text={c} noBlur /> : <TI text={c} />}</td>)}</tr>)}</tbody>
          </table>
        </div>
      );
      continue;
    }
    if (s.startsWith("- ")) {
      const items: string[] = [];
      while (i < lines.length && (lines[i].trim().startsWith("- ") || (/^\s{2,}\S/.test(lines[i]) && items.length))) {
        const t = lines[i].trim();
        if (t.startsWith("- ")) items.push(t.slice(2)); else items[items.length - 1] += "\n" + t;
        i++;
      }
      nodes.push(<ul key={k++} className="tu-ul">{items.map((t, j) => <li key={j}>{t.split("\n").map((x, z) => <React.Fragment key={z}>{z > 0 && <br />}<TI text={x} /></React.Fragment>)}</li>)}</ul>);
      continue;
    }
    if (s.startsWith("## ")) nodes.push(<h4 key={k++} className="tu-h"><TI text={s.slice(3)} noBlur /></h4>);
    else if (s.startsWith("= ")) nodes.push(<div key={k++} className="tu-eq"><Blur block><TI text={s.slice(2)} noBlur /></Blur></div>);
    else if (s.startsWith("! ")) nodes.push(<div key={k++} className="rd-answer"><Blur block><TI text={s.slice(2)} noBlur /></Blur></div>);
    else if (s.startsWith("FIG:")) {
      const [f, cap] = s.slice(4).split("|");
      const files = f.split(",").map((x) => x.trim());
      const labs = files.flatMap((x) => labels?.[x] ?? []);
      nodes.push(<Figure key={k++} files={files} cap={(cap ?? "").trim()} labels={labs} onLabel={onLabel ? (l, g) => onLabel(files[0], l, g) : undefined} />);
    } else if (s.startsWith("**What happens:**")) nodes.push(<p key={k++} className="tu-happen"><span className="tu-happen-ic" aria-hidden>⚗️</span><span><TI text={s} /></span></p>);
    else if (/^\*\*(What it means|What 1\.21 means|What 0\.482 means|Notice|The key surprise|Sense check|Why it matters|Why this matters|Key point|Physical meaning|Meaning|Result|Reading it|In one line|The pattern|Why it's useful|Why it happens)/.test(s)) nodes.push(<p key={k++} className="tu-insight"><span className="tu-happen-ic" aria-hidden>✨</span><span><TI text={s} /></span></p>);
    else if (/^\*\*(What would go wrong|Is the current exactly zero|Careful|Watch out)/.test(s)) nodes.push(<p key={k++} className="tu-warn"><span className="tu-happen-ic" aria-hidden>⚠️</span><span><TI text={s} /></span></p>);
    else if (/^(\*\*)?(Memory trick|Quick check|Easy way to remember|Think of it|Verdict|Pattern|Remember)/.test(s) || s.startsWith("💡")) nodes.push(<p key={k++} className="tu-tip"><span className="tu-happen-ic" aria-hidden>💡</span><span><TI text={s.replace(/^💡\s*/, "")} /></span></p>);
    else nodes.push(<p key={k++}><TI text={s} /></p>);
    i++;
  }
  return <BlurCtx.Provider value={!!blur}><div className="tu-answer space-y-3">{nodes}</div></BlurCtx.Provider>;
}
