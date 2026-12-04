"use client";

/* eslint-disable @next/next/no-img-element */
import * as React from "react";
import Link from "next/link";
import { CheckCircle2, ChevronDown, Circle, Plus, Sparkles, Wand2 } from "lucide-react";
import { Lesson, LessonProgress, Module, Topic } from "@/types/schemas";
import { lessonsOfUnit } from "@/components/courses/unit-video-gallery";
import { RankImg } from "@/components/focus/rank-card";
import { RankUpOverlay } from "@/components/rewards/rank-up";
import { useToast } from "@/components/ui/toast";
import { useVault } from "@/lib/notes/use-vault";
import { readKey, useNoteTopics, StudyItem } from "@/lib/notes/study";
import { QEntry, questionEntries } from "@/lib/notes/questions";
import { LectureRank, lectureRank, suggestLinks, unitOfChapter, useLectureStore } from "@/lib/rewards/lecture-rank";
import { Badge, readBadges, tierRank, writeBadges } from "@/lib/rewards/badges";
import { TIERS, tierById } from "@/lib/rewards/catalog";
import { cleanSyllabusTitle } from "@/lib/utils";
import { cn } from "@/lib/utils";

const ink = (c: string) => (c === "#CBD5E1" ? "#94A3B8" : c);

export interface LectureRanks {
  unitLessons: Lesson[];
  ranks: Map<string, LectureRank>;
  byLesson: Map<string, QEntry[]>;
  loose: QEntry[]; // this unit's questions that aren't under any lecture yet
  unsorted: QEntry[]; // questions with no unit marked and no lecture
  unitDone: boolean; // Challenger
  gmCount: number;
  allEntries: QEntry[];
  ready: boolean;
}

/** Everything the questions panel and the lecture cards need, worked out once. */
export function useLectureRanks({ lessons, unit, topics, progressList, subjectId }: { lessons: Lesson[]; unit?: Module; topics: Topic[]; progressList: LessonProgress[]; subjectId: string }): LectureRanks {
  const vault = useVault();
  const nt = useNoteTopics();
  const lec = useLectureStore();
  return React.useMemo(() => {
    const notes = vault.notes.filter((n) => n.courseId === subjectId);
    const allEntries = questionEntries(notes, nt.topics);
    const byKey = new Map(allEntries.map((e) => [e.key, e]));
    const unitLessons = unit ? lessonsOfUnit(lessons, unit, topics) : [];
    const lessonIds = new Set(lessons.map((l) => l.id));
    const linkedAnywhere = new Set<string>();
    for (const [id, ks] of Object.entries(lec.links)) if (lessonIds.has(id)) ks.forEach((k) => linkedAnywhere.add(k));
    const byLesson = new Map<string, QEntry[]>();
    const ranks = new Map<string, LectureRank>();
    const inUnitLecture = new Set<string>();
    for (const l of unitLessons) {
      const es = (lec.links[l.id] ?? []).map((k) => byKey.get(k)).filter(Boolean) as QEntry[];
      es.forEach((e) => inUnitLecture.add(e.key));
      byLesson.set(l.id, es);
      const p = progressList.find((x) => x.lessonId === l.id || x.videoId === l.id);
      const done = !!lec.done[l.id] || !!p?.isCompleted || (p?.percentWatched ?? 0) >= 90;
      ranks.set(l.id, lectureRank(es.length, es.filter((e) => e.item.done).length, done));
    }
    const num = unit?.unitNumber;
    const loose = allEntries.filter((e) => !linkedAnywhere.has(e.key) && num != null && unitOfChapter(e.chapter) === num);
    const unsorted = allEntries.filter((e) => !linkedAnywhere.has(e.key) && unitOfChapter(e.chapter) === undefined);
    const gmCount = unitLessons.filter((l) => ranks.get(l.id)?.tier === "grandmaster").length;
    const unitDone = unitLessons.length > 0 && gmCount === unitLessons.length && loose.every((e) => e.item.done);
    return { unitLessons, ranks, byLesson, loose, unsorted, unitDone, gmCount, allEntries, ready: vault.ready };
  }, [vault.notes, vault.ready, nt.topics, lec.links, lec.done, lessons, unit, topics, progressList, subjectId]);
}

