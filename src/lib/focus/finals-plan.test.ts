import { describe, expect, it } from "vitest";
import { FINALS, finalsCounts } from "./finals-plan";

describe("Finals Plan 2026–27 data", () => {
  it("has every question once, each on a planned day before its exam", () => {
    expect(FINALS.questions).toHaveLength(271);
    expect(new Set(FINALS.questions.map((q) => q[0])).size).toBe(271);
    const exam = new Map(FINALS.subjects.map((s) => [s.code, s.exam]));
    const days = new Set(FINALS.days.map((d) => d.date));
    for (const q of FINALS.questions) {
      expect(days.has(q[6])).toBe(true);
      expect(q[6] < exam.get(q[1])!).toBe(true);
    }
  });

  it("counts per subject match the question bank", () => {
    const c = finalsCounts();
    const total = (code: string) => (c.get(code)!.short + c.get(code)!.long);
    expect(total("CS105ES")).toBe(50);
    expect(total("MA101BS")).toBe(49);
    expect(total("CH102BS")).toBe(41);
    expect(total("EN103HS")).toBe(86);
    expect(total("EC104ES")).toBe(45);
  });
});
