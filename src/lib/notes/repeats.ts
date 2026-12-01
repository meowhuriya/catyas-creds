/**
 * Finds questions that come up again and again: the same (or nearly the same) question in several
 * Q-banks / past papers of one course. Teachers repeat these, so they are the best bets for the exam.
 * On-device, no AI: word overlap after cleaning ("Explain X with a neat diagram" ≈ "Explain X").
 */
const STOP = new Set(
  "a an the of to in on for and or with by is are was be as at from that this these those its it into what which how why when where explain describe define write short notes note discuss give state list brief briefly detail details neat diagram sketch suitable example examples marks mark following any two three four five differentiate between compare derive".split(" ")
);

function stem(w: string) {
  return w.replace(/(ings|ing|ies|es|s|ed|ly)$/, (m) => (m === "ies" ? "y" : "")).slice(0, 12);
}

export function tokens(text: string): string[] {
  const t = text
    .toLowerCase()
    .replace(/^\s*(q\.?\s*)?\(?\d+[a-z]?[.)\]]\s*/i, "")
    .replace(/\[[^\]]*\]|\([^)]*marks?\)/gi, " ")
    .replace(/[^a-z0-9+\-*/^= ]+/g, " ");
  return Array.from(new Set(t.split(/\s+/).filter((w) => w.length > 1 && !STOP.has(w)).map(stem)));
}

function jaccard(a: string[], b: string[]) {
  if (!a.length || !b.length) return 0;
  const sb = new Set(b);
  let inter = 0;
  for (const x of a) if (sb.has(x)) inter++;
  return inter / (a.length + b.length - inter);
}

/**
 * key → how many times this question appears (1 = only once). Only compares questions of the same course.
 * Items in a cluster from the same note count once per note, so a duplicated line in one file isn't a "repeat".
 */
export function repeatCounts<T extends { key: string; subjectId: string; noteId: string; item: { text: string } }>(entries: T[]): Map<string, number> {
  const out = new Map<string, number>();
  const bySubject = new Map<string, T[]>();
  for (const e of entries) bySubject.set(e.subjectId, [...(bySubject.get(e.subjectId) ?? []), e]);
  for (const list of bySubject.values()) {
    const tok = list.map((e) => tokens(e.item.text));
    // index by token so we only compare questions that share a word
    const idx = new Map<string, number[]>();
    tok.forEach((ts, i) => ts.forEach((w) => idx.set(w, [...(idx.get(w) ?? []), i])));
    // count = 1 + the number of OTHER files that have a direct match (no chaining, so loose look-alikes don't snowball)
    const others = list.map(() => new Set<string>());
    for (let i = 0; i < list.length; i++) {
      if (!tok[i].length) continue;
      const cand = new Set<number>();
      for (const w of tok[i]) {
        const hits = idx.get(w) ?? [];
        if (hits.length < 400) for (const j of hits) if (j > i) cand.add(j);
      }
      for (const j of cand) {
        if (list[i].noteId === list[j].noteId || !tok[j].length) continue;
        const sim = jaccard(tok[i], tok[j]);
        const small = Math.min(tok[i].length, tok[j].length);
        if (sim === 1 || (small >= 2 && sim >= 0.7) || (small >= 4 && sim >= 0.6)) {
          others[i].add(list[j].noteId);
          others[j].add(list[i].noteId);
        }
      }
    }
    list.forEach((e, i) => out.set(e.key, 1 + others[i].size));
  }
  return out;
}
