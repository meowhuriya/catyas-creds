import raw from "@/data/tutor-edc.json";
import type { TutorQ } from "@/lib/tutor/store";

/** EDC slip questions (10 short + 39 essays) with their exam answers, for the EDC course lessons. */
export const EDC_QS: TutorQ[] = (raw as unknown as { questions: TutorQ[] }).questions;
/** "SA 1" / "Essay 3" in a unit → the question */
export const edcQ = (unit: number, label: string) => {
  const [k, n] = label.split(" ");
  return EDC_QS.find((q) => q.id === `edc-${k === "SA" ? "s" : "l"}${unit}-${n}`);
};
export const edcLabel = (q: TutorQ) => `${q.kind === "saq" ? "SA" : "Essay"} ${q.no}`;
