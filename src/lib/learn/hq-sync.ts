"use client";

import { updateHq } from "@/lib/hq/store";
import { unitKey } from "@/lib/hq/logic";
import type { Course } from "@/lib/learn/types";
import { cs, lessonState, readLearn, today } from "@/lib/learn/store";

/** A lesson is complete when every check in it has been answered right. */
export function lessonComplete(c: Course, id: string) {
  const l = c.lessons.find((x) => x.id === id); if (!l) return false;
  const ls = lessonState(cs(readLearn(), c.key), id);
  return l.sections.every((s, si) => (s.checks.length ? s.checks.every((_, ci) => ls.checks[`${si}-${ci}`]?.ok) : !!ls.secDone[String(si)]));
}

/** Moves the unit up the Academics ladder from what really happened in the lessons. */
export function syncUnit(c: Course, unit: string, opts: { practiced?: number } = {}) {
  const lessons = c.lessons.filter((l) => l.unit === unit);
  const anyDone = lessons.some((l) => lessonComplete(c, l.id));
  const allDone = lessons.length > 0 && lessons.every((l) => lessonComplete(c, l.id));
  updateHq((s) => {
    const k = unitKey(c.key, unit); const u = s.units[k] ?? {};
    const next = { ...u };
    if (anyDone && !next.class) next.class = today();
    if (allDone) next.explain = true;
    if (opts.practiced) next.practice = (next.practice ?? 0) + opts.practiced;
    return { ...s, units: { ...s.units, [k]: next } };
  });
}

/** A unit test score goes onto the ladder: the first one is Test 1, later ones count as the retest (best kept). */
export function syncTest(c: Course, unit: string, pct: number) {
  updateHq((s) => {
    const k = unitKey(c.key, unit); const u = { ...(s.units[k] ?? {}) };
    if (u.t1 === undefined) u.t1 = pct; else u.t2 = Math.max(u.t2 ?? 0, pct);
    return { ...s, units: { ...s.units, [k]: u } };
  });
}
