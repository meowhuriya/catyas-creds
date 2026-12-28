"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Lock, PanelLeftOpen } from "lucide-react";
import { LessonTimer, usePace } from "@/components/lessons/lesson-timer";
import rawPlan from "@/data/edc-plan.json";
import dynamic from "next/dynamic";
import { CUES } from "@/components/lab/cues";
import { cn } from "@/lib/utils";
import { AnswerView, TI } from "@/components/tutor/answer";
import { SectionCheck, buildSectionChecks, cleanChecks, type CheckItem } from "@/components/lessons/section-check";
import { ExamWrite, lessonExamQs } from "@/components/lessons/exam-write";
import { LESSONS, Lesson, LessonProgress, LessonStage, answerQuick, markOpened, markRead, markSectionCheck, useLessonStore } from "@/lib/lessons/store";
import { edcQ } from "@/lib/tutor/edc";
import type { TutorQ } from "@/lib/tutor/store";

const ROMAN = ["", "I", "II", "III", "IV", "V"];
export const EDC_STAGES = ["Not started", "Foundation learning", "Concept learning", "Technical understanding", "Exam preparation", "Recall practice", "Mastered"];
const STAGE_LABEL: Record<LessonStage, string> = { foundation: "Basics", concept: "How it works", technical: "The technical part", visual: "Picture it", apps: "Where it's used" };
const STAGE_RANK: Record<LessonStage, number> = { foundation: 1, concept: 2, technical: 3, visual: 3, apps: 3 };

export const EDC_LESSONS = LESSONS.filter((l) => l.subject === "EC104ES" && l.order !== undefined).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
export const isEdcCourse = (l: Lesson) => l.subject === "EC104ES" && l.order !== undefined;

const dayOf = (iso: string) => new Date(iso).toLocaleDateString("en-CA");
const today = () => new Date().toLocaleDateString("en-CA");

/** stable progress key of a section (merged lessons keep the keys their sections had) */
export const secKey = (l: Lesson, i: number) => (l.sections[i] as { key?: string }).key ?? String(i);

export function sectionChecks(l: Lesson): CheckItem[][] {
  return l.sections.map((s) => (s.checks ? (s.checks as CheckItem[]) : cleanChecks(buildSectionChecks(s.body, s.h))));
}

export type QStatus = { q: TutorQ; tries: number; last: number | null; lastAt: string | null; goodDays: number; mastered: boolean; due: boolean };
export function qStatus(lp: LessonProgress | undefined, q: TutorQ): QStatus {
  const h = lp?.recall?.[q.id] ?? [];
  const last = h.length ? h[h.length - 1] : null;
  const goodDays = new Set(h.filter((x) => x.score >= 9).map((x) => dayOf(x.at))).size;
  const mastered = goodDays >= 2;
  const due = !!last && !mastered && (last.score < 9 || dayOf(last.at) < today());
  return { q, tries: h.length, last: last ? last.score : null, lastAt: last?.at ?? null, goodDays, mastered, due };
}

export function edcStatus(l: Lesson, lp: LessonProgress | undefined, checks = sectionChecks(l)) {
  const qs = lessonExamQs(l.subject, l.unit, l.qbank);
  const secDone = l.sections.map((_, i) => (checks[i].length ? checks[i].every((_, j) => lp?.sec?.[`${secKey(l, i)}-${j}`]) : !!lp?.sec?.[`${secKey(l, i)}-ok`]));
  const firstOpen = secDone.findIndex((d) => !d);
  const totalChecks = checks.reduce((a, c) => a + Math.max(1, c.length), 0) + l.quick.length;
  const gotChecks = checks.reduce((a, c, i) => a + (c.length ? c.filter((_, j) => lp?.sec?.[`${secKey(l, i)}-${j}`] === "got").length : lp?.sec?.[`${secKey(l, i)}-ok`] ? 1 : 0), 0);
  const quickRight = l.quick.filter((q, i) => lp?.quick?.[i] === q.answer).length;
  const quickAnswered = l.quick.filter((_, i) => lp?.quick?.[i] !== undefined).length;
  const understanding = totalChecks ? (gotChecks + quickRight) / totalChecks : 0;
  const understood = l.ready !== false && l.sections.length > 0 && firstOpen < 0 && quickAnswered === l.quick.length;
  const st = qs.map((q) => qStatus(lp, q));
  const recall = qs.length ? st.reduce((a, s) => a + (s.last ?? 0) / 10, 0) / qs.length : l.quick.length ? quickRight / l.quick.length : 0;
  const readiness = qs.length ? st.reduce((a, s) => a + Math.min(s.goodDays, 2) / 2, 0) / qs.length : null;
  let stage = 0;
  if (lp?.opened || Object.keys(lp?.sec ?? {}).length) {
    if (firstOpen >= 0) stage = Math.max(1, STAGE_RANK[l.sections[firstOpen].stage ?? "technical"]);
    else if (!understood) stage = 3;
    else if (!qs.length) stage = quickRight === l.quick.length ? 6 : 5;
    else if (st.every((s) => s.mastered)) stage = 6;
    else if (st.some((s) => s.tries)) stage = 5;
    else stage = 4;
  }
  return { qs, st, secDone, firstOpen, understanding, understood, recall, readiness, stage };
}

function Meter({ label, v, note }: { label: string; v: number | null; note?: string }) {
  return (
    <div className="edc-meter">
      <div className="flex items-baseline justify-between gap-2"><span className="text-[13px] font-semibold">{label}</span><span className="rd-muted text-[13px] tabular-nums">{v === null ? "–" : `${Math.round(v * 100)}%`}</span></div>
      <div className="rd-track mt-1"><div style={{ width: `${(v ?? 0) * 100}%` }} /></div>
      {note && <p className="rd-muted mt-1 text-[12px]">{note}</p>}
    </div>
  );
}

function StageBar({ stage, foundation }: { stage: number; foundation: boolean }) {
  const steps = foundation ? [0, 1, 2, 3, 5, 6] : [0, 1, 2, 3, 4, 5, 6];
  const at = Math.max(0, steps.indexOf(stage));
  return (
    <div className="space-y-1.5">
      <p className="flex items-baseline justify-between gap-2"><span className="rd-label">Stage</span><span className="rd-muted text-[12px] tabular-nums">{at + 1} of {steps.length}</span></p>
      <p className="font-semibold">{foundation && stage === 5 ? "Recall check" : EDC_STAGES[stage]}</p>
      <div className="edc-stagebar" aria-hidden>{steps.map((x, i) => <span key={x} className={cn(i < at && "is-done", i === at && "is-now")} />)}</div>
    </div>
  );
}

