/**
 * Finals Plan 2026–27 (I Year I Sem, CSE): the day-by-day plan Huriya made for her semester finals.
 *
 * Loading it puts everything where the rest of the app already looks:
 * - one Q-bank note per subject with every question, grouped by unit (so ranks, drills and progress work)
 * - one exam per subject on its real date
 * - Focus to-dos on each study day: one per lesson, with that lesson's questions inside it, plus revision and flashcards
 *
 * Safe to load again: progress on questions is kept, ticked to-dos stay, and only unticked plan to-dos are rebuilt.
 */
import raw from "@/data/finals-2026-27.json";
import lessonsMc from "@/data/lessons-mc.json";
import lessonsCh from "@/data/lessons-ch.json";
import lessonsEdc from "@/data/lessons-edc.json";
import lessonsPps from "@/data/lessons-pps.json";
import { Exam, StudyItem, readKey, todayKey, writeKey } from "@/lib/notes/study";
import { FocusDay, FocusTask, addDays, makeTask } from "@/lib/focus/store";
import { SaveNoteInput } from "@/lib/notes/use-vault";
import { VaultNote } from "@/lib/notes/vault-types";
import { tokens } from "@/lib/notes/repeats";
import { LECTURES_KEY, LectureStore, unitOfChapter } from "@/lib/rewards/lecture-rank";

/** [..., already done] — the last field marks questions you finished before this version.
 * [id, subject code, unit no., unit name, question no., "s" short / "l" long, study date, question, on the mid paper, start "HH:MM", end "HH:MM", planned minutes, why it is faster] */
export type FinalsQuestion = [string, string, number, string, string, "s" | "l", string, string, string, string, string, number, string, boolean?, (boolean | null)?];
/** Marked important by the teacher (the last field). */
export const isImportantQ = (q: FinalsQuestion) => q[14] === true;
/** [date, start, end, "lab" | "revision" | "buffer", what to do, subject code or ""] */
export type FinalsBlock = [string, string, string, "lab" | "revision" | "buffer" | "cards" | "lesson", string, string];
export interface FinalsSubject {
  code: string;
  name: string;
  exam: string; // yyyy-mm-dd
  planned: boolean; // false = exam only (English: you plan it yourself)
}
export interface FinalsDay {
  date: string;
  title: string;
  tip: string | null;
  notes: string[];
  /** minutes planned that day (study + lab prep); becomes that day's goal in Focus */
  goalMin?: number;
}
export interface FinalsPlanData {
  id: string;
  version: string;
  name: string;
  subjects: FinalsSubject[];
  days: FinalsDay[];
  blocks: FinalsBlock[];
  questions: FinalsQuestion[];
}

export const FINALS = raw as unknown as FinalsPlanData;
export const FINALS_PLAN_ID = FINALS.id;

const TOPICS_KEY = "vc_note_topics_v1";
const EXAMS_KEY = "vc_exams_v1";
const DAYS_KEY = "vc_focus_days_v1";

export const finalsNoteId = (code: string) => `note_${FINALS_PLAN_ID}_${code}`;
export const finalsExamId = (code: string) => `exam_${FINALS_PLAN_ID}_${code}`;
export const finalsItemId = (qid: string) => `fq_${qid}`;
/* ---------- lessons, so each day's to-dos are one per lesson with its questions inside ---------- */
type LessonLite = { id: string; unit: number; title: string; kind: string; qbank: string[] };
const LESSON_FILES = [lessonsMc, lessonsCh, lessonsEdc, lessonsPps] as unknown as { subject: string; lessons: LessonLite[] }[];
const LESSON_BY = new Map<string, LessonLite & { subject: string }>();
const LESSON_OF_Q = new Map<string, string>();
const FOUNDATION_PREFIX: Record<string, string> = { MA101BS: "F", CH102BS: "CF", EC104ES: "EF", CS105ES: "PF" };
for (const f of LESSON_FILES)
  for (const l of f.lessons) {
    LESSON_BY.set(`${f.subject}|${l.id}`, { ...l, subject: f.subject });
    for (const q of l.qbank ?? []) if (!LESSON_OF_Q.has(`${f.subject}|${l.unit}|${q}`)) LESSON_OF_Q.set(`${f.subject}|${l.unit}|${q}`, l.id);
  }
