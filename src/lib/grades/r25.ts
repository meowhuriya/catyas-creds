/**
 * JNTUH R25 B.Tech evaluation, as followed by Shadan Women's College of Engineering & Technology (autonomous).
 *
 * Theory (100) = CIE 40 + SEE 60
 *   CIE = average of the two mid-terms (30 each: 10 objective + 20 descriptive)
 *       + assignments 5 (average of two, 5 each) + viva / PPT / poster / case study 5.
 *   A CBT (30) at the end of the semester can replace a missed mid or improve one: best two of three count.
 *   SEE = 60, 3 hours.
 * Lab (100) = CIE 40 + SEE 60.
 * Engineering Drawing: CIE = 20 day-to-day work + 20 mid-terms; SEE 60.
 * Pass: CIE ≥ 14/40 (Shadan: below this you can't sit the SEE), SEE ≥ 21/60, total ≥ 40/100.
 * Grades: O ≥90 (10) · A+ ≥80 (9) · A ≥70 (8) · B+ ≥60 (7) · B ≥50 (6) · C ≥40 (5) · F <40 (0)
 * SGPA = Σ(credits × points) / Σ credits; CGPA the same over all semesters; % = (CGPA − 0.5) × 10.
 */
import { readKey, useStored, writeKey } from "@/lib/notes/study";
import { Subject, SUBJECTS } from "@/lib/notes/curriculum";

export interface Marks {
  mid1?: number; // /30 (Engineering Drawing: /20)
  mid2?: number;
  cbt?: number; // /30, optional
  asg1?: number; // /5
  asg2?: number; // /5
  viva?: number; // /5 (Engineering Drawing: day-to-day work /20)
  cie?: number; // labs / projects: CIE /40 entered directly
  see?: number; // /60
  /** elective picked for its slot */
  chosen?: number;
}

export const GRADES = [
  { letter: "O", min: 90, points: 10, name: "Outstanding" },
  { letter: "A+", min: 80, points: 9, name: "Excellent" },
  { letter: "A", min: 70, points: 8, name: "Very Good" },
  { letter: "B+", min: 60, points: 7, name: "Good" },
  { letter: "B", min: 50, points: 6, name: "Average" },
  { letter: "C", min: 40, points: 5, name: "Pass" },
] as const;

export const CIE_MIN = 14;
export const SEE_MIN = 21;
export const PASS = 40;

export type Scheme = "theory" | "lab" | "drawing";
export function schemeOf(s: Subject): Scheme {
  if (/drawing/i.test(s.title)) return "drawing";
  return s.kind === "theory" || s.kind === "elective" ? "theory" : "lab";
}

const KEY = "vc_marks_v1";
const EMPTY: Record<string, Marks> = {};
export function useMarks() {
  return useStored<Record<string, Marks>>(KEY, EMPTY);
}
export function setMark(subjectId: string, field: keyof Marks, value: number | undefined) {
  const all = readKey<Record<string, Marks>>(KEY, EMPTY);
  const cur = { ...(all[subjectId] ?? {}) };
  if (value === undefined || Number.isNaN(value)) delete cur[field];
  else cur[field] = value;
  writeKey(KEY, { ...all, [subjectId]: cur });
}

const avg = (xs: (number | undefined)[]) => {
  const v = xs.filter((x): x is number => typeof x === "number");
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : undefined;
};
const r1 = (n: number) => Math.round(n * 10) / 10;

export interface Result {
  scheme: Scheme;
  /** CIE so far (out of 40), from what has been entered */
  cie?: number;
  /** true when every CIE part is in */
  cieComplete: boolean;
  see?: number;
  total?: number;
  grade?: (typeof GRADES)[number] | { letter: "F"; min: 0; points: 0; name: "Fail" };
  passed?: boolean;
  /** Problems to warn about */
  warnings: string[];
  /** SEE marks needed (out of 60) for each grade, given the CIE so far; null = can't reach */
  need: { letter: string; see: number | null }[];
  /** Total if the finals go as well as the internals, used for the projected SGPA */
  projected?: number;
}

export function gradeOf(total: number) {
  return GRADES.find((g) => total >= g.min) ?? ({ letter: "F", min: 0, points: 0, name: "Fail" } as const);
}

