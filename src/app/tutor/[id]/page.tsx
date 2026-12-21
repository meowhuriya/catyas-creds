"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { ReaderRoot, ReaderSettings } from "@/components/lessons/reader";
import { TI } from "@/components/tutor/answer";
import { ExamAnswer, Practice, Recall, Understand } from "@/components/tutor/stages";
import { STATUS_LABEL, TQS, fmtDue, lastScore, qLabel, sinceCheckpoint, statusOf, tq, useTutor } from "@/lib/tutor/store";

const STAGES = [
  ["learn", "1 · Understand"],
  ["exam", "2 · Exam answer"],
  ["practice", "3 · Practice"],
  ["recall", "4 · Recall"],
] as const;
type Stage = (typeof STAGES)[number][0];

export default function TutorQuestionPage() {
  const { id } = useParams<{ id: string }>();
  const q = tq(id);
  const store = useTutor();
  const p = q ? store.q[q.id] : undefined;
  const [stage, setStage] = React.useState<Stage>("learn");
  const [aa, setAa] = React.useState(false);
  React.useEffect(() => {
    if (!p) return;
    setStage(p.practiceDone || p.sessions.length ? "recall" : p.examRead ? "practice" : p.learnDone ? "exam" : "learn");
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!q) return <p className="p-6">Question not found. <Link href="/tutor" className="underline">Chemistry Tutor</Link></p>;
  const i = TQS.indexOf(q);
  const prev = TQS[i - 1], next = TQS[i + 1];
  const st = statusOf(p);
  const ls = lastScore(p);
  const go = (s: Stage) => { setStage(s); if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" }); };
  return (
    <ReaderRoot className="-mx-2 sm:mx-0">
      <div className="mx-auto max-w-[780px] px-4 py-6 sm:px-6 space-y-5">
        <div className="flex items-center justify-between gap-3">
          <Link href="/tutor" className="rd-pill"><ArrowLeft className="h-4 w-4" /> Chemistry Tutor</Link>
          <button type="button" className="rd-pill" onClick={() => setAa(!aa)}>Aa</button>
        </div>
        {aa && <div className="rd-card p-4"><ReaderSettings showWidth={false} /></div>}
        <header className="space-y-2">
          <p className="rd-label">{qLabel(q)} · {q.unitName} · {q.marks} marks</p>
          <h1 className="rd-title text-[1.6em]"><TI text={q.q} noBlur /></h1>
          <div className="flex flex-wrap gap-2 text-[13px]">
            <span className="rd-tag">{STATUS_LABEL[st]}</span>
            {ls !== null && <span className="rd-tag">Last recall {Math.round(ls * 100)}%</span>}
            {p?.due && <span className="rd-tag">Review {fmtDue(p.due)}</span>}
            {p?.illusion && <span className="rd-tag" style={{ color: "var(--r-bad)" }}>Illusion alert</span>}
            {q.ext && <span className="rd-tag">+10M</span>}
          </div>
        </header>
        <nav className="tu-stages" aria-label="Stages">
          {STAGES.map(([k, l]) => <button key={k} type="button" onClick={() => go(k)} className={cn("tu-stage", stage === k && "is-on")}>{l}</button>)}
        </nav>
        {stage === "learn" && <Understand q={q} onDone={() => go("exam")} />}
        {stage === "exam" && <ExamAnswer q={q} onDone={() => go("practice")} />}
        {stage === "practice" && <Practice q={q} onDone={() => go("recall")} />}
        {stage === "recall" && <Recall q={q} />}
        {stage === "recall" && sinceCheckpoint(store).length >= 3 && (
          <Link href="/tutor#test" className="rd-card rd-hover block p-4"><p className="rd-label">Checkpoint ready</p><p>You&apos;ve studied {sinceCheckpoint(store).length} questions since your last test. Take a 5-minute mixed test before the next one →</p></Link>
        )}
        <div className="flex justify-between gap-3 pt-4 rd-rule-top">
          {prev ? <Link href={`/tutor/${prev.id}`} className="rd-pill"><ArrowLeft className="h-4 w-4" /> {qLabel(prev)}</Link> : <span />}
          {next ? <Link href={`/tutor/${next.id}`} className="rd-pill">{qLabel(next)} <ArrowRight className="h-4 w-4" /></Link> : <span />}
        </div>
      </div>
    </ReaderRoot>
  );
}