const ROMAN_N: Record<string, number> = { I: 1, II: 2, III: 3, IV: 4, V: 5 };
/** Which lesson a plan block is about ("L2 · …", "C1 · …", "Foundations II: …", "EDC foundations I: …"). */
function blockLesson(subject: string, text: string) {
  const id = text.match(/^([A-Z]{1,2}\d+) · /)?.[1];
  if (id && LESSON_BY.has(`${subject}|${id}`)) return LESSON_BY.get(`${subject}|${id}`)!;
  const u = text.match(/foundations (I|II|III|IV|V)\b/i)?.[1];
  if (u) return LESSON_BY.get(`${subject}|${FOUNDATION_PREFIX[subject]}${ROMAN_N[u.toUpperCase()]}`);
  return undefined;
}
export const lessonTaskTitle = (l: { id: string; title: string; kind: string }) => `${l.id} · ${l.kind === "foundation" ? "Basics: " : ""}${l.title}`;

const unitLabel = (q: FinalsQuestion): string => `Unit ${q[2]}${q[3] ? ` · ${q[3]}` : ""}`;

export interface FinalsImportResult {
  notesCreated: number;
  questionsAdded: number;
  questionsKept: number;
  examsCreated: number;
  examsLinked: number;
  todos: number;
  days: number;
  /** clean-up of doubles */
  doublesMerged: number;
  todosRemoved: number;
  examsMerged: number;
  /** Q-bank notes left empty by the merge (no text, files or images of yours), safe to remove */
  emptyNotes: string[];
  /** your other unticked to-dos removed from today onward, so only the plan is left */
  othersRemoved: number;
}

export function finalsCounts() {
  const by = new Map<string, { short: number; long: number }>();
  for (const q of FINALS.questions) {
    const c = by.get(q[1]) ?? { short: 0, long: 0 };
    if (q[5] === "s") c.short++;
    else c.long++;
    by.set(q[1], c);
  }
  return by;
}

/** True once the plan's exams are on this account. */
/** True when the plan on this account is an older version (e.g. before the timed v3 plan). */
export function finalsOutdated(exams: Exam[]): boolean {
  return finalsLoaded(exams) && FINALS.subjects.some((s) => {
    const e = exams.find((x) => x.id === finalsExamId(s.code));
    return !!e && ((e as Exam & { planVersion?: string }).planVersion !== FINALS.version || e.date !== s.exam);
  });
}

export function finalsLoaded(exams: Exam[]): boolean {
  return FINALS.subjects.every((s) => exams.some((e) => e.id === finalsExamId(s.code) || e.noteIds.includes(finalsNoteId(s.code))));
}