function useActiveId(ids: string[]) {
  const [on, setOn] = React.useState(ids[0]);
  React.useEffect(() => {
    const els = ids.map((x) => document.getElementById(x)).filter(Boolean) as HTMLElement[];
    const io = new IntersectionObserver((es) => {
      const vis = es.filter((e) => e.isIntersecting).sort((x, y) => x.boundingClientRect.top - y.boundingClientRect.top);
      if (vis[0]) setOn(vis[0].target.id);
    }, { rootMargin: "-90px 0px -60% 0px" });
    els.forEach((e) => io.observe(e));
    return () => io.disconnect();
  }, [ids.join("|")]); // eslint-disable-line react-hooks/exhaustive-deps
  return on;
}

const lessonNo = (l: Lesson) => EDC_LESSONS.indexOf(l) + 1;
const qName = (q: TutorQ) => `U${q.unit} ${q.kind === "saq" ? "SA" : "Essay"} ${q.no}`;

/* ------------------------------------------------------------------ lesson page */
export function EdcLessonView({ lesson }: { lesson: Lesson }) {
  const store = useLessonStore();
  const lp = store[lesson.id];
  const pace = usePace(EDC_LESSONS, store, (x) => edcStatus(x, store[x.id]).understood);
  const checks = React.useMemo(() => sectionChecks(lesson), [lesson]);
  const s = edcStatus(lesson, lp, checks);
  React.useEffect(() => { markOpened(lesson.id); }, [lesson.id]);
  React.useEffect(() => { if (s.understood && !lp?.read) markRead(lesson.id); }, [s.understood, lp?.read, lesson.id]);
  const idx = EDC_LESSONS.indexOf(lesson);
  const next = EDC_LESSONS[idx + 1];
  const prev = EDC_LESSONS[idx - 1];
  const foundation = lesson.kind === "foundation";
  const shown = s.firstOpen < 0 ? lesson.sections.length : s.firstOpen + 1;
  const pre = (lesson.prereqs ?? []).map((id) => LESSONS.find((x) => x.id === id)).filter(Boolean) as Lesson[];
  const supports = (lesson.supports ?? []).map((x) => { const m = /^U(\d) (.+)$/.exec(x); return m ? edcQ(Number(m[1]), m[2]) : undefined; }).filter(Boolean) as TutorQ[];

  const outline: [string, string][] = [["top", "Overview"], ...lesson.sections.slice(0, shown).map((x, i) => [`s${i}`, x.h] as [string, string]),
    ...(s.firstOpen < 0 && lesson.quick.length ? [["check", "Knowledge check"] as [string, string]] : []), ...(s.qs.length ? [["exam", "In your exam"] as [string, string]] : []), ["where", "Where you are"]];
  const active = useActiveId(outline.map(([x]) => x));
  const hasLab = !!LABS[lesson.id];
  const rootRef = React.useRef<HTMLDivElement>(null);
  const [cw, setCw] = React.useState(0);
  React.useEffect(() => {
    const el = rootRef.current; if (!el) return;
    const ro = new ResizeObserver(([e]) => setCw(e.contentRect.width)); ro.observe(el);
    return () => ro.disconnect();
  }, [lesson.ready]);
  const wide = cw >= 980; // decided by the space the lesson really has, not the window
  const [labBig, setLabBig] = React.useState(false);
  React.useEffect(() => { try { setLabBig(localStorage.getItem("vc_lab_big") === "1"); } catch {} }, []);
  const toggleBig = () => { const v = !labBig; setLabBig(v); try { localStorage.setItem("vc_lab_big", v ? "1" : "0"); } catch {} };
  const [navOpen, setNavOpen] = React.useState(false);
  const [showLab, setShowLab] = React.useState(false);
  if (lesson.ready === false) return (
    <div className="mx-auto max-w-3xl space-y-4 px-5 py-10">
      <Link href="/lessons" className="rd-muted inline-flex items-center gap-1 text-[14px] hover:underline"><ArrowLeft className="h-4 w-4" /> EDC course</Link>
      <h1 className="rd-title text-[clamp(2rem,4.2vw,3rem)]">{lesson.title}</h1>
      <p className="rd-soft p-5">This lesson is being written. It will cover {s.qs.map(qName).join(", ") || "the basics for later answers"}.</p>
    </div>
  );
  const doneCount = s.secDone.filter(Boolean).length;
  const unitLessons = EDC_LESSONS.filter((x) => (foundation ? x.kind === "foundation" : x.unit === lesson.unit && x.kind !== "foundation"));
  const steps = foundation ? [0, 1, 2, 3, 5, 6] : [0, 1, 2, 3, 4, 5, 6];
  const at = Math.max(0, steps.indexOf(s.stage));
  const stageName = (x: number) => (foundation && x === 5 ? "Recall check" : EDC_STAGES[x]);
  const SHORT = ["Start", "Basics", "Concepts", "Technical", "Exam prep", "Recall", "Mastered"];
  const secLabel = (sec: Lesson["sections"][number]) => sec.h === "How this becomes your exam answer" ? "Exam answer" : sec.h === "Can you do it alone?" ? "On your own" : STAGE_LABEL[sec.stage ?? "technical"];
  const go = (id: string) => { setNavOpen(false); document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" }); };
  const blockedBy = pre.filter((p) => !edcStatus(p, store[p.id]).understood);

  const nav = (
    <>
      <div className="lx-nav-top">
        <Link href="/lessons" className="lx-back"><ArrowLeft className="h-4 w-4" /> EDC course</Link>
        <button type="button" className="lx-icon lx-only-drawer" onClick={() => setNavOpen(false)} aria-label="Close contents">✕</button>
      </div>
      <LessonTimer lesson={lesson} done={s.understood} pace={pace} compact />
      <div className="lx-block">
        <p className="lx-cap">This lesson</p>
        <ol className="lx-outline">
          <li><button type="button" className={cn(active === "top" && "is-on")} onClick={() => go("top")}><span className="lx-dot" />Overview</button></li>
          {lesson.sections.map((x, i) => { const locked = i >= shown; return (
            <li key={i}><button type="button" disabled={locked} className={cn(active === `s${i}` && "is-on", s.secDone[i] && "is-done", locked && "is-locked")} onClick={() => go(`s${i}`)}>
              <span className="lx-dot">{s.secDone[i] ? "✓" : locked ? "" : i + 1}</span><span className="lx-tx"><TI text={x.h} noBlur /></span></button></li>); })}
          {lesson.quick.length > 0 && <li><button type="button" disabled={s.firstOpen >= 0} className={cn(active === "check" && "is-on", s.firstOpen >= 0 && "is-locked")} onClick={() => go("check")}><span className="lx-dot">?</span>Knowledge check</button></li>}
          {s.qs.length > 0 && <li><button type="button" className={cn(active === "exam" && "is-on")} onClick={() => go("exam")}><span className="lx-dot">✎</span>In your exam</button></li>}
        </ol>
      </div>
      <div className="lx-block">
        <p className="lx-cap">Readiness</p>
        <div className="lx-meters">
          <Meter label="Understanding" v={s.understanding} />
          <Meter label="Recall" v={s.recall} />
          {s.qs.length > 0 && <Meter label="Exam answer" v={s.readiness} />}
        </div>
      </div>
      <div className="lx-block">
        <p className="lx-cap">{foundation ? "Foundations" : `Unit ${ROMAN[lesson.unit]}`}</p>
        <ol className="lx-unitlist">
          {unitLessons.map((x) => { const st = edcStatus(x, store[x.id]); return (
            <li key={x.id}><Link href={`/lessons/${x.id}`} className={cn(x.id === lesson.id && "is-on")} onClick={() => setNavOpen(false)}>
              <span className={cn("lx-ring", st.stage === 6 ? "is-done" : st.stage > 0 && "is-part")} style={{ ["--p" as string]: `${Math.round((st.stage / 6) * 100)}%` }} />
              <span className="lx-tx">{lessonNo(x)}. {x.title}</span></Link></li>); })}
        </ol>
      </div>
    </>
  );

  return (
    <div ref={rootRef} className={cn("lx", hasLab && "lx-haslab", cw >= 1360 ? "w3" : cw >= 980 ? "w2" : "w1", hasLab && labBig && "lab-big")}>
      <div className="lx-bar">
        <button type="button" className="lx-icon lx-navbtn" onClick={() => setNavOpen(true)} aria-label="Open contents"><PanelLeftOpen className="h-4 w-4" /></button>
        <div className="lx-crumb"><Link href="/lessons">EDC</Link><span>/</span><span>{foundation ? "Foundations" : `Unit ${ROMAN[lesson.unit]}`}</span><span>/</span><b>Lesson {lessonNo(lesson)}</b></div>
        <div className="lx-segs" aria-label="Lesson progress">
          {lesson.sections.map((x, i) => <button key={i} type="button" title={x.h} disabled={i >= shown} onClick={() => go(`s${i}`)} className={cn(s.secDone[i] && "is-done", active === `s${i}` && "is-on")} />)}
        </div>
        <span className="lx-count">{doneCount}/{lesson.sections.length}</span>
        {hasLab && wide && <button type="button" className={cn("lx-labtoggle", labBig && "is-on")} onClick={toggleBig} aria-pressed={labBig}>{labBig ? "Normal layout" : "Bigger lab"}</button>}
        <div className="lx-barnav">
          {prev ? <Link href={`/lessons/${prev.id}`} className="lx-icon" title={`Previous: ${prev.title}`}><ArrowLeft className="h-4 w-4" /></Link> : <span className="lx-icon is-off"><ArrowLeft className="h-4 w-4" /></span>}
          {next ? <Link href={`/lessons/${next.id}`} className="lx-icon" title={`Next: ${next.title}`}><ArrowRight className="h-4 w-4" /></Link> : <span className="lx-icon is-off"><ArrowRight className="h-4 w-4" /></span>}
        </div>
      </div>

      <div className={cn("lx-grid", hasLab && "has-lab")}>
        <aside className={cn("lx-nav", navOpen && "is-open")}><div className="lx-nav-in">{nav}</div></aside>
        {navOpen && <button type="button" className="lx-scrim" aria-label="Close contents" onClick={() => setNavOpen(false)} />}

        <main className="lx-main">
          <header id="top" className="lx-hero">
            <div className="lx-kicker">
              <span className="lx-tag">{foundation ? "Foundation" : `Unit ${ROMAN[lesson.unit]}`}</span>
              <span>Lesson {lessonNo(lesson)} of {EDC_LESSONS.length}</span>
              <span>About {lesson.budget ?? lesson.minutes} min</span>
              {lesson.slots?.[0] && <span>Planned {new Date(lesson.slots[0].date + "T00:00:00").toLocaleDateString(undefined, { weekday: "short" })} {lesson.slots[0].start}</span>}
            </div>
            <h1 className="lx-title">{lesson.title}</h1>
            <p className="lx-promise"><TI text={lesson.promise} noBlur /></p>
            {s.qs.length > 0 && (
              <div className="lx-qchips">{s.st.map((x) => (
                <button key={x.q.id} type="button" onClick={() => go("exam")} className={cn("lx-qchip", x.mastered ? "is-m" : x.tries ? "is-t" : "")} title={x.q.q}>
                  <b>{qName(x.q)}</b><span>{x.mastered ? "Mastered" : x.tries ? `${x.last}/10` : "Not written"}</span></button>))}</div>
            )}
            <ol className="lx-stages" aria-label="Learning stage">
              {steps.map((x, i) => <li key={x} className={cn(i < at && "is-done", i === at && "is-now")}><span>{i < at ? "✓" : i + 1}</span><em>{foundation && x === 5 ? "Recall" : SHORT[x]}</em></li>)}
            </ol>
          </header>

          <details className="lx-brief">
            <summary>
              <span className="lx-brief-t">Before you start</span>
              <span className={cn("lx-pill", blockedBy.length ? "is-warn" : "is-ok")}>{blockedBy.length ? <><Lock className="h-3.5 w-3.5" /> Lesson {blockedBy.map(lessonNo).join(", ")} first</> : pre.length ? "Ready" : "Starts from zero"}</span>
              <span className="lx-pill">{lesson.outcomes.length} goals</span>
              {lesson.terms.length > 0 && <span className="lx-pill">{lesson.terms.length} new words</span>}
              {foundation && supports.length > 0 && <span className="lx-pill">Helps {supports.length} answers</span>}
            </summary>
            <div className="lx-brief-body">
              <div>
                <p className="lx-cap">Do these first</p>
                {pre.length ? (
                  <ul className="lx-list">{pre.map((p) => { const ok = edcStatus(p, store[p.id]).understood; return (
                    <li key={p.id}>{ok ? <span className="lx-ok">✓</span> : <Lock className="h-4 w-4 lx-warn" />}<Link href={`/lessons/${p.id}`}>Lesson {lessonNo(p)}: {p.title}</Link></li>); })}</ul>
                ) : <p>Nothing. This lesson starts from zero.</p>}
                {foundation && lesson.why && (<><p className="lx-cap" style={{ marginTop: 14 }}>Why you need this</p><p><TI text={lesson.why} noBlur /></p>
                  {supports.length > 0 && <p className="lx-keys">{supports.map((q) => <span key={q.id} className="les-key" title={q.q}>{qName(q)}</span>)}</p>}</>)}
              </div>
              <div>
                <p className="lx-cap">By the end you can</p>
                <ul className="lx-list lx-bullets">{lesson.outcomes.map((o, i) => <li key={i}><TI text={o} noBlur /></li>)}</ul>
              </div>
              {lesson.terms.length > 0 && (
                <div className="lx-span2">
                  <p className="lx-cap">Words you&apos;ll meet</p>
                  <dl className="lx-terms">{lesson.terms.map(([t, d]) => <div key={t}><dt><TI text={t} noBlur /></dt><dd><TI text={d} noBlur /></dd></div>)}</dl>
                </div>
              )}
            </div>
          </details>

          {hasLab && !wide && (
            <div id="board" className="lx-labdock">
              <button type="button" className="lx-labbar" onClick={() => setShowLab(!showLab)} aria-expanded={showLab}>
                <span className="lx-labbar-ic">▶</span><span><b>Visual lab</b><em>{LABS[lesson.id][0].title}</em></span><span className="lx-grow" /><span className="lx-labbar-go">{showLab ? "Hide" : "Open"}</span>
              </button>
              {showLab && <Board lesson={lesson} active={active} />}
            </div>
          )}

          {lesson.sections.slice(0, shown).map((sec, i) => (
            <section key={i} id={`s${i}`} className={cn("lx-sec", sec.h === "How this becomes your exam answer" && "is-exam", sec.h === "Can you do it alone?" && "is-solo")}>
              <div className="lx-sec-h">
                <span className={cn("lx-num", s.secDone[i] && "is-done")}>{s.secDone[i] ? "✓" : i + 1}</span>
                <div><p className="lx-sec-k">{secLabel(sec)}</p><h2 className="lx-h2"><TI text={sec.h} noBlur /></h2></div>
              </div>
              {hasLab && CUES[lesson.id]?.[sec.h] && <BoardPill say={CUES[lesson.id][sec.h][2]} wide={wide} onLook={() => setShowLab(true)} />}
              <div className="lx-body"><AnswerView text={sec.body} /></div>
              {checks[i].length > 0
                ? <SectionCheck items={checks[i]} marks={Object.fromEntries(checks[i].map((_, j) => [j, lp?.sec?.[`${secKey(lesson, i)}-${j}`]]))} onMark={(j, m) => markSectionCheck(lesson.id, `${secKey(lesson, i)}-${j}`, m)} />
                : !s.secDone[i] && <button type="button" className="lx-btn" onClick={() => markSectionCheck(lesson.id, `${secKey(lesson, i)}-ok`, "got")}>Got it, keep reading</button>}
            </section>
          ))}
          {s.firstOpen >= 0 && <div className="lx-locked"><Lock className="h-4 w-4" /><span>Answer the test above to open part {shown + 1} of {lesson.sections.length}.</span></div>}

          {s.firstOpen < 0 && lesson.quick.length > 0 && (
            <section id="check" className="lx-panel">
              <div className="lx-panel-h"><div><p className="lx-sec-k">Whole lesson</p><h2 className="lx-h2">Knowledge check</h2></div><span className="lx-pill">{Object.keys(lp?.quick ?? {}).length}/{lesson.quick.length} answered</span></div>
              <p className="lx-muted">Answer without scrolling up.</p>
              {lesson.quick.map((qq, i) => { const ch = lp?.quick?.[i]; return (
                <div key={i} className="lx-q">
                  <p className="lx-q-p"><span>{i + 1}</span><TI text={qq.q} noBlur /></p>
                  <div className="lx-opts">{qq.options.map((o, j) => (
                    <button key={j} type="button" disabled={ch !== undefined} onClick={() => answerQuick(lesson.id, i, j)}
                      className={cn("edc-opt", ch !== undefined && j === qq.answer && "is-right", ch === j && j !== qq.answer && "is-wrong")}><TI text={o} noBlur /></button>))}</div>
                  {ch !== undefined && <p className={cn("lx-fb", ch === qq.answer ? "is-ok" : "is-no")}><b>{ch === qq.answer ? "Right." : "Not quite."}</b> {ch !== qq.answer && qq.whys?.[ch] && <><TI text={qq.whys[ch]} noBlur />{" "}<b>The reasoning:</b>{" "}</>}<TI text={qq.why} noBlur /></p>}
                </div>); })}
            </section>
          )}

          {s.qs.length > 0 && (
            <section id="exam" className="lx-panel lx-exam">
              <div className="lx-panel-h"><div><p className="lx-sec-k">Exam answer practice</p><h2 className="lx-h2">In your exam</h2></div></div>
              <p className="lx-muted">{s.understood ? "For each question: learn the answer section by section, plan its skeleton, write it on paper by yourself, then check every section." : "Finish the lesson and the knowledge check first. These are the questions it prepares you for:"}</p>
              <ul className="lx-qrows">{s.st.map((x) => (
                <li key={x.q.id}>
                  <span className="les-key">{qName(x.q)}</span>
                  <span className="lx-tx"><TI text={x.q.q} noBlur /></span>
                  <span className={cn("lx-pill", x.mastered ? "is-ok" : x.tries ? (x.last ?? 0) >= 9 ? "is-acc" : "is-warn" : "")}>{x.mastered ? "Mastered" : x.tries ? `Last ${x.last}/10` : "Not written yet"}</span>
                </li>))}</ul>
              {s.understood && <ExamWrite qs={s.qs} />}
            </section>
          )}

          <section id="where" className="lx-panel lx-where">
            <div className="lx-panel-h"><div><p className="lx-sec-k">Where you are</p><h2 className="lx-h2">{stageName(s.stage)}</h2></div><span className="lx-pill is-acc">Stage {at + 1} of {steps.length}</span></div>
            <div className="lx-meters lx-meters-3">
              <Meter label="Understanding" v={s.understanding} note="Tests in the lesson + knowledge check" />
              <Meter label="Recall" v={s.recall} note={s.qs.length ? "Your last self-check of each answer" : "Knowledge check without looking"} />
              {s.qs.length > 0 && <Meter label="Exam-answer readiness" v={s.readiness} note="9+/10 on two different days = ready" />}
            </div>
            <p className="lx-muted">{s.stage === 6 ? "Done. It comes back in your revision list only if a later check slips." : s.stage === 5 ? "Write each answer again tomorrow. Two 9+/10 days make it mastered." : s.stage === 4 ? "Now write the exam answers above by yourself and check them." : "Keep going through the lesson."}</p>
          </section>

          <nav className="lx-pager">
            {prev ? <Link href={`/lessons/${prev.id}`} className="lx-pagecard"><small>Previous</small><span><ArrowLeft className="h-4 w-4" /> {prev.title}</span></Link> : <span />}
            {next && <Link href={`/lessons/${next.id}`} className={cn("lx-pagecard is-next", s.understood && "is-ready")}><small>Next lesson</small><span>{next.title} <ArrowRight className="h-4 w-4" /></span></Link>}
          </nav>
        </main>

        {hasLab && wide && <aside className="lx-lab"><div className="edc-board-sticky"><Board lesson={lesson} active={active} /></div></aside>}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ course map */
export function EdcCourseMap() {
  const store = useLessonStore();
  const rows = EDC_LESSONS.map((l) => ({ l, s: edcStatus(l, store[l.id]) }));
  const allQ = rows.flatMap((r) => r.s.st.map((x) => ({ ...x, lesson: r.l })));
  const mastered = allQ.filter((x) => x.mastered).length;
  const understood = rows.filter((r) => r.s.understood).length;
  const due = allQ.filter((x) => x.due);
  const blocked = (l: Lesson) => (l.prereqs ?? []).filter((id) => !rows.find((r) => r.l.id === id)?.s.understood);
  const next = rows.find((r) => r.s.stage < 6 && (!r.s.understood || r.s.qs.length) && blocked(r.l).length === 0 && !(r.s.understood && r.s.st.every((x) => x.tries)))
    ?? rows.find((r) => r.s.stage < 6);
  const groups: [string, typeof rows][] = [["Foundations", rows.filter((r) => r.l.kind === "foundation")], ...[1, 2, 3, 4, 5].map((u) => [`Unit ${ROMAN[u]} · ${rows.find((r) => r.l.unit === u && r.l.kind !== "foundation")?.s.qs[0]?.unitName ?? ""}`, rows.filter((r) => r.l.unit === u && r.l.kind !== "foundation")] as [string, typeof rows])];

  const pace = usePace(EDC_LESSONS, store, (x) => edcStatus(x, store[x.id]).understood);
  const todayIso = new Date().toLocaleDateString("en-CA");
  const isDone = (id: string) => {
    if (id.startsWith("RW")) { const u = Number(id.slice(2)); const qs = allQ.filter((x) => x.q.unit === u); return qs.length > 0 && qs.every((x) => (store[x.lesson.id]?.recall?.[x.q.id] ?? []).some((r) => r.at.slice(0, 10) === todayIso || new Date(r.at).toLocaleDateString("en-CA") === todayIso)); }
    const r = rows.find((y) => y.l.id === id); return !!r && r.s.understood;
  };
  const exam = new Date("2026-12-28T10:00:00");
  const days = Math.max(0, Math.ceil((exam.getTime() - Date.now()) / 86400000));
  const pctM = allQ.length ? mastered / allQ.length : 0;
  const R = 46, C = 2 * Math.PI * R;
  return (
    <div className="lx-hub">
      <div className="lx-dash">
        {next ? (
          <Link href={`/lessons/${next.l.id}`} className="lx-up">
            <p className="lx-kicker"><span className="lx-tag">Up next</span><span>Lesson {lessonNo(next.l)} of {rows.length}</span><span>About {next.l.budget ?? next.l.minutes} min</span></p>
            <p className="lx-up-t">{next.l.title}</p>
            <p className="lx-up-p"><TI text={next.l.promise} noBlur /></p>
            {next.s.qs.length > 0 && <p className="lx-keys">{next.s.qs.map((q) => <span key={q.id} className="les-key">{qName(q)}</span>)}</p>}
            <span className="lx-btn is-pri">{next.s.stage ? "Continue lesson" : "Start lesson"} <ArrowRight className="h-4 w-4" /></span>
          </Link>
        ) : <div className="lx-up"><p className="lx-up-t">Every lesson is done.</p></div>}
        <div className="lx-ready">
          <div className="lx-ring-big">
            <svg viewBox="0 0 110 110" aria-hidden><circle cx="55" cy="55" r={R} className="bg" /><circle cx="55" cy="55" r={R} className="fg" style={{ strokeDasharray: C, strokeDashoffset: C * (1 - pctM) }} /></svg>
            <div><b>{Math.round(pctM * 100)}%</b><span>exam ready</span></div>
          </div>
          <dl className="lx-stats">
            <div><dt>Lessons understood</dt><dd>{understood}<small>/{rows.length}</small></dd></div>
            <div><dt>Answers mastered</dt><dd>{mastered}<small>/{allQ.length}</small></dd></div>
            <div><dt>To revise</dt><dd>{due.length}</dd></div>
            <div><dt>Days to exam</dt><dd>{days}</dd></div>
          </dl>
        </div>
      </div>

      <TodayPlan isDone={isDone} pace={pace} />

      {due.length > 0 && (
        <section className="lx-panel">
          <div className="lx-panel-h"><div><p className="lx-sec-k">Revision</p><h2 className="lx-h2">Revise these answers</h2></div><span className="lx-pill is-warn">{due.length} due</span></div>
          <p className="lx-muted">Written before but not yet 9+/10 on two different days. Open the lesson and write it again.</p>
          <ul className="lx-rows">{due.map((x) => (
            <li key={x.q.id}><Link href={`/lessons/${x.lesson.id}#exam`} className="edc-row"><span className="les-key">{qName(x.q)}</span><span className="min-w-0 flex-1 truncate"><TI text={x.q.q} noBlur /></span><span className="lx-muted tabular-nums">{x.last}/10</span></Link></li>))}</ul>
        </section>
      )}

      <div className="lx-units">
        {groups.map(([name, rs]) => { if (!rs.length) return null; const d = rs.filter((r) => r.s.stage === 6 || r.s.understood).length; return (
          <section key={name} className="lx-unit">
            <div className="lx-unit-h">
              <div><p className="lx-sec-k">{name.split(" · ")[0]}</p><h2 className="lx-h2">{name.split(" · ")[1] || "The basics every answer uses"}</h2></div>
              <div className="lx-unit-p"><span>{d}/{rs.length}</span><i><b style={{ width: `${(d / rs.length) * 100}%` }} /></i></div>
            </div>
            <ol className="lx-lessons">
              {rs.map(({ l, s }) => { const b = blocked(l); return (
                <li key={l.id}>
                  <Link href={`/lessons/${l.id}`} className={cn("lx-lrow", next?.l.id === l.id && "is-next")}>
                    <span className={cn("lx-ring", s.stage === 6 ? "is-done" : s.stage > 0 && "is-part")} style={{ ["--p" as string]: `${Math.round((s.stage / 6) * 100)}%` }} />
                    <span className="lx-lno">{lessonNo(l)}</span>
                    <span className="lx-tx"><b>{l.title}</b><small>~{l.budget ?? l.minutes} min{s.qs.length > 0 && <> · {s.qs.map(qName).join(", ")}</>}{b.length > 0 && <> · after Lesson {b.map((id) => lessonNo(EDC_LESSONS.find((x) => x.id === id)!)).join(", ")}</>}</small></span>
                    <span className={cn("lx-pill", s.stage === 6 ? "is-ok" : s.stage >= 4 ? "is-acc" : "")}>{EDC_STAGES[s.stage]}</span>
                  </Link>
                </li>); })}
            </ol>
          </section>); })}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ today's plan (hub) */
type PlanRow = { start: string; end: string; title: string; note: string; kind: string; id?: string };
const PLAN = rawPlan as { exam: string; days: { date: string; label: string; study: number; rows: PlanRow[] }[] };
const toMin = (t: string) => { const m = /(\d+):(\d+)\s*(am|pm)/.exec(t); if (!m) return 0; let h = Number(m[1]) % 12; if (m[3] === "pm") h += 12; return h * 60 + Number(m[2]); };
const clock = (m: number) => { const h = Math.floor(m / 60) % 24; return `${((h + 11) % 12) + 1}:${String(Math.round(m % 60)).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`; };

const realId = (id: string) => LESSONS.find((l) => l.id === id)?.mergedInto ?? id;
function TodayPlan({ isDone, pace }: { isDone: (id: string) => boolean; pace: number | null }) {
  const [now, setNow] = React.useState<Date | null>(null);
  React.useEffect(() => { setNow(new Date()); const t = setInterval(() => setNow(new Date()), 30000); return () => clearInterval(t); }, []);
  if (!now) return null;
  const day = PLAN.days.find((d) => d.date === now.toLocaleDateString("en-CA"));
  if (!day) return null;
  // merge split blocks (Lesson 7 + "(continue)") into one line per task
  const items: { id: string; title: string; start: number; end: number; mins: number; kind: string }[] = [];
  for (const r of day.rows) {
    if (!r.id) continue;
    const s = toMin(r.start), e = toMin(r.end), last = items[items.length - 1];
    if (last && last.id === r.id) { last.end = e; last.mins += e - s; }
    else items.push({ id: realId(r.id), title: r.title.replace(" (continue)", ""), start: s, end: e, mins: e - s, kind: r.kind });
  }
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const firstOpen = items.findIndex((x) => !isDone(x.id));
  const doneCount = items.filter((x) => isDone(x.id)).length;
  const p = pace ?? 1;
  const leftMins = items.filter((x) => !isDone(x.id)).reduce((a, x) => a + x.mins * p, 0);
  const finish = Math.max(nowMin, firstOpen >= 0 ? Math.min(nowMin, items[firstOpen].start) : nowMin) + leftMins * 1.2 + 60; // + breaks and meals, roughly
  const behind = firstOpen >= 0 ? Math.max(0, nowMin - items[firstOpen].start) : 0;
  const status = firstOpen < 0 ? "All done for today" : behind > 15 ? `Behind by ${behind >= 60 ? `${Math.floor(behind / 60)} h ${behind % 60} min` : `${behind} min`}` : "On track";
  return (
    <section className="lx-panel lx-today">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="lx-h2">Today · {day.label}</p>
        <p className={cn("text-[13.5px] font-semibold", firstOpen >= 0 && behind > 15 ? "text-[var(--r-warn)]" : "text-[var(--r-good)]")}>{status}</p>
      </div>
      <p className="rd-muted text-[13px]">{doneCount}/{items.length} done{firstOpen >= 0 && <> · at your pace{pace ? ` (${pace.toFixed(2)}×)` : ""} you finish around <b className="rd-ink">{clock(finish)}</b>{finish > 22 * 60 + 15 ? ", past tonight's catch-up, so move the last item to tomorrow's first slot" : finish > 20 * 60 + 30 ? ", using tonight's 9:30 catch-up" : ""}</>}</p>
      <ol className="grid gap-1">
        {items.map((x, i) => (
          <li key={x.id + i}>
            <Link href={x.id.startsWith("D") ? `/lessons/${x.id}` : "/lessons"} className={cn("edc-row", i === firstOpen && "edc-now")}>
              <span className="w-[74px] flex-none tabular-nums text-[12.5px] rd-muted">{clock(x.start)}</span>
              <span className={cn("edc-dot", isDone(x.id) ? "s6" : i === firstOpen ? "s2" : "")} />
              <span className={cn("min-w-0 flex-1 truncate text-[0.95em]", isDone(x.id) && "line-through opacity-60")}>{x.title}</span>
              <span className="rd-muted text-[12.5px] tabular-nums">{x.mins} min</span>
            </Link>
          </li>))}
      </ol>
    </section>
  );
}


/* ---------- Visual Lab (optional, loads only when opened) ---------- */
/* eslint-disable @typescript-eslint/no-explicit-any */
const lazyLab = (load: () => Promise<React.ComponentType<any>>) => dynamic(() => load(), { ssr: false, loading: () => <p className="rd-muted p-4 text-sm">Loading the lab…</p> });
const PnLab = lazyLab(() => import("@/components/lab/pn-junction-lab").then((m) => m.PnJunctionLab));
const HwrBench = lazyLab(() => import("@/components/lab/hwr-bench-lab").then((m) => m.HwrBenchLab));
const MicroLab = lazyLab(() => import("@/components/lab/micro-pn-lab").then((m) => m.MicroPnLab));
const RectLab = lazyLab(() => import("@/components/lab/rectifier-lab").then((m) => m.RectifierLab));
const WaveLab = lazyLab(() => import("@/components/lab/waveshaper-lab").then((m) => m.WaveShaperLab));
const BreakLab = lazyLab(() => import("@/components/lab/breakdown-lab").then((m) => m.BreakdownLab));
const CircLab = lazyLab(() => import("@/components/lab/foundations-lab").then((m) => m.CircuitLab));
const SemiLab = lazyLab(() => import("@/components/lab/foundations-lab").then((m) => m.SemiconductorLab));
const AvgLab = lazyLab(() => import("@/components/lab/foundations-lab").then((m) => m.AverageLab));
const BjtLab = lazyLab(() => import("@/components/lab/bjt-lab").then((m) => m.BjtLab));
const CurvesLab = lazyLab(() => import("@/components/lab/bjt-curves-lab").then((m) => m.BjtCurvesLab));
const BiasLab = lazyLab(() => import("@/components/lab/bias-lab").then((m) => m.BiasLab));
const ScrLab = lazyLab(() => import("@/components/lab/scr-lab").then((m) => m.ScrLab));
const SpecLab = lazyLab(() => import("@/components/lab/special-diodes-lab").then((m) => m.SpecialDiodesLab));
const LightLab = lazyLab(() => import("@/components/lab/light-lab").then((m) => m.LightLab));
const FetLab = lazyLab(() => import("@/components/lab/fet-lab").then((m) => m.FetLab));
const NanoLab = lazyLab(() => import("@/components/lab/nano-lab").then((m) => m.NanoLab));
type LabDef = { title: string; blurb: string; C: React.ComponentType<any>; props?: Record<string, unknown> };
const L = (title: string, blurb: string, C: React.ComponentType<any>, props?: Record<string, unknown>): LabDef => ({ title, blurb, C, props });
const LABS: Record<string, LabDef[]> = {
  "D0-1": [L("A simple circuit and KVL", "Close the loop, watch the current, see each resistor's voltage drop and check that rises = drops.", CircLab)],
  "D0-2": [L("Inside silicon", "Heat the crystal and watch bonds break into free electrons and holes.", SemiLab, { initial: "pure" })],
  "D0-3": [L("Doping: N-type and P-type", "Add donors or acceptors and see which carrier becomes the majority.", SemiLab, { initial: "n" })],
  "D0-4": [L("Average = area ÷ base", "See why half-wave gives V_m/π and full-wave 2V_m/π.", AvgLab)],
  "D1-1": [L("PN junction, under the microscope", "Atoms, bond electrons, free electrons and holes: watch the junction form, then forward and reverse bias.", MicroLab), L("PN junction with a voltage slider", "Slide the voltage and watch the depletion region and the V-I dot move.", PnLab)],
  "D1-2": [L("PN junction and its V-I graph", "Slide the voltage and watch your dot move along the V-I curve: the knee, the big forward current, the tiny reverse current.", PnLab), L("PN junction, under the microscope", "See what the carriers are doing in forward and reverse bias.", MicroLab, { initial: "fwd" })],
  "D1-3": [L("Zener vs avalanche breakdown", "Push the reverse voltage past breakdown. See the field rip electrons out (Zener) or a chain of collisions (avalanche).", BreakLab)],
  "D1-4": [L("Half-wave rectifier", "Follow the current through the diode each half-cycle and watch the output build.", RectLab, { initial: "half" })],
  "D1-5": [L("Full-wave and bridge rectifiers", "See which diodes turn ON in each half, and why the current through R_L always goes the same way.", RectLab, { initial: "ct" })],
  "D1-6": [L("Series positive clipper", "Watch the diode cut off the positive half of the wave.", WaveLab, { initial: "clip" })],
  "D1-7": [L("Positive clamper", "Watch the capacitor fill in the first negative half, then lift the whole wave up to 2Vₘ.", WaveLab, { initial: "clamp" })],
  "D2-1": [L("Inside the transistor (3D)", "Turn the NPN or PNP bar in 3D and watch carriers cross the thin base.", BjtLab)],
  "D2-2": [L("α and β, live", "Slide the base current and see I_C = βI_B, I_E = I_B + I_C and α change together.", BjtLab)],
  "D2-3": [L("Common base characteristics", "Move along the input and output curves and find the three regions.", CurvesLab, { initial: "cb" })],
  "D2-4": [L("Common emitter characteristics", "Slide I_B and V_CE and watch the dot cross saturation, active and cut-off.", CurvesLab, { initial: "ce" })],
  "D2-5": [L("Common collector (emitter follower)", "See why the CC input curve falls and why the gain is about 1.", CurvesLab, { initial: "cc" })],
  "D2-6": [L("Transistor as an amplifier", "A tiny input wave becomes a big, upside-down output. Push it too far and watch it clip.", CurvesLab, { initial: "amp" })],
  "D3-1": [L("Why biasing matters", "Move the Q-point and watch the output clip at saturation or cut-off.", BiasLab, { initial: "load" }), L("Stability factor S", "Heat three bias circuits and compare how far I_C drifts.", BiasLab, { initial: "vd" })],
  "D3-2": [L("DC load line and Q-point", "Draw the load line, place Q, and test the biggest clean swing.", BiasLab, { initial: "load" })],
  "D3-3": [L("Fixed bias", "Heat it up and watch the Q-point run away (S = 1 + β).", BiasLab, { initial: "fixed" })],
  "D3-4": [L("Collector-to-base bias", "Watch the feedback pull I_B down as it heats.", BiasLab, { initial: "cb" })],
  "D3-5": [L("Voltage divider bias", "The most stable circuit: compare its drift with the others.", BiasLab, { initial: "vd" })],
  "D3-6": [L("Thermal runaway", "Watch the heat loop feed itself until it burns out, then find the V_CE < V_CC/2 fix.", BiasLab, { initial: "runaway" })],
  "D3-7": [L("Diode compensation", "Add the twin diode and watch I_C stay flat as it heats.", BiasLab, { initial: "diode" })],
  "D4-1": [L("SCR in 3D", "Four layers, three junctions: trigger it with the gate, see it latch, then switch it off.", ScrLab)],
  "D4-2": [L("Tunnel diode", "Watch the bands line up and slide apart, and trace the negative resistance region.", SpecLab, { initial: "tunnel" })],
  "D4-3": [L("Varactor diode", "Widen the depletion 'gap' in 3D and watch the capacitance and tuning change.", SpecLab, { initial: "varactor" })],
  "D4-4": [L("Schottky diode", "Compare its 0.25 V knee and instant switching with a normal PN diode.", SpecLab, { initial: "schottky" })],
  "D4-5": [L("LED in 3D", "Pick a material, raise the voltage and watch photons of that colour fly out.", LightLab, { initial: "led" })],
  "D4-6": [L("Photodiode", "Shine light on a reverse-biased junction and watch the current follow the light.", LightLab, { initial: "photo" })],
  "D4-7": [L("Solar cell in 3D", "Sunlight makes pairs, the junction splits them: find the maximum power point.", LightLab, { initial: "solar" })],
  "D5-1": [L("JFET channel in 3D", "Squeeze the channel with the gate and watch pinch-off. Switch to p-channel too.", FetLab, { initial: "njfet" })],
  "D5-2": [L("E-MOSFET in 3D", "Raise the gate past V_T and watch the channel appear.", FetLab, { initial: "emos" })],
  "D5-3": [L("D-MOSFET vs E-MOSFET", "A built-in channel you can shrink or widen; compare it with the E-MOSFET.", FetLab, { initial: "dmos" })],
  "D5-4": [L("FinFET in 3D", "Peel off the gate, count the fins, and compare with a planar MOSFET.", NanoLab, { initial: "fin" })],
  "D5-5": [L("CNTFET in 3D", "A rolled-up carbon tube as the channel, with three kinds of gate.", NanoLab, { initial: "cnt" })],
  "D5-6": [L("CMOS, FinFET and CNTFET", "Flip a CMOS inverter, then compare all three in their tabs.", NanoLab, { initial: "cmos" })],
};


/* Lesson 4: the half-wave rectifier on a real bench comes first; the board follows the reading */
LABS["D1-4"].unshift(L("Half-wave rectifier on the lab bench", "A real breadboard, the schematic, a scope and the waveforms, all on one clock.", HwrBench));
CUES["D1-4"] = {
  "Why we need a rectifier": [0, {}, "AC in on the left, one-way DC out across R_L. Watch the scope: yellow in, cyan out."],
  "How the half-wave rectifier works": [0, { step: "pos" }, "Positive half: S1 is +, the diode is ON and current flows A → K, down through R_L."],
  "Circuit and waveforms": [0, { step: "neg" }, "Negative half: S1 is −, the diode is OFF, no current, v_o = 0. Press Play to watch both halves."],
  "Deriving V_{dc}": [0, { area: true }, "The shaded flat block has the same area as one hump: its height is V_dc = V_m/π."],
  "Deriving I_{rms} and γ": [0, {}, "Scroll to 'The numbers, checked': V_rms = V_m/2, γ = 1.21, η = 40.6%."],
} as (typeof CUES)[string];

/* folded foundation lessons bring their labs and board cues into the lesson that now holds them */
for (const l of LESSONS) {
  if (!l.merged) continue;
  for (const f of l.merged) {
    const off = (LABS[l.id] ??= []).length;
    LABS[l.id].push(...(LABS[f] ?? []));
    for (const [h, c] of Object.entries(CUES[f] ?? {})) (CUES[l.id] ??= {})[h] = [c[0] + off, c[1], c[2]] as typeof c;
  }
}

/* ---------- classroom board: the lab beside the lesson, following the section you're reading ---------- */
function useWideScreen() {
  const [w, setW] = React.useState(false);
  React.useEffect(() => {
    let mm: MediaQueryList | null = null;
    try { mm = window.matchMedia("(min-width: 1100px)"); } catch { return; }
    const f = () => setW(!!mm?.matches); f();
    mm.addEventListener?.("change", f);
    return () => mm?.removeEventListener?.("change", f);
  }, []);
  return w;
}
function BoardPill({ say, wide, onLook }: { say: string; wide: boolean; onLook?: () => void }) {
  return (
    <p className="edc-board-pill">
      <span className="edc-board-pill-k">Lab</span><span className="min-w-0 flex-1">{say}</span>
      {!wide && <a href="#board" className="edc-board-go" onClick={onLook}>Look</a>}
    </p>
  );
}
function Board({ lesson, active }: { lesson: Lesson; active: string }) {
  const labs = LABS[lesson.id]; const cues = CUES[lesson.id] ?? {};
  const i = active?.startsWith("s") ? Number(active.slice(1)) : active === "top" ? 0 : -1;
  const heading = i >= 0 ? lesson.sections[i]?.h : undefined;
  const [cur, setCur] = React.useState<string | null>(null);
  React.useEffect(() => { if (heading && cues[heading]) setCur(heading); }, [heading]); // eslint-disable-line react-hooks/exhaustive-deps
  const c = cur ? cues[cur] : null;
  const [tab, setTab] = React.useState(0);
  React.useEffect(() => { if (c) setTab(c[0]); }, [cur]); // eslint-disable-line react-hooks/exhaustive-deps
  const cue = React.useMemo(() => (c && c[0] === tab ? { ...c[1], _k: cur ?? "" } : undefined), [cur, tab]); // eslint-disable-line react-hooks/exhaustive-deps
  const lab = labs[Math.min(tab, labs.length - 1)];
  const [full, setFull] = React.useState(false);
  React.useEffect(() => {
    if (!full) return;
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setFull(false); };
    document.addEventListener("keydown", esc);
    const prev = document.body.style.overflow; document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", esc); document.body.style.overflow = prev; };
  }, [full]);
  return (
    <section className={cn("edc-board", full && "is-full")} aria-label="Classroom board">
      <div className="edc-board-head">
        <span className="edc-board-tag">Visual lab</span>
        <b className="min-w-0 flex-1 truncate">{lab.title}</b>
        {labs.length > 1 && <span className="flex gap-1">{labs.map((l, k) => <button key={k} type="button" className={cn("edc-board-tab", k === tab && "is-on")} onClick={() => setTab(k)}>{k + 1}</button>)}</span>}
        <button type="button" className="edc-board-tab edc-board-full" aria-pressed={full} onClick={() => setFull(!full)}>{full ? "Close" : "Expand"}</button>
      </div>
      <div className="edc-board-say" aria-live="polite">
        {c ? <><span className="edc-board-now">Now teaching</span><b><TI text={cur ?? ""} noBlur /></b><span>{c[2]}</span></> : <span>{lab.blurb} As you read, the board follows along and shows each part.</span>}
      </div>
      <lab.C key={tab} {...(lab.props ?? {})} cue={cue} />
    </section>
  );
}
