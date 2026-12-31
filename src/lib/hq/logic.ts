import { Area, Block, Exam, PAUSED_IN_EXAM, PROBLEMS, SEED, SUBJECTS, Subject, Week } from "@/lib/hq/seed";
import type { HqState, ProblemState, UnitState } from "@/lib/hq/store";

/* ------------------------------------------------------------------ dates */
export const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const todayIso = () => iso(new Date());
export const parse = (s: string) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
export const addDays = (s: string, n: number) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
export const diffDays = (a: string, b: string) => Math.round((parse(b).getTime() - parse(a).getTime()) / 86400000);
export const fmtDay = (s: string, o: Intl.DateTimeFormatOptions = { weekday: "short", day: "numeric", month: "short" }) => parse(s).toLocaleDateString("en-IN", o);
export const fmtMin = (m: number) => (m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}` : `${m} min`);

/* ------------------------------------------------------------------ weeks and blocks */
export function weekOf(date: string): Week | undefined { return SEED.weeks.find((w) => w.start <= date && date <= w.end); }
export function nextWeek(n: number) { return SEED.weeks.find((w) => w.n === n + 1); }

export interface PlanItem extends Block { date: string; origin: string; custom?: boolean; carriedFrom?: string }

/** All work for a date: planner blocks (with edits and moves applied) plus tasks you added. */
export function itemsFor(date: string, s: HqState): PlanItem[] {
  const out: PlanItem[] = [];
  for (const w of SEED.weeks) for (const d of w.days) for (const b of d.blocks) {
    const e = s.edits[b.id]; const at = e?.date ?? d.date;
    if (at !== date) continue;
    out.push({ ...b, text: e?.text ?? b.text, minutes: e?.minutes ?? b.minutes, date: at, origin: d.date });
  }
  for (const c of s.custom) if (c.date === date) out.push({ id: c.id, slot: "Added", text: c.text, area: c.area, subject: c.subject, minutes: c.minutes, date, origin: date, custom: true, carriedFrom: c.carriedFrom });
  return out;
}
export const isWork = (b: { area: Area; minutes: number }) => !["rest", "note", "exam"].includes(b.area) && b.minutes > 0;
export const statusOf = (s: HqState, id: string) => s.tasks[id]?.status;
export const isOpen = (s: HqState, id: string) => !statusOf(s, id);

/* ------------------------------------------------------------------ exams */
export function examDates(s: HqState): Exam[] {
  return SEED.exams.map((e) => ({ ...e, ...(s.settings.examDates[e.key] ?? {}) }));
}
export function nextExam(date: string, s: HqState) {
  return examDates(s).filter((e) => e.end >= date).sort((a, b) => a.start.localeCompare(b.start))[0];
}
/** Planner: exam mode starts 14 days before first mids and 8 days before second mids. */
export function examSuggestion(date: string, s: HqState) {
  const e = nextExam(date, s); if (!e) return null;
  const days = diffDays(date, e.start);
  const inExam = date >= e.start && date <= e.end;
  const lead = e.modeDays || (e.key === "finals" || e.key === "labs" ? 7 : 0);
  return { exam: e, days, inExam, suggest: inExam || (days >= 0 && days <= lead) };
}
export function examModeOn(date: string, s: HqState) {
  if (s.examMode === "on") return true;
  if (s.examMode === "off") return false;
  return false; // "auto" only suggests; you switch it on
}

/* ------------------------------------------------------------------ units: the mastery ladder */
export const LADDER = ["Not studied", "Studied", "Understood", "Practised", "Recalled", "Exam-ready"] as const;
export type Level = 0 | 1 | 2 | 3 | 4 | 5;
/** Each step needs real evidence: a class, explaining it without notes, solving problems, then scored tests from memory. */
export function unitLevel(u: UnitState | undefined, pass: number): Level {
  if (!u?.class) return 0;
  if (!u.explain) return 1;
  if ((u.practice ?? 0) < 5) return 2;
  if ((u.t1 ?? -1) < pass) return 3;
  if ((u.t2 ?? -1) < pass && (u.mid ?? -1) < pass) return 4;
  return 5;
}
export const unitKey = (subj: string, unit: string) => `${subj}:${unit}`;
export function subjectReadiness(sub: Subject, s: HqState, exam?: "mid1" | "mid2") {
  const units = sub.units.filter((u) => !exam || u.exam === exam);
  const levels = units.map((u) => unitLevel(s.units[unitKey(sub.key, u.key)], s.settings.pass));
  const pct = units.length ? Math.round((100 * levels.reduce((a: number, b) => a + b, 0)) / (5 * units.length)) : 0;
  return { units, levels, pct, ready: levels.filter((l) => l === 5).length };
}

/* ------------------------------------------------------------------ marks */
export function gradeFor(total: number) {
  for (const [g, min, pts] of SEED.grading.grades) if (total >= min) return { grade: g, points: pts };
  return { grade: "F", points: 0 };
}
export const avg = (...xs: (number | undefined)[]) => { const v = xs.filter((x): x is number => typeof x === "number"); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : undefined; };
export function internal(sub: Subject, m: HqState["marks"][string] | undefined) {
  m = m ?? {};
  const mids = [m.mid1, m.mid2];
  // The computer-based test can replace the lower mid.
  if (typeof m.cbt === "number" && typeof m.mid1 === "number" && typeof m.mid2 === "number") {
    if (m.mid1 <= m.mid2 && m.cbt > m.mid1) mids[0] = m.cbt; else if (m.mid2 < m.mid1 && m.cbt > m.mid2) mids[1] = m.cbt;
  }
  const midAvg = avg(...mids);
  if (sub.kind === "drawing") {
    const total = (midAvg !== undefined ? (midAvg / 30) * SEED.grading.drawing.mids : 0) + (m.sheets ?? 0);
    const known = midAvg !== undefined || m.sheets !== undefined;
    return { total: Math.round(total * 10) / 10, max: 40, known, parts: { mids: midAvg, sheets: m.sheets } };
  }
  const a = avg(m.asg1, m.asg2);
  const total = (midAvg ?? 0) + (a ?? 0) + (m.viva ?? 0);
  return { total: Math.round(total * 10) / 10, max: 40, known: midAvg !== undefined || a !== undefined || m.viva !== undefined, parts: { mids: midAvg, asg: a, viva: m.viva } };
}
export function needInFinal(intTotal: number, target: number) { const need = Math.ceil(target - intTotal); return need > 60 ? null : Math.max(0, need); }

/* ------------------------------------------------------------------ problems */
export function problemStats(s: HqState) {
  const st = (n: number) => s.problems[String(n)] ?? ({} as ProblemState);
  const solved = PROBLEMS.filter((p) => st(p.n).status === "solved");
  const alone = solved.filter((p) => st(p.n).alone);
  const topics: Record<string, { total: number; solved: number }> = {};
  for (const p of PROBLEMS) { const t = (topics[p.topic] ??= { total: 0, solved: 0 }); t.total++; if (st(p.n).status === "solved") t.solved++; }
  return { solved: solved.length, alone: alone.length, topics };
}
/** Planner: if Alone is empty, solve it again a week later. */
export function revisitDue(s: HqState, date: string) {
  return PROBLEMS.filter((p) => { const x = s.problems[String(p.n)]; return x?.status === "solved" && !x.alone && !x.redo && x.revisit && x.revisit <= date; });
}
export function plannedProblemsBy(date: string) { return PROBLEMS.filter((p) => p.planned <= date).length; }

/* ------------------------------------------------------------------ recommendations (fixed rules, no AI) */
export interface Rec { id: string; title: string; minutes: number; area: Area; reason: string; kind: "block" | "test" | "redo" | "deadline" | "minimum" | "carry"; subject?: string }

export function minutesLeftToday(now: Date, s: HqState) {
  const [h, m] = s.settings.bedtime.split(":").map(Number);
  const end = new Date(now); end.setHours(h, m, 0, 0);
  return Math.max(0, Math.round((end.getTime() - now.getTime()) / 60000));
}

export function recommend(date: string, now: Date, s: HqState): { recs: Rec[]; rest: boolean; available: number; planned: number; note?: string } {
  const exam = examSuggestion(date, s);
  const examOn = examModeOn(date, s);
  const items = itemsFor(date, s);
  const work = items.filter(isWork).filter((b) => !(examOn && PAUSED_IN_EXAM.includes(b.area)));
  const open = work.filter((b) => isOpen(s, b.id));
  const restDay = items.length > 0 && work.length === 0;
  const available = minutesLeftToday(now, s);
  const planned = open.reduce((a, b) => a + b.minutes, 0);

  if (s.minimum[date]) {
    const subj = open.find((b) => b.area === "academics" && b.subject && SUBJECTS.some((x) => x.key === b.subject))?.subject;
    const redo = revisitDue(s, date)[0];
    const recs: Rec[] = [{ id: "min-q", kind: "minimum", area: "academics", minutes: 10, subject: subj, title: `Five questions from memory${subj ? ` · ${SUBJECTS.find((x) => x.key === subj)?.short}` : ""}`, reason: "Minimum day: 20 minutes keeps the thread. It counts." }];
    if (!examOn) recs.push({ id: redo ? `redo-${redo.n}` : "min-easy", kind: "minimum", area: "coding", minutes: 10, title: redo ? `Redo: ${redo.title}` : "One easy problem", reason: redo ? "It's due for a redo, and you've solved it before." : "Small and finishable." });
    return { recs, rest: false, available, planned: 20, note: "Minimum day is on. The rest of today's plan waits without penalty." };
  }
  if (restDay && !(exam && exam.days >= 0 && exam.days <= 2)) return { recs: [], rest: true, available, planned: 0 };

  const scored: (Rec & { score: number })[] = [];
  const examNear = exam && exam.days >= 0 && exam.days <= 21 ? exam : null;
  for (const b of open) {
    let score = 50; const why: string[] = [];
    if (b.area === "academics" || b.area === "labs") {
      if (examNear) { score += 30 - examNear.days; why.push(`${examNear.exam.name} in ${examNear.days} day${examNear.days === 1 ? "" : "s"}`); }
      const sub = SUBJECTS.find((x) => x.key === b.subject);
      if (sub) {
        const r = subjectReadiness(sub, s, examNear?.exam.key === "mid1" || examNear?.exam.key === "mid2" ? (examNear.exam.key as "mid1" | "mid2") : undefined);
        if (r.pct < 40) { score += 10; why.push(`${sub.short} readiness is ${r.pct}%`); }
      }
    }
    if (b.carriedFrom) { score += 8; why.push("carried from last week"); }
    if (!why.length) why.push("on today's plan");
    scored.push({ id: b.id, kind: "block", area: b.area, minutes: b.minutes, title: b.text, subject: b.subject, reason: why.join(" · "), score });
  }
  // Unit tests that are due: class done this or last week, no same-week test yet.
  for (const sub of SUBJECTS) for (const u of sub.units) {
    const st = s.units[unitKey(sub.key, u.key)];
    if (st?.class && st.t1 === undefined && diffDays(st.class, date) >= 0 && diffDays(st.class, date) <= 10) {
      scored.push({ id: `test-${sub.key}-${u.key}`, kind: "test", area: "academics", subject: sub.key, minutes: 20, title: `${sub.short} Unit ${u.key}: 20-minute test, no notes`, reason: "Same-week test keeps the unit alive until finals", score: 55 + (examNear ? 10 : 0) });
    }
    if (st?.t1 !== undefined && st.t1 < s.settings.pass && st.t2 === undefined && diffDays(st.class ?? date, date) >= 7) {
      scored.push({ id: `test2-${sub.key}-${u.key}`, kind: "test", area: "academics", subject: sub.key, minutes: 20, title: `${sub.short} Unit ${u.key}: retest only the questions you got wrong`, reason: `Last test ${st.t1}%, below your pass mark`, score: 52 });
    }
  }
  if (!examOn) for (const p of revisitDue(s, date).slice(0, 2)) scored.push({ id: `redo-${p.n}`, kind: "redo", area: "coding", minutes: 15, title: `Redo: ${p.title}`, reason: "Solved with help a week ago. Solve it alone now.", score: 35 });
  for (const d of SEED.deadlines) {
    if (s.deadlinesDone[d.id]) continue;
    const days = diffDays(date, d.date);
    if (days >= 0 && days <= 7 && !(examOn && PAUSED_IN_EXAM.includes(d.area))) scored.push({ id: `dl-${d.id}`, kind: "deadline", area: d.area, minutes: 0, title: d.title, reason: days === 0 ? "Due today" : `Due in ${days} day${days === 1 ? "" : "s"}`, score: 60 + (7 - days) * 4 });
  }
  scored.sort((a, b) => b.score - a.score);
  // Fit into the time you actually have; deadlines always show.
  const recs: Rec[] = []; let used = 0;
  for (const r of scored) {
    if (r.kind === "deadline") { recs.push(r); continue; }
    if (recs.filter((x) => x.kind !== "deadline").length >= 3) break;
    if (used + r.minutes > available && recs.length) continue;
    recs.push(r); used += r.minutes;
  }
  let note: string | undefined;
  if (planned > available && available > 0) note = `${fmtMin(planned)} planned but ${fmtMin(available)} left before ${s.settings.bedtime}. Pick the top ones and let the rest go.`;
  return { recs, rest: false, available, planned, note };
}

/* ------------------------------------------------------------------ missed work (planner rule 2) */
export function missedIn(week: Week, before: string, s: HqState): PlanItem[] {
  const out: PlanItem[] = [];
  for (const d of week.days) if (d.date < before) for (const b of itemsFor(d.date, s)) if (isWork(b) && isOpen(s, b.id)) out.push(b);
  return out;
}
export function carriedInto(weekN: number, s: HqState) { const w = SEED.weeks.find((x) => x.n === weekN); return w ? s.custom.filter((c) => c.carriedFrom && c.date >= w.start && c.date <= w.end).length : 0; }

/* ------------------------------------------------------------------ progress */
export function semesterProgress(date: string) {
  const total = diffDays(SEED.semester.start, SEED.semester.end) + 1;
  return Math.min(100, Math.max(0, Math.round((100 * (diffDays(SEED.semester.start, date) + 1)) / total)));
}
export function dayTotals(date: string, s: HqState) {
  const w = itemsFor(date, s).filter(isWork);
  const done = w.filter((b) => statusOf(s, b.id) === "done");
  return { planned: w.length, done: done.length, minutes: w.reduce((a, b) => a + b.minutes, 0), doneMin: done.reduce((a, b) => a + (s.tasks[b.id]?.minutes ?? b.minutes), 0) };
}