export async function importFinalsPlan(saveNote: (n: SaveNoteInput) => Promise<VaultNote>, notes: VaultNote[]): Promise<FinalsImportResult> {
  const res: FinalsImportResult = { notesCreated: 0, questionsAdded: 0, questionsKept: 0, examsCreated: 0, examsLinked: 0, todos: 0, days: 0, doublesMerged: 0, todosRemoved: 0, examsMerged: 0, emptyNotes: [], othersRemoved: 0 };
  const subject = new Map(FINALS.subjects.map((s) => [s.code, s]));

  // 1) one Q-bank note per subject
  for (const s of FINALS.subjects.filter((x) => x.planned)) {
    const id = finalsNoteId(s.code);
    if (notes.some((n) => n.id === id)) continue;
    await saveNote({
      id,
      courseId: s.code,
      section: "qbank",
      title: `${s.name} · Finals Q-bank`,
      body: `Every question for the ${s.name} final, grouped by unit. Each one has its study day in Focus (${FINALS.name}).`,
      links: [],
      mediaIds: [],
      files: [],
      pinned: true,
    });
    res.notesCreated++;
  }

  // 2) the questions, keeping any progress already made on them
  const topics = { ...readKey<Record<string, StudyItem[]>>(TOPICS_KEY, {}) };
  for (const s of FINALS.subjects.filter((x) => x.planned)) {
    const nid = finalsNoteId(s.code);
    const have = new Map((topics[nid] ?? []).map((i) => [i.id, i]));
    const items: StudyItem[] = [];
    for (const q of FINALS.questions.filter((x) => x[1] === s.code)) {
      const id = finalsItemId(q[0]);
      const old = have.get(id);
      const fresh = { text: `${q[4]} · ${q[7]}`, chapter: unitLabel(q), marks: q[5] === "s" ? 2 : 5 };
      if (old) {
        items.push({ ...old, ...fresh, done: old.done || !!q[13] });
        have.delete(id);
        res.questionsKept++;
      } else {
        items.push({ id, done: !!q[13], ...fresh });
        res.questionsAdded++;
      }
    }
    // anything you added to this note yourself stays, after the plan's questions
    // questions the plan dropped (not on the important list) leave the Q-bank; your own additions stay
    topics[nid] = [...items, ...[...have.values()].filter((i) => !i.id.startsWith("fq_"))];
  }
  writeKey(TOPICS_KEY, topics);

  // 2b) clean doubles: the same question already in another Q-bank of this course moves into the plan's copy
  //     (progress kept), so every question appears once under its unit.
  const moved = mergeDoubles(topics, notes, res);
  writeKey(TOPICS_KEY, topics);

  // 3) one exam per subject (reuses an exam you already made for the same subject and date)
  let exams = [...readKey<Exam[]>(EXAMS_KEY, [])];
  for (const s of FINALS.subjects) {
    const nid = finalsNoteId(s.code);
    const mine = exams.find((e) => e.id === finalsExamId(s.code)) ?? exams.find((e) => e.subjectId === s.code && e.date === s.exam);
    const hasNote = s.planned || notes.some((n) => n.id === nid);
    if (mine) {
      // the college timetable changed once already: keep the date in step, and link the Q-bank
      const noteIds = hasNote && !mine.noteIds.includes(nid) ? [...mine.noteIds, nid] : mine.noteIds;
      if (noteIds !== mine.noteIds || mine.date !== s.exam) {
        exams = exams.map((e) => (e.id === mine.id ? { ...e, date: s.exam, noteIds } : e));
        res.examsLinked++;
      }
      exams = exams.map((e) => (e.id === mine.id ? ({ ...e, planVersion: FINALS.version } as Exam) : e));
    } else {
      exams.push({ id: finalsExamId(s.code), subjectId: s.code, name: `${s.name} · Final`, date: s.exam, noteIds: hasNote ? [nid] : [], planVersion: FINALS.version } as Exam);
      res.examsCreated++;
    }
  }
  // one upcoming final per subject: fold other upcoming exams of the same subject into the plan's exam
  const from = FINALS.days[0].date;
  for (const s of FINALS.subjects) {
    const keep = exams.find((e) => e.id === finalsExamId(s.code) || (e.subjectId === s.code && e.date === s.exam));
    if (!keep) continue;
    const extra = exams.filter((e) => e !== keep && (e.subjectIds?.length ? e.subjectIds : [e.subjectId]).length === 1 && e.subjectId === s.code && (e.date || "9") >= from);
    if (!extra.length) continue;
    const noteIds = Array.from(new Set([...keep.noteIds, ...extra.flatMap((e) => e.noteIds)]));
    const todos = [...(keep.todos ?? []), ...extra.flatMap((e) => e.todos ?? [])];
    exams = exams.filter((e) => !extra.includes(e)).map((e) => (e === keep ? { ...e, noteIds, todos } : e));
    res.examsMerged += extra.length;
  }
  if (res.emptyNotes.length) exams = exams.map((e) => ({ ...e, noteIds: e.noteIds.filter((id) => !res.emptyNotes.includes(id)) }));
  writeKey(EXAMS_KEY, exams);

  // 4) Focus to-dos on every study day
  const all = { ...readKey<Record<string, FocusDay>>(DAYS_KEY, {}) };
  const isPlan = (t: FocusTask) => t.planId === FINALS_PLAN_ID;
  const doneRefs = new Set<string>();
  const doneTitles = new Set<string>();
  for (const d of Object.values(all))
    for (const t of d.tasks)
      if (isPlan(t) && t.done) {
        (t.refs ?? []).forEach((r) => doneRefs.add(`${r.noteId}:${r.itemId}`));
        doneTitles.add(t.title);
      }
  // your own to-dos that pointed at a doubled question now point at the plan's copy;
  // unticked ones the plan already covers (same questions) are removed so nothing shows twice
  for (const k of Object.keys(all)) {
    const d = all[k];
    let changed = false;
    const tasks: FocusTask[] = [];
    for (const t of d.tasks) {
      if (isPlan(t) || !t.refs?.length || !t.refs.some((r) => moved.has(`${r.noteId}:${r.itemId}`))) { tasks.push(t); continue; }
      changed = true;
      const seen = new Set<string>();
      const refs = t.refs.map((r) => {
        const m = moved.get(`${r.noteId}:${r.itemId}`);
        return m ? { noteId: m.split(":")[0], itemId: m.split(":")[1] } : r;
      }).filter((r) => !seen.has(`${r.noteId}:${r.itemId}`) && seen.add(`${r.noteId}:${r.itemId}`));
      const allPlan = refs.every((r) => r.noteId.startsWith(`note_${FINALS_PLAN_ID}_`));
      if (!t.done && allPlan && t.kind === "questions") { res.todosRemoved++; continue; }
      tasks.push({ ...t, refs });
    }
    if (changed) all[k] = { ...d, tasks };
  }
  // lecture links follow the merged questions too
  if (moved.size) {
    const lec = readKey<LectureStore>(LECTURES_KEY, { links: {}, done: {} });
    const links: Record<string, string[]> = {};
    for (const [id, ks] of Object.entries(lec.links ?? {})) links[id] = Array.from(new Set(ks.map((k) => moved.get(k) ?? k)));
    writeKey(LECTURES_KEY, { links, done: lec.done ?? {} });
  }
  // drop unticked plan to-dos everywhere (incl. ones carried over), then rebuild
  for (const k of Object.keys(all)) {
    const d = all[k];
    if (d.tasks.some((t) => isPlan(t) && !t.done)) all[k] = { ...d, tasks: d.tasks.filter((t) => !isPlan(t) || t.done) };
  }
  // Only the lesson plan is left. From today on every old to-do goes (the plan's lesson to-dos are rebuilt below,
  // already ticked where you finished them). Earlier days lose their unticked leftovers, so nothing comes back as
  // "unfinished from earlier"; ticked ones there stay as your history.
  const today = todayKey();
  for (const k of Object.keys(all)) {
    const d = all[k];
    const keep = k < today ? d.tasks.filter((t) => t.done) : [];
    res.othersRemoved += d.tasks.length - keep.length;
    all[k] = { ...d, tasks: keep };
  }
  // each plan day's goal = exactly what is planned that day
  for (const day of FINALS.days) {
    if (!day.goalMin) continue;
    const d = all[day.date] ?? { tasks: [], minutes: 0, pomos: 0 };
    all[day.date] = { ...d, goalMin: day.goalMin };
  }
  const lastExam = FINALS.subjects.map((s) => s.exam).sort().at(-1)!;
  const label: Record<FinalsBlock[3], string> = { lab: "Lab prep", revision: "Revision", buffer: "Catch-up buffer", cards: "Flashcards", lesson: "Lesson" };
  for (const day of FINALS.days) {
    const tasks: FocusTask[] = [];
    const planTask = (t: Partial<FocusTask> & { title: string; subjectId?: string }, planEnd: string) =>
      makeTask({ kind: "custom", planId: FINALS_PLAN_ID, planName: FINALS.name, planEnd, ...t } as Parameters<typeof makeTask>[0]);
    // questions of this day, grouped under their lesson
    const qs = FINALS.questions.filter((x) => x[6] === day.date);
    const groups = new Map<string, FinalsQuestion[]>();
    for (const q of qs) {
      const lid = LESSON_OF_Q.get(`${q[1]}|${q[2]}|${q[4]}`) ?? `${q[4]}`;
      const k = `${q[1]}|${lid}`;
      groups.set(k, [...(groups.get(k) ?? []), q]);
    }
    const refOf = (q: FinalsQuestion) => ({ noteId: finalsNoteId(q[1]), itemId: finalsItemId(q[0]) });
    const isDone = (q: FinalsQuestion) => !!q[13] || doneRefs.has(`${finalsNoteId(q[1])}:${finalsItemId(q[0])}`);
    const lessonTask = (subjectId: string, lesson: LessonLite | undefined, group: FinalsQuestion[], start?: string, end?: string, continued?: boolean) => {
      const s = subject.get(subjectId)!;
      const last = group.reduce((m, q) => (q[10] > m ? q[10] : m), end ?? "");
      const first = group.reduce((m, q) => (q[9] < m ? q[9] : m), start ?? "99:99");
      const mins = group.reduce((n, q) => n + q[11], 0);
      const short = group.filter((q) => q[5] === "s").length;
      const title = lesson ? lessonTaskTitle(lesson) + (continued ? " · questions" : "") : group[0] ? `${group[0][4]} · ${group[0][7]}` : "Questions";
      const t = planTask({
        title,
        kind: group.length ? "questions" : "custom",
        subjectId,
        chapter: group[0] ? unitLabel(group[0]) : lesson ? `Unit ${lesson.unit}` : undefined,
        refs: group.length ? group.map(refOf) : undefined,
        start: first === "99:99" ? undefined : first,
        end: last || undefined,
        href: lesson ? `/lessons/${lesson.id}` : undefined,
        why: [lesson && !continued ? "Peek at the lesson only if stuck, then" : "", group.length ? `${group.map((q) => q[4]).join(", ")} (${short ? `${short} short` : ""}${short && group.length - short ? " + " : ""}${group.length - short ? `${group.length - short} long` : ""}, ${mins} min)` : "lesson only"].filter(Boolean).join(" "),
      }, addDays(s.exam, -1));
      const allDone = group.length > 0 && group.every(isDone);
      return allDone ? { ...t, done: true, doneOn: day.date } : t;
    };
    for (const b of FINALS.blocks.filter((x) => x[0] === day.date && x[3] === "lesson")) {
      const lesson = blockLesson(b[5], b[4]);
      const k = `${b[5]}|${lesson?.id ?? ""}`;
      const group = groups.get(k) ?? [];
      groups.delete(k);
      const t = lessonTask(b[5], lesson, group, b[1], b[2]);
      if (!doneTitles.has(t.title)) tasks.push(t);
    }
    for (const [k, group] of groups) {
      const [subj, lid] = k.split("|");
      const t = lessonTask(subj, LESSON_BY.get(`${subj}|${lid}`), group, undefined, undefined, true);
      if (!doneTitles.has(t.title)) tasks.push(t);
    }
    for (const b of FINALS.blocks.filter((x) => x[0] === day.date && x[3] !== "lesson")) {
      const quiz = /^Quiz yourself: (.+?) Unit (I|II|III|IV|V) test in Lessons \((.+?)\)/.exec(b[4]);
      const pyq = b[4].startsWith("PYQ: ");
      const title = quiz ? `Quiz: ${quiz[1]} Unit ${quiz[2]} (${quiz[3]})` : pyq ? b[4] : `${label[b[3]]}: ${b[4]}`;
      if (doneTitles.has(title)) continue;
      const s = b[5] ? subject.get(b[5]) : undefined;
      const unitNo = quiz ? ["I", "II", "III", "IV", "V"].indexOf(quiz[2]) + 1 : 0;
      tasks.push(planTask({ title, subjectId: b[5] || undefined, start: b[1], end: b[2], href: quiz ? `/lessons?test=${b[5]}-${unitNo}` : undefined, why: quiz ? "your important questions of this unit + quick checks; redo only what you miss" : pyq ? "from last year's papers; answer key in your plan PDF, worked steps in the lesson practice" : day.title }, s ? addDays(s.exam, -1) : lastExam));
    }
    for (const n of day.notes) {
      if (doneTitles.has(n)) continue;
      tasks.push(makeTask({ title: n, kind: "custom", planId: FINALS_PLAN_ID, planName: FINALS.name, planEnd: lastExam, why: day.title }));
    }
    if (!tasks.length) continue;
    tasks.sort((x, y) => (x.start ?? "99").localeCompare(y.start ?? "99"));
    const d = all[day.date] ?? { tasks: [], minutes: 0, pomos: 0 };
    all[day.date] = { ...d, tasks: [...d.tasks, ...tasks] };
    res.todos += tasks.length;
    res.days++;
  }
  writeKey(DAYS_KEY, all);
  return res;
}

