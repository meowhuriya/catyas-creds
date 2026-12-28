"use client";

import Link from "next/link";

export default function PpsTester() {
  return (
    <div className="pp-root">
      <div className="pp-page">
        <Link href="/pps" className="pp-back">← PPS course</Link>
        <h1 className="pp-h1">Program tester</h1>
        <section className="pp-card">
          <p className="pp-card-k">Arriving 29 Dec, evening</p>
          <p>You&apos;ll type a C program here, give it input, run it, and step through it line by line with the variables showing, the same way the lesson traces work. It will also point out the common mistakes: a missing semicolon, a missing &amp; in scanf, = instead of ==.</p>
          <p className="pp-muted">It&apos;s being built and tested against a real C compiler so its answers can be trusted.</p>
        </section>
      </div>
    </div>
  );
}
