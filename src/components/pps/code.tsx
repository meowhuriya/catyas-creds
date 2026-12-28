"use client";

import * as React from "react";

/* ---------------------------------------------------------------- C code, lightly coloured */
const KW = new Set("int float char long double void return if else for while do switch case break continue struct union sizeof unsigned const static FILE NULL include".split(" "));
export function CodeLine({ text }: { text: string }) {
  const out: React.ReactNode[] = [];
  const re = /(\/\*.*?\*\/|\/\/.*$|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|#\s*include|<[a-z]+\.h>|\b\d+(?:\.\d+)?\b|\b[A-Za-z_]\w*\b)/g;
  let last = 0; let m: RegExpExecArray | null; let k = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const s = m[0]; let c = "";
    if (s.startsWith("/*") || s.startsWith("//")) c = "pp-tc";
    else if (s.startsWith('"') || s.startsWith("'") || s.startsWith("<")) c = "pp-ts";
    else if (s.startsWith("#")) c = "pp-tk";
    else if (/^\d/.test(s)) c = "pp-tn";
    else if (KW.has(s)) c = "pp-tk";
    else if (/^(printf|scanf|fgets|gets|puts|strlen|strcpy|strcat|strcmp|fopen|fclose|fprintf|fscanf|fread|fwrite|main)$/.test(s)) c = "pp-tf";
    out.push(c ? <span key={k++} className={c}>{s}</span> : s);
    last = m.index + s.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return <>{out}</>;
}
export function Code({ code, label }: { code: string; label?: string }) {
  return (
    <figure className="pp-code">
      {label ? <figcaption>{label}</figcaption> : null}
      <pre>{code.split("\n").map((l, i) => <div key={i}><CodeLine text={l} />{"\n"}</div>)}</pre>
    </figure>
  );
}