/** Takes the plan's unticked to-dos off every day (questions, notes and exams stay). */
export function clearFinalsTodos(): number {
  const all = { ...readKey<Record<string, FocusDay>>(DAYS_KEY, {}) };
  let n = 0;
  for (const k of Object.keys(all)) {
    const before = all[k].tasks.length;
    all[k] = { ...all[k], tasks: all[k].tasks.filter((t) => t.planId !== FINALS_PLAN_ID || t.done) };
    n += before - all[k].tasks.length;
  }
  writeKey(DAYS_KEY, all);
  return n;
}

/** The plan's day for a date (title, tip), if there is one. */
export function finalsDay(date: string): FinalsDay | undefined {
  return FINALS.days.find((d) => d.date === date);
}

/* ---------------- doubles ---------------- */
const MERGE_SECTIONS = new Set(["qbank", "exam"]);

function similar(plan: string[], other: string[]): boolean {
  if (plan.length < 2 || other.length < 2) return false;
  const so = new Set(other);
  let inter = 0;
  for (const w of plan) if (so.has(w)) inter++;
  const cover = inter / plan.length; // how much of the plan's question is in the other text
  const jac = inter / (plan.length + other.length - inter);
  return (cover >= 0.8 && jac >= 0.3) || jac >= 0.6;
}

