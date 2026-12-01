/** Plans an assignment backwards from its due date: a few steps, spread over the days before it, in order. */
import { Assignment } from "@/lib/assignments/store";
import { FocusTask, addDays, makeTask } from "@/lib/focus/store";
import { getSubject } from "@/lib/notes/curriculum";

const STEPS: Record<Assignment["kind"], [string, number][]> = {
  slides: [["Research & outline", 40], ["Make the slides", 60], ["Review & practise", 30]],
  written: [["Read the questions & gather notes", 25], ["Write the answers", 90], ["Check & neat copy", 40]],
  lab: [["Write up observations", 45], ["Record & diagrams", 60], ["Get it checked / signed", 15]],
  other: [["Start it", 45], ["Finish it", 45], ["Check it", 20]],
};

export const ASG_PREFIX = "asg:";

export function assignmentSteps(a: Assignment, today: string): { date: string; task: FocusTask }[] {
  const code = getSubject(a.subjectId)?.code;
  const open = a.parts.filter((p) => !p.done);
  const steps: [string, number][] =
    open.length >= 2
      ? [...open.slice(0, 8).map((p, i) => [`Part ${i + 1}: ${p.text.slice(0, 60)}`, 30] as [string, number]), ["Check & finish", 30]]
      : STEPS[a.kind];
  const last = a.due ? addDays(a.due, -1) : addDays(today, 6);
  const end = last < today ? today : last;
  const days: string[] = [];
  for (let k = today; k <= end && days.length < 30; k = addDays(k, 1)) days.push(k);
  return steps.map(([title, min], i) => {
    // spread in order; the last step lands on the day before it's due
    const date = days[days.length === 1 ? 0 : Math.round(((i + 1) / steps.length) * (days.length - 1))];
    return {
      date,
      task: makeTask({
        title: `${code ? code + " · " : ""}${a.title}: ${title}`,
        kind: "custom",
        subjectId: a.subjectId,
        assignmentId: a.id,
        planId: ASG_PREFIX + a.id,
        planName: a.title,
        planEnd: end,
        why: `~${min} min · due ${a.due || "no date"}`,
      }),
    };
  });
}
