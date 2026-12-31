import { SEED, SUBJECTS } from "@/lib/hq/seed";
import { todayIso, unitKey, addDays } from "@/lib/hq/logic";
import type { HqState } from "@/lib/hq/store";

/** When a planner block is done, update what it is about: its problems, or its unit's class. Returns the changed parts. */
export function linkDone(s: HqState, blockId: string): Partial<HqState> {
  let block: { text: string; subject?: string; problems?: number[]; area: string } | undefined;
  for (const w of SEED.weeks) for (const d of w.days) for (const b of d.blocks) if (b.id === blockId) block = b;
  if (!block) return {};
  const out: Partial<HqState> = {};
  const today = todayIso();
  if (block.area === "coding" && block.problems?.length) {
    const probs = { ...s.problems };
    for (const lc of block.problems) {
      const p = SEED.problems.find((x) => x.lc === lc); if (!p) continue;
      const cur = probs[p.n] ?? {};
      if (cur.status !== "solved") probs[p.n] = { ...cur, status: "solved", date: today, attempts: Math.max(1, cur.attempts ?? 0), revisit: cur.alone ? undefined : addDays(today, 7) };
    }
    out.problems = probs;
  }
  const sub = SUBJECTS.find((x) => x.key === block!.subject);
  const m = block.text.match(/Unit (\d)(?:, (first|second) half)?/);
  if (sub && m) {
    const key = m[1] === "3" ? (m[2] === "second" ? "3b" : "3a") : m[1];
    if (sub.units.some((u) => u.key === key)) {
      const k = unitKey(sub.key, key); const cur = s.units[k] ?? {};
      if (!cur.class && !/test/i.test(block.text)) out.units = { ...s.units, [k]: { ...cur, class: today } };
    }
  }
  return out;
}