function better(a: StudyItem, b: StudyItem): StudyItem {
  // keep the copy you worked on more, and never lose a tick
  const main = (b.attempts ?? 0) > (a.attempts ?? 0) ? b : a;
  return {
    ...main,
    id: a.id,
    text: a.text,
    chapter: a.chapter,
    marks: a.marks,
    done: a.done || b.done,
    weak: a.done || b.done ? false : a.weak || b.weak,
    masteredAt: a.masteredAt ?? b.masteredAt,
    misses: [...(a.misses ?? []), ...(b.misses ?? [])].slice(-8),
  };
}

/** Moves questions that duplicate a plan question (same course, other Q-bank/exam notes) into the plan's copy. Returns old key → plan key. */
function mergeDoubles(topics: Record<string, StudyItem[]>, notes: VaultNote[], res: FinalsImportResult): Map<string, string> {
  const moved = new Map<string, string>();
  for (const s of FINALS.subjects.filter((x) => x.planned)) {
    const nid = finalsNoteId(s.code);
    const plan = topics[nid] ?? [];
    const planTok = plan.map((i) => tokens(i.text.replace(/^[A-Za-z]+\s?\d+\s·\s/, "")));
    for (const n of notes) {
      if (n.id === nid || n.courseId !== s.code || !MERGE_SECTIONS.has(n.section)) continue;
      const items = topics[n.id];
      if (!items?.length) continue;
      const keep: StudyItem[] = [];
      for (const it of items) {
        const tk = tokens(it.text);
        const u = unitOfChapter(it.chapter);
        let hit = -1;
        for (let i = 0; i < plan.length; i++) {
          if (u !== undefined && unitOfChapter(plan[i].chapter) !== u) continue;
          if (similar(planTok[i], tk)) { hit = i; break; }
        }
        if (hit < 0) { keep.push(it); continue; }
        plan[hit] = better(plan[hit], it);
        moved.set(`${n.id}:${it.id}`, `${nid}:${plan[hit].id}`);
        res.doublesMerged++;
      }
      topics[n.id] = keep;
      if (!keep.length && keep.length < items.length && !n.body?.trim() && !n.files?.length && !n.mediaIds?.length && !n.links?.length) {
        delete topics[n.id];
        res.emptyNotes.push(n.id);
      }
    }
    // the plan's own list: one copy per question
    const seen = new Set<string>();
    topics[nid] = plan.filter((i) => !seen.has(i.id) && !!seen.add(i.id));
  }
  return moved;
}
