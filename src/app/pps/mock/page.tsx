"use client";

import Link from "next/link";

export default function PpsMock() {
  return (
    <div className="pp-root">
      <div className="pp-page">
        <Link href="/pps" className="pp-back">← PPS course</Link>
        <h1 className="pp-h1">Mock exam</h1>
        <section className="pp-card">
          <p className="pp-card-k">Opens 1 Jan</p>
          <p>All 34 slip questions in a random order, with a timer for the whole paper and for each question. You write each answer on paper, then mark it against the checklist. Every question is tracked separately, and anything under 9/10 goes straight to your Fix list for the evening of 1 Jan.</p>
        </section>
      </div>
    </div>
  );
}
