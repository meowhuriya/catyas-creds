import type { Course } from "@/lib/learn/types";
import maths from "@/data/learn-maths.json";
import ds from "@/data/learn-ds.json";
import physics from "@/data/learn-physics.json";
import drawing from "@/data/learn-drawing.json";
import bee from "@/data/learn-bee.json";

export const COURSES: Course[] = [maths, ds, physics, bee, drawing] as unknown as Course[];
export const courseByKey = (k?: string) => COURSES.find((c) => c.key === k);
export const ROMAN: Record<string, string> = { "1": "I", "2": "II", "3a": "III (first half)", "3b": "III (second half)", "4": "IV", "5": "V" };

/** The lesson planned for a subject on a date (one per college day). */
export function lessonOn(subject: string, date: string, text?: string) {
  const c = courseByKey(subject); if (!c) return undefined;
  const same = c.lessons.filter((x) => x.date === date);
  let l = same[0];
  // Two lessons on one day (e.g. the end of one unit and the start of the next): pick by the unit named in the block.
  const m = text ? /Unit (\d)(?:, (first|second) half)?/.exec(text) : null;
  if (m && same.length > 1) {
    const key = m[1] === "3" ? (m[2] === "second" ? "3b" : "3a") : m[1];
    l = same.find((x) => x.unit === key) ?? l;
  }
  return l ? { course: c, lesson: l } : undefined;
}
export function qLabel(c: Course, id: string) {
  const q = c.questions[id]; if (!q) return id;
  return `Unit ${ROMAN[q.unit] ?? q.unit} · ${q.kind === "saq" ? "Short" : "Long"} · ${q.marks}M`;
}