/** Badge drawn on a lecture card. */
export function LectureCardBadge({ rank }: { rank?: LectureRank }) {
  if (!rank) return null;
  const t = rank.tier ? tierById(rank.tier) : null;
  return (
    <span title={t ? `${t.name}${rank.total ? ` · ${rank.mastered}/${rank.total} questions` : ""}` : "Not ranked yet"} className="flex items-center gap-1 rounded-full bg-black/60 py-0.5 pl-0.5 pr-2 text-[10px] font-bold text-white backdrop-blur-sm">
      <RankImg tier={rank.tier} ghost size={30} />
      {rank.total ? `${rank.mastered}/${rank.total}` : t ? t.name : "—"}
    </span>
  );
}

/* ---------------- awarding ---------------- */
function useAwardLectureBadges(r: LectureRanks, unit: Module | undefined, subjectId: string, onUp: (b: Badge[]) => void) {
  React.useEffect(() => {
    if (!r.ready || !unit) return;
    // A lecture's badge always shows where it is NOW: up when you tick, back down when you untick.
    const store = readBadges();
    const cur = new Map<string, number>();
    for (const b of store.badges) if (b.kind === "lecture" && b.lessonId) cur.set(b.lessonId, Math.max(cur.get(b.lessonId) ?? -1, tierRank(b.tier)));
    const now = new Date().toISOString();
    const ups: Badge[] = [];
    const replace = new Map<string, Badge | null>();
    for (const l of r.unitLessons) {
      const rk = r.ranks.get(l.id);
      const want = rk?.tier ? tierRank(rk.tier) : -1;
      const have = cur.get(l.id) ?? -1;
      if (want === have) continue;
      const b: Badge | null = rk?.tier ? { key: `lec:${l.id}:${rk.tier}`, tier: rk.tier, kind: "lecture", lessonId: l.id, courseId: subjectId, label: cleanSyllabusTitle(l.title), earnedAt: now } : null;
      replace.set(l.id, b);
      if (b && want > have) ups.push(b);
    }
    const uKey = `unit:${subjectId}:${unit.unitNumber ?? unit.id}:challenger`;
    const hasUnit = store.badges.some((b) => b.key === uKey);
    const unitB: Badge = { key: uKey, tier: "challenger", kind: "unit", courseId: subjectId, label: `Unit ${unit.unitNumber ?? ""}: ${cleanSyllabusTitle(unit.title)}`.trim(), earnedAt: now };
    if (r.unitDone && !hasUnit) ups.push(unitB);
    const unitChanged = r.unitDone !== hasUnit;
    if (!replace.size && !unitChanged) return;
    const kept = store.badges.filter((b) => !(b.kind === "lecture" && b.lessonId && replace.has(b.lessonId)) && b.key !== uKey);
    const added = Array.from(replace.values()).filter(Boolean) as Badge[];
    writeBadges({ seeded: store.seeded, badges: [...kept, ...added, ...(r.unitDone ? [unitB] : [])] });
    if (ups.length) onUp(ups.sort((a, b) => tierRank(b.tier) - tierRank(a.tier)).slice(0, 2));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [r, unit, subjectId]);
}

/* ---------------- the panel ---------------- */
export function LectureQuestions({ r, unit, subjectId, courseId }: { r: LectureRanks; unit: Module; subjectId: string; courseId: string }) {
  const nt = useNoteTopics();
  const lec = useLectureStore();
  const vault = useVault();
  const toast = useToast();
  const [queue, setQueue] = React.useState<Badge[]>([]);
  const [hideDone, setHideDone] = React.useState(false);
  const [text, setText] = React.useState("");
  const [into, setInto] = React.useState("");
  const [open, setOpen] = React.useState<Record<string, boolean>>({});
  useAwardLectureBadges(r, unit, subjectId, (b) => setQueue((q) => [...q, ...b]));

  const num = unit.unitNumber;
  const unitQs = [...r.unitLessons.flatMap((l) => r.byLesson.get(l.id) ?? []), ...r.loose];
  const mastered = unitQs.filter((e) => e.item.done).length;
  const lessons = r.unitLessons;

  const autoLink = () => {
    const pool = [...r.loose, ...r.unsorted].map((e) => ({ key: e.key, text: e.item.text }));
    const lects = lessons.map((l) => ({ id: l.id, text: l.title }));
    const pairs = suggestLinks(pool, lects);
    if (!pairs.length) return toast.info("Nothing clear to match", "Use the Lecture menu on each question to place it.");
    lec.linkMany(pairs);
    const left = pool.length - pairs.length;
    toast.success(`Linked ${pairs.length} question${pairs.length === 1 ? "" : "s"}`, left ? `${left} left: place them with the Lecture menu.` : "Every question has a lecture now.");
  };

  const addTyped = async () => {
    const q = text.trim();
    if (!q) return;
    let note = vault.notes.find((n) => n.courseId === subjectId && n.section === "qbank" && n.title === "My questions");
    if (!note) note = await vault.saveNote({ courseId: subjectId, section: "qbank", title: "My questions", body: "", links: [], mediaIds: [], files: [], pinned: false });
    nt.add(note.id, [{ text: q, chapter: num != null ? `Unit ${num}` : undefined }]);
    const items = readKey<Record<string, StudyItem[]>>("vc_note_topics_v1", {})[note.id] ?? [];
    const it = items.find((i) => i.text.toLowerCase() === q.toLowerCase());
    if (it && into) lec.link([`${note.id}:${it.id}`], into);
    setText("");
  };

  const row = (e: QEntry, current: string) => (
    <li key={e.key} className={cn("group/q flex items-start gap-2.5 rounded-lg px-2 py-1.5 hover:bg-[var(--ctl-fill)]", hideDone && e.item.done && "hidden")}>
      <button onClick={() => nt.toggle(e.noteId, e.itemId)} aria-label={e.item.done ? "Mark not mastered" : "Mark mastered"} className="mt-0.5 shrink-0 text-app-ink-muted hover:text-app-accent">
        {e.item.done ? <CheckCircle2 className="h-[18px] w-[18px] text-emerald-500" /> : <Circle className="h-[18px] w-[18px]" />}
      </button>
      <span className={cn("min-w-0 flex-1 text-sm leading-snug", e.item.done ? "text-app-ink-muted line-through" : "text-app-ink")}>
        {e.item.text}
        {!!e.item.marks && <span className="ml-1.5 rounded-full border border-app-border px-1.5 text-[10px] text-app-ink-muted no-underline">{e.item.marks}M</span>}
      </span>
      <select
        value={current}
        onChange={(ev) => lec.link([e.key], ev.target.value)}
        title="Which lecture covers this?"
        className={cn("max-w-[120px] shrink-0 rounded-md border border-app-border bg-app-surface px-1 py-0.5 text-[11px] text-app-ink-muted", current && "opacity-0 group-hover/q:opacity-100 focus:opacity-100")}
      >
        <option value="">{current ? "No lecture" : "Lecture…"}</option>
        {lessons.map((l, i) => <option key={l.id} value={l.id}>{i + 1}. {cleanSyllabusTitle(l.title).slice(0, 40)}</option>)}
      </select>
    </li>
  );

  const ch = tierById("challenger");
  return (
    <div className="academic-card space-y-4 p-4 sm:p-5">
      {/* header */}
      <div className="flex flex-wrap items-center gap-3 border-b border-app-border pb-3">
        <div className="min-w-0 flex-1">
          <h3 className="font-serif text-lg font-bold text-app-ink">Questions in Unit {num ?? ""}</h3>
          <p className="text-xs text-app-ink-muted">{unitQs.length ? `${mastered}/${unitQs.length} mastered` : "No questions for this unit yet"} · tick questions and finish lectures to rank up</p>
        </div>
        <button onClick={() => setHideDone((v) => !v)} className="rounded-full border border-app-border px-3 py-1 text-xs font-medium text-app-ink-muted hover:text-app-ink">{hideDone ? "Show mastered" : "Hide mastered"}</button>
        {lessons.length > 0 && (r.loose.length > 0 || r.unsorted.length > 0) && (
          <button onClick={autoLink} className="inline-flex items-center gap-1.5 rounded-full bg-app-accent px-3 py-1 text-xs font-semibold text-white"><Wand2 className="h-3.5 w-3.5" /> Match to lectures</button>
        )}
      </div>

      {/* unit Challenger */}
      {lessons.length > 0 && (
        <div className="flex items-center gap-3 rounded-xl px-3 py-2" style={{ background: r.unitDone ? `${ch.color}22` : "var(--ctl-fill)" }}>
          <RankImg tier="challenger" size={46} className={cn(!r.unitDone && "opacity-30 grayscale")} />
          <p className="text-xs text-app-ink-muted">
            {r.unitDone ? <><b style={{ color: ink(ch.color) }}>{ch.name}</b>: the whole unit is done.</> : <><b className="text-app-ink">{r.gmCount}/{lessons.length}</b> lectures at {tierById("grandmaster").name}. All of them (and every question here) = <b className="text-app-ink">{ch.name}</b> for the unit.</>}
          </p>
        </div>
      )}

      {/* per lecture */}
      {lessons.map((l, i) => {
        const es = r.byLesson.get(l.id) ?? [];
        const rk = r.ranks.get(l.id)!;
        const t = rk.tier ? tierById(rk.tier) : null;
        const isOpen = open[l.id] ?? true;
        return (
          <section key={l.id} className="rounded-xl border border-app-border">
            <div className="flex items-center gap-3 px-3 py-2.5">
              <RankImg tier={rk.tier} ghost size={48} className="shrink-0" />
              <div className="min-w-0 flex-1">
                <button onClick={() => setOpen((o) => ({ ...o, [l.id]: !isOpen }))} className="flex w-full items-center gap-1 text-left">
                  <span className="line-clamp-1 text-sm font-semibold text-app-ink">{i + 1}. {cleanSyllabusTitle(l.title)}</span>
                  <ChevronDown className={cn("h-3.5 w-3.5 shrink-0 text-app-ink-muted transition-transform", !isOpen && "-rotate-90")} />
                </button>
                <p className="text-[11px] text-app-ink-muted">
                  <b style={{ color: t ? ink(t.color) : undefined }}>{t ? t.name : "Unranked"}</b>
                  {rk.total ? ` · ${rk.mastered}/${rk.total} questions` : " · no questions linked"}
                  {rk.done ? " · lecture done ✓" : ""}
                </p>
                {rk.next && <p className="mt-0.5 flex items-center gap-1 text-[11px] text-app-ink"><Sparkles className="h-3 w-3 shrink-0 text-amber-500" />{rk.next}</p>}
                {rk.total > 0 && (
                  <div className="mt-1 h-1 overflow-hidden rounded-full bg-app-surface-muted">
                    <div className="h-full rounded-full transition-all" style={{ width: `${rk.pct}%`, background: t?.color ?? "var(--accent)" }} />
                  </div>
                )}
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1">
                <button onClick={() => lec.setDone(l.id, !lec.done[l.id])} className={cn("rounded-full px-2.5 py-1 text-[11px] font-semibold", rk.done ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" : "border border-app-border text-app-ink-muted hover:text-app-ink")}>
                  {rk.done ? "Done ✓" : "Mark done"}
                </button>
                <Link href={`/courses/${courseId}/player/${l.id}`} className="text-[11px] font-medium text-[var(--color-accent)] hover:underline">Watch →</Link>
              </div>
            </div>
            {isOpen && (
              <ul className="border-t border-app-border px-1.5 py-1.5">
                {es.length ? es.map((e) => row(e, l.id)) : <li className="px-2 py-1.5 text-xs text-app-ink-muted">No questions here yet. Use the Lecture menu on a question below, or press Match to lectures.</li>}
              </ul>
            )}
          </section>
        );
      })}

      {/* this unit's questions with no lecture yet */}
      {r.loose.length > 0 && (
        <section className="rounded-xl border border-dashed border-app-border">
          <p className="px-3 pt-2.5 text-xs font-semibold text-app-ink">Not under a lecture yet ({r.loose.length})</p>
          <ul className="px-1.5 py-1.5">{r.loose.map((e) => row(e, ""))}</ul>
        </section>
      )}

      {/* questions whose Q-bank names no unit */}
      {r.unsorted.length > 0 && (
        <details className="rounded-xl border border-dashed border-app-border" open={!unitQs.length}>
          <summary className="cursor-pointer px-3 py-2.5 text-xs font-semibold text-app-ink">From your Q-banks, no unit marked ({r.unsorted.length})</summary>
          <ul className="px-1.5 pb-1.5">{r.unsorted.map((e) => row(e, ""))}</ul>
        </details>
      )}

      {!r.allEntries.length && (
        <p className="rounded-xl bg-[var(--ctl-fill)] px-3 py-2.5 text-xs text-app-ink-muted">No questions in this course yet. Type them below, or add a Q-bank in the Questions tab.</p>
      )}

      {/* type a question */}
      <form onSubmit={(e) => { e.preventDefault(); void addTyped(); }} className="flex flex-wrap items-center gap-2 border-t border-app-border pt-3">
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder={`Type a Unit ${num ?? ""} question…`} className="min-w-[180px] flex-1 rounded-control border border-app-border bg-app-surface px-3 py-2 text-sm text-app-ink placeholder:text-app-ink-muted/70" />
        {lessons.length > 0 && (
          <select value={into} onChange={(e) => setInto(e.target.value)} className="max-w-[160px] rounded-control border border-app-border bg-app-surface px-2 py-2 text-xs text-app-ink">
            <option value="">No lecture</option>
            {lessons.map((l, i) => <option key={l.id} value={l.id}>{i + 1}. {cleanSyllabusTitle(l.title).slice(0, 40)}</option>)}
          </select>
        )}
        <button type="submit" disabled={!text.trim()} className="inline-flex items-center gap-1 rounded-control bg-app-accent px-3 py-2 text-sm font-semibold text-white disabled:opacity-40"><Plus className="h-4 w-4" /> Add</button>
      </form>

      <details className="text-[11px] text-app-ink-muted">
        <summary className="cursor-pointer font-medium text-app-ink">How lecture ranks work</summary>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {TIERS.map((x) => (
            <span key={x.id} className="inline-flex items-center gap-1 rounded-full bg-[var(--ctl-fill)] py-0.5 pl-0.5 pr-2">
              <RankImg tier={x.id} size={24} /> <b style={{ color: ink(x.color) }}>{x.name}</b>
            </span>
          ))}
        </div>
        <p className="mt-2">Tick a lecture&apos;s questions to climb: Iron Spark at the first one, then Bronze Vanguard 20%, Silver Seraph 35%, Golden Sovereign 50%, Platinum Phantom 65%, Diamond Eclipse 80%, Mythic Master at all of them. Small lectures can&apos;t jump ahead: 1 ticked question tops out at Iron Spark, 2 at Bronze Vanguard, 3 at Silver Seraph, 4 at Golden Sovereign, and Mythic Master needs at least 5. Marking the lecture done gives one more rank (and with every question ticked, Grand Archon). Every lecture of the unit at Grand Archon = Celestial Challenger. Untick a question and the badge drops back: it always shows where you are now.</p>
      </details>

      {queue.length > 0 && <RankUpOverlay key={queue[0].key} badge={queue[0]} more={queue.length - 1} onClose={() => setQueue((q) => q.slice(1))} />}
    </div>
  );
}
