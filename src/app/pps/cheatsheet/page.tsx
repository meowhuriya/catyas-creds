"use client";

import * as React from "react";
import Link from "next/link";
import cheat from "@/data/pps-cheat.json";
import { Md } from "@/components/pps/rich";

const C = cheat as { h: string; body: string }[];

export default function PpsCheat() {
  return (
    <div className="pp-root">
      <div className="pp-page">
        <Link href="/pps" className="pp-back">← PPS course</Link>
        <h1 className="pp-h1">C cheat sheet</h1>
        <p className="pp-muted">Everything for the five units on one page: syntax, the program patterns from your slip, and the mistakes that cost marks.</p>
        <nav className="pp-toc">{C.map((c, i) => <a key={i} href={`#c${i}`}>{c.h}</a>)}</nav>
        {C.map((c, i) => (
          <section key={i} id={`c${i}`} className="pp-card pp-cheat">
            <h2 className="pp-h2">{c.h}</h2>
            <Md text={c.body} />
          </section>
        ))}
      </div>
    </div>
  );
}