export function evaluate(s: Subject, m: Marks = {}): Result {
  const scheme = schemeOf(s);
  let cie: number | undefined;
  let cieComplete = false;
  let outOf = 0; // marks available in the parts entered so far
  if (scheme === "lab") {
    cie = m.cie;
    cieComplete = m.cie !== undefined;
    outOf = 40;
  } else if (scheme === "drawing") {
    const mids = [m.mid1, m.mid2].filter((x): x is number => typeof x === "number");
    const midPart = mids.length ? mids.reduce((a, b) => a + b, 0) / mids.length : undefined;
    if (midPart !== undefined || m.viva !== undefined) cie = (midPart ?? 0) + (m.viva ?? 0);
    cieComplete = mids.length === 2 && m.viva !== undefined;
    outOf = (mids.length ? 20 : 0) + (m.viva !== undefined ? 20 : 0);
  } else {
    // best two of mid1, mid2, CBT
    const exams = [m.mid1, m.mid2, m.cbt].filter((x): x is number => typeof x === "number").sort((a, b) => b - a);
    const midPart = exams.length ? avg(exams.slice(0, 2)) : undefined;
    const asg = avg([m.asg1, m.asg2]);
    if (midPart !== undefined || asg !== undefined || m.viva !== undefined) cie = (midPart ?? 0) + (asg ?? 0) + (m.viva ?? 0);
    cieComplete = exams.length >= 2 && asg !== undefined && m.viva !== undefined;
    outOf = (midPart !== undefined ? 30 : 0) + (asg !== undefined ? 5 : 0) + (m.viva !== undefined ? 5 : 0);
  }
  if (cie !== undefined) cie = r1(Math.min(40, cie));
  const warnings: string[] = [];
  if (cie !== undefined && cieComplete && cie < CIE_MIN) warnings.push(`Internals below ${CIE_MIN}/40: not eligible for the end exam`);
  const see = m.see;
  let total: number | undefined;
  let grade: Result["grade"];
  let passed: boolean | undefined;
  if (see !== undefined && cie !== undefined) {
    total = Math.round(cie + see);
    passed = see >= SEE_MIN && total >= PASS && cie >= CIE_MIN;
    grade = passed ? gradeOf(total) : { letter: "F", min: 0, points: 0, name: "Fail" };
    if (see < SEE_MIN) warnings.push(`End exam below ${SEE_MIN}/60`);
  }
  const need = GRADES.map((g) => {
    if (cie === undefined) return { letter: g.letter, see: null as number | null };
    const n = Math.max(SEE_MIN, Math.ceil(g.min - cie - 1e-9));
    return { letter: g.letter, see: n <= 60 ? n : null };
  });
  // same share of marks as in the internals entered so far, across the whole 100
  const projected = cie !== undefined && outOf > 0 ? Math.round((cie / outOf) * 100) : undefined;
  return { scheme, cie, cieComplete, see, total, grade, passed, warnings, need, projected };
}

export interface SemesterGpa {
  sgpa?: number; // all subjects have final grades
  partial?: number; // GPA over the subjects that have final grades so far
  projected?: number; // if the end exams go like the internals
  credits: number;
  gradedCredits: number;
  earned: number;
}

/** Electives: only the option you entered marks for counts. */
export function semesterSubjects(year: number, sem: 1 | 2, marks: Record<string, Marks>): Subject[] {
  const list = SUBJECTS.filter((s) => s.year === year && s.sem === sem);
  const out: Subject[] = [];
  const slots = new Set<string>();
  for (const s of list) {
    if (s.kind === "elective" && s.slot) {
      if (slots.has(s.slot)) continue;
      const chosen = list.find((x) => x.slot === s.slot && marks[x.id] !== undefined);
      if (chosen) {
        out.push(chosen);
        slots.add(s.slot);
      }
      continue;
    }
    out.push(s);
  }
  return out;
}

const gp = (sum: number, cr: number) => (cr ? Math.round((sum / cr) * 100) / 100 : undefined);

export function semesterGpa(subjects: Subject[], marks: Record<string, Marks>): SemesterGpa {
  let cr = 0, gcr = 0, sum = 0, earned = 0, pSum = 0, pCr = 0;
  for (const s of subjects) {
    cr += s.credits;
    const r = evaluate(s, marks[s.id]);
    if (r.grade) {
      gcr += s.credits;
      sum += s.credits * r.grade.points;
      if (r.passed) earned += s.credits;
      pSum += s.credits * r.grade.points;
      pCr += s.credits;
    } else if (r.projected !== undefined) {
      pSum += s.credits * gradeOf(r.projected).points;
      pCr += s.credits;
    }
  }
  return { sgpa: gcr === cr && cr ? gp(sum, cr) : undefined, partial: gp(sum, gcr), projected: gp(pSum, pCr), credits: cr, gradedCredits: gcr, earned };
}

export function cgpa(marks: Record<string, Marks>): { cgpa?: number; credits: number; percent?: number } {
  let sum = 0, cr = 0;
  for (const y of [1, 2, 3, 4]) for (const sem of [1, 2] as const) {
    for (const s of semesterSubjects(y, sem, marks)) {
      const r = evaluate(s, marks[s.id]);
      if (!r.grade) continue;
      sum += s.credits * r.grade.points;
      cr += s.credits;
    }
  }
  const c = gp(sum, cr);
  return { cgpa: c, credits: cr, percent: c !== undefined ? Math.round((c - 0.5) * 10 * 100) / 100 : undefined };
}
