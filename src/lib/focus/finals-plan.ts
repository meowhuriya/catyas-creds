/**
 * Finals Plan 2026–27 (I Year I Sem, CSE): the day-by-day plan Huriya made for her semester finals.
 *
 * Loading it puts everything where the rest of the app already looks:
 * - one Q-bank note per subject with every question, grouped by unit (so ranks, drills and progress work)
 * - one exam per subject on its real date
 * - Focus to-dos on each study day: one per question, titled with the question, plus that day's other tasks
 *
 * Safe to load again: progress on questions is kept, ticked to-dos stay, and only unticked plan to-dos are rebuilt.
 */
import raw from "@/data/finals-2026-27.json";
import { Exam, StudyItem, readKey, writeKey } from "@/lib/notes/study";
import { FocusDay, FocusTask, addDays, makeTask } from "@/lib/focus/store";
import { SaveNoteInput } from "@/lib/notes/use-vault";
import { VaultNote } from "@/lib/notes/vault-types";

/** [id, subject code, unit no., unit name, question no., "s" short / "l" long, study date, question, on the mid paper, start "HH:MM", end "HH:MM", planned minutes, why it is faster] */
export type FinalsQuestion = [string, string, number, string, string, "s" | "l", string, string, string, string, string, number, string];
/** [date, start, end, "lab" | "revision" | "buffer", what to do, subject code or ""] */
export type FinalsBlock = [string, string, string, "lab" | "revision" | "buffer", string, string];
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
const unitLabel = (q: FinalsQuestion): string => `Unit ${q[2]}${q[3] ? ` · ${q[3]}` : ""}`;

export interface FinalsImportResult {
  notesCreated: number;
  questionsAdded: number;
  questionsKept: number;
  examsCreated: number;
  examsLinked: number;
  todos: number;
  days: number;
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
  const res: FinalsImportResult = { notesCreated: 0, questionsAdded: 0, questionsKept: 0, examsCreated: 0, examsLinked: 0, todos: 0, days: 0 };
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
        items.push({ ...old, ...fresh });
        have.delete(id);
        res.questionsKept++;
      } else {
        items.push({ id, done: false, ...fresh });
        res.questionsAdded++;
      }
    }
    // anything you added to this note yourself stays, after the plan's questions
    topics[nid] = [...items, ...have.values()];
  }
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
  // drop unticked plan to-dos everywhere (incl. ones carried over), then rebuild
  for (const k of Object.keys(all)) {
    const d = all[k];
    if (d.tasks.some((t) => isPlan(t) && !t.done)) all[k] = { ...d, tasks: d.tasks.filter((t) => !isPlan(t) || t.done) };
  }
  const lastExam = FINALS.subjects.map((s) => s.exam).sort().at(-1)!;
  const label: Record<FinalsBlock[3], string> = { lab: "Lab prep", revision: "Revision", buffer: "Catch-up buffer" };
  for (const day of FINALS.days) {
    const tasks: FocusTask[] = [];
    for (const q of FINALS.questions.filter((x) => x[6] === day.date)) {
      const s = subject.get(q[1])!;
      const ref = { noteId: finalsNoteId(q[1]), itemId: finalsItemId(q[0]) };
      if (doneRefs.has(`${ref.noteId}:${ref.itemId}`)) continue;
      tasks.push(
        makeTask({
          title: q[7],
          kind: "questions",
          subjectId: q[1],
          chapter: unitLabel(q),
          refs: [ref],
          start: q[9],
          end: q[10],
          planId: FINALS_PLAN_ID,
          planName: FINALS.name,
          planEnd: addDays(s.exam, -1),
          why: [`${q[4]} · ${q[5] === "s" ? "short" : "long"} · ${q[11]} min`, q[8] && `on your ${q[8]}`, q[12] && `faster: ${q[12]}`].filter(Boolean).join(" · "),
        })
      );
    }
    for (const b of FINALS.blocks.filter((x) => x[0] === day.date)) {
      const title = `${label[b[3]]}: ${b[4]}`;
      if (doneTitles.has(title)) continue;
      const s = b[5] ? subject.get(b[5]) : undefined;
      tasks.push(
        makeTask({
          title,
          kind: "custom",
          subjectId: b[5] || undefined,
          start: b[1],
          end: b[2],
          planId: FINALS_PLAN_ID,
          planName: FINALS.name,
          planEnd: s ? addDays(s.exam, -1) : lastExam,
          why: day.title,
        })
      );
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
