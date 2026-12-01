/** Calendar file (.ics) with your exams and assignment deadlines, for Google Calendar / Apple Calendar. */
import { Assignment } from "@/lib/assignments/store";
import { Exam } from "@/lib/notes/study";
import { getSubject } from "@/lib/notes/curriculum";

const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
const ymd = (d: string) => d.replace(/-/g, "");
const next = (d: string) => {
  const x = new Date(d + "T00:00:00");
  x.setDate(x.getDate() + 1);
  return `${x.getFullYear()}${String(x.getMonth() + 1).padStart(2, "0")}${String(x.getDate()).padStart(2, "0")}`;
};

export function buildIcs(exams: Exam[], assignments: Assignment[]): string {
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
  const ev: string[] = [];
  const add = (uid: string, date: string, title: string, desc: string, alarmDays: number) =>
    ev.push(
      ["BEGIN:VEVENT", `UID:${uid}@valerias-creds`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${ymd(date)}`, `DTEND;VALUE=DATE:${next(date)}`, `SUMMARY:${esc(title)}`, `DESCRIPTION:${esc(desc)}`,
        "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${esc(title)}`, `TRIGGER:-P${alarmDays}D`, "END:VALARM", "END:VEVENT"].join("\r\n")
    );
  for (const e of exams) if (e.date) add(`exam-${e.id}`, e.date, `📝 ${e.name}`, `Exam · ${getSubject(e.subjectId)?.title ?? ""}`, 2);
  for (const a of assignments) if (a.due && a.status !== "submitted") add(`asg-${a.id}`, a.due, `📌 Due: ${a.title}`, `${getSubject(a.subjectId)?.title ?? ""}${a.how ? ` · ${a.how}` : ""}`, 1);
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Valeria's Creds//EN", "CALSCALE:GREGORIAN", "X-WR-CALNAME:Valeria's Creds", ...ev, "END:VCALENDAR"].join("\r\n");
}

export function downloadIcs(exams: Exam[], assignments: Assignment[]) {
  const blob = new Blob([buildIcs(exams, assignments)], { type: "text/calendar" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "valerias-creds-deadlines.ics";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
