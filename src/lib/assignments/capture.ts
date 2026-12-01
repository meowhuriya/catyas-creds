/**
 * Quick capture: turns a teacher's message ("PPS assignment: write answers to Q1-Q5 from unit 3, submit by Friday")
 * into an assignment draft: title, course, due date and kind. On-device, no AI.
 */
import { SUBJECTS, Subject } from "@/lib/notes/curriculum";
import { AssignmentKind } from "@/lib/assignments/store";

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const DAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const key = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** Finds a due date in free text. Day-first for numbers (Indian style: 05/12 = 5 December). */
export function findDate(text: string, today = new Date()): { date: string; match: string } | null {
  const t = text.toLowerCase();
  const base = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const add = (n: number) => {
    const d = new Date(base);
    d.setDate(d.getDate() + n);
    return key(d);
  };
  let m = t.match(/\bday after tomorrow\b/);
  if (m) return { date: add(2), match: m[0] };
  m = t.match(/\btomorrow\b|\btmrw\b|\btmr\b/);
  if (m) return { date: add(1), match: m[0] };
  m = t.match(/\btoday\b|\btonight\b/);
  if (m) return { date: add(0), match: m[0] };
  // "5 dec", "5th december 2026", "dec 5", "december 5th"
  m = t.match(/\b(\d{1,2})(?:st|nd|rd|th)?\s*(?:of\s+)?(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?(?:,?\s*(\d{4}))?/);
  const mk = (day: number, mon: number, year?: number) => {
    let y = year ?? base.getFullYear();
    let d = new Date(y, mon, day);
    if (!year && d < base && base.getTime() - d.getTime() > 30 * 86_400_000) d = new Date(++y, mon, day); // "5 Jan" in December = next year
    return d.getMonth() === mon && d.getDate() === day ? key(d) : null;
  };
  if (m) {
    const r = mk(Number(m[1]), MONTHS.indexOf(m[2]), m[3] ? Number(m[3]) : undefined);
    if (r) return { date: r, match: m[0] };
  }
  m = t.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s*(\d{4}))?/);
  if (m) {
    const r = mk(Number(m[2]), MONTHS.indexOf(m[1]), m[3] ? Number(m[3]) : undefined);
    if (r) return { date: r, match: m[0] };
  }
  // 05/12, 5-12-2026, 5.12.26
  m = t.match(/\b(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{2,4}))?\b/);
  if (m) {
    const y = m[3] ? (m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3])) : undefined;
    const r = mk(Number(m[1]), Number(m[2]) - 1, y);
    if (r) return { date: r, match: m[0] };
  }
  // "by friday", "next monday", "on wed"
  m = t.match(/\b(next\s+)?(sun|mon|tue|wed|thu|fri|sat)[a-z]*\b/);
  if (m) {
    const want = DAYS.indexOf(m[2]);
    let n = (want - base.getDay() + 7) % 7;
    if (n === 0) n = 7;
    if (m[1] && n < 7) n += 0; // "next friday" = the coming one (how people mostly mean it)
    return { date: add(n), match: m[0] };
  }
  m = t.match(/\bnext week\b/);
  if (m) return { date: add(7), match: m[0] };
  return null;
}

export function findSubject(text: string, prefer: string[] = []): Subject | undefined {
  const t = ` ${text.toLowerCase().replace(/[^a-z0-9 ]+/g, " ")} `;
  const pool = [...SUBJECTS].sort((a, b) => Number(prefer.includes(b.id)) - Number(prefer.includes(a.id)));
  // course code as a word ("PPS", "BEE", "EG")
  const byCode = pool.find((s) => s.code.length >= 2 && new RegExp(`\\b${s.code.toLowerCase().replace(/[^a-z0-9]/g, "")}\\b`).test(t));
  if (byCode) return byCode;
  // short forms everyone uses: PPS = Programming for Problem Solving, BEE = Basic Electrical Engineering
  const initials = (title: string, skipSmall: boolean) =>
    title.split(/[^A-Za-z]+/).filter((w) => w && (!skipSmall || !/^(for|and|of|the|in|to|with|&)$/i.test(w))).map((w) => w[0].toLowerCase()).join("");
  const byShort = pool.find((s) => [initials(s.title, true), initials(s.title, false)].some((a) => a.length >= 2 && new RegExp(`\\b${a}\\b`).test(t)));
  if (byShort) return byShort;
  // most title words matched
  let best: { s: Subject; n: number } | undefined;
  for (const s of pool) {
    const words = s.title.toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 3 && !["and", "with", "engineering", "introduction", "laboratory", "basic", "applied"].includes(w));
    const n = words.filter((w) => t.includes(` ${w} `) || t.includes(` ${w.slice(0, 6)}`)).length;
    if (n && (!best || n > best.n || (n === best.n && prefer.includes(s.id)))) best = { s, n };
  }
  return best && best.n >= 1 ? best.s : undefined;
}

export function findKind(text: string): AssignmentKind {
  const t = text.toLowerCase();
  if (/\b(ppt|slides?|presentation|seminar)\b/.test(t)) return "slides";
  if (/\b(lab record|record|observation|experiment)\b/.test(t)) return "lab";
  if (/\b(assignment|write|answers?|questions?|essay|report)\b/.test(t)) return "written";
  return "other";
}

export interface Draft {
  title: string;
  due: string;
  subjectId?: string;
  kind: AssignmentKind;
  parts: string[];
}

export function parseCapture(text: string, prefer: string[] = [], today = new Date()): Draft {
  const clean = text.replace(/\r/g, "").trim();
  const date = findDate(clean, today);
  const subject = findSubject(clean, prefer);
  const lines = clean.split("\n").map((l) => l.trim()).filter(Boolean);
  // numbered lines become parts ("1. Explain ...", "Q2) ...")
  const parts = lines.filter((l) => /^(q\s*)?\d{1,2}[.)\]:-]\s+\S/i.test(l)).map((l) => l.replace(/^(q\s*)?\d{1,2}[.)\]:-]\s+/i, ""));
  let title = (lines.find((l) => !/^(q\s*)?\d{1,2}[.)\]:-]\s+/i.test(l)) ?? lines[0] ?? "").replace(/^(hi|hello|dear)[^,:]*[,:]\s*/i, "");
  if (date) title = title.replace(new RegExp(`(?:\\s+(?:by|on|before|due|till|until|submit(?:ted)?(?:\\s+by)?))?\\s*${date.match.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`, "i"), "");
  title = title.replace(/\s+(and|to be submitted|to be|submitted|submission|submit|is due|due)\s*$/i, "").replace(/\s*[-–:,]\s*$/, "").replace(/\s+/g, " ").trim().slice(0, 90) || "Assignment";
  return { title, due: date?.date ?? "", subjectId: subject?.id, kind: findKind(clean), parts };
}
