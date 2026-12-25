"use client";

/**
 * EDC Missions: each slip question is a 5-step mission
 * (learn link by link → rebuild the story → must-know facts → draw → write and check).
 * Progress lives in localStorage under vc_missions_v1, which cloud-sync mirrors to the account.
 * Writing an answer at 90%+ ticks the question in the Question tracker.
 */
import FINALS_JSON from "@/data/finals-2026-27.json";
import CARDS_JSON from "@/data/edc-mission-cards.json";
import { finalsItemId, finalsNoteId } from "@/lib/focus/finals-plan";
import { logFocus, tickTasksWhere } from "@/lib/focus/store";
import { StudyItem, readKey, todayKey, useStored, writeKey } from "@/lib/notes/study";
import type { Card } from "@/lib/cards/store";

export const MISSIONS_KEY = "vc_missions_v1";
export const EDC_EXAM = "2026-12-28T10:00:00+05:30";
export const SUBJECT = "EC104ES";

export interface Opt { t: string; ok: boolean; why: string }
export interface Link { t: string; body: string; gist: string; check: { p: string; opts: Opt[] } | null; lab?: [string, Record<string, unknown>, Record<string, string | number | boolean>, string] }
export interface Anchor { p: string; a: string; tip: string }
export interface Fig { f: string; cap: string; parts: [string, string][]; draw: string[]; watch: string }
export interface CheckItem { k: "head" | "point" | "eq" | "box" | "fig" | "row"; t: string; f?: string }
export interface Mission {
  id: string; finals: string; unit: number; unitName: string; kind: "saq" | "laq"; no: number; marks: number;
  q: string; answer: string; figs: Fig[]; check: { h: string; items: CheckItem[] }[];
  lesson: number; lessonTitle: string; big: string; hook: string; need: string;
  links: Link[]; anchors: Anchor[]; min: number;
}
export interface MissionData { exam: string; questions: Mission[] }

export interface MState {
  lvl: number; // 0 new · 1 learned · 2 written · 3 mastered
  steps: Record<number, boolean>;
  link: number;
  score: number; best: number; due: number; first: number;
  miss: string[]; weak: number[]; fig?: Record<string, number>;
  at?: string; // day first learned
}
export interface MStore { q: Record<string, MState>; xp: number; days: string[]; updated: number }
const EMPTY: MStore = { q: {}, xp: 0, days: [], updated: 0 };

export const useMissions = () => useStored<MStore>(MISSIONS_KEY, EMPTY);
export const readMissions = () => { const s = readKey<MStore>(MISSIONS_KEY, EMPTY); return { ...EMPTY, ...s, q: { ...(s.q || {}) }, days: [...(s.days || [])] }; };
export const blank = (): MState => ({ lvl: 0, steps: {}, link: 0, score: 0, best: 0, due: 0, first: 0, miss: [], weak: [] });
export const stOf = (s: MStore, id: string): MState => ({ ...blank(), ...(s.q?.[id] || {}) });

/** Read-modify-write one mission's state (plus optional xp). */
export function updateMission(id: string, fn: (m: MState) => MState, xp = 0) {
  const s = readMissions();
  s.q[id] = fn(stOf(s, id));
  s.xp = (s.xp || 0) + xp;
  const t = todayKey();
  if (xp && !s.days.includes(t)) s.days.push(t);
  s.updated = Date.now();
  writeKey(MISSIONS_KEY, s);
}
export function addXp(n: number) { const s = readMissions(); s.xp = (s.xp || 0) + n; const t = todayKey(); if (!s.days.includes(t)) s.days.push(t); s.updated = Date.now(); writeKey(MISSIONS_KEY, s); }

/* ---------- plan ---------- */
export const PLAN: [string, string, string, number][] = [
  ["2026-12-24", "Thu", "Tonight: sleep. Start fresh at 6 am.", 0],
  ["2026-12-25", "Fri", "Unit I, then Unit II up to CE characteristics (about 10½ h)", 17],
  ["2026-12-26", "Sat", "Morning reviews, rest of Unit II, Unit III, Unit IV up to varactor (about 10½ h)", 34],
  ["2026-12-27", "Sun", "Morning reviews, rest of Unit IV, Unit V, then the mock paper (about 9 h)", 49],
  ["2026-12-28", "Mon", "6 to 9 am: exam sheet and due reviews only", 49],
];
export const targetToday = () => { const t = todayKey(); const p = PLAN.find((x) => x[0] === t); return p ? p[3] : t < "2026-12-24" ? 0 : 49; };
export const label = (q: Mission) => `U${q.unit} ${q.kind === "saq" ? "SA" : "Essay"} ${q.no}`;
export const nextMorning = () => { const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(6, 0, 0, 0); return d.getTime(); };
export const dayOf = (ts: number) => { const d = new Date(ts); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

/* ---------- Question tracker ---------- */
type FQ = [string, string, number, string, string, string, string, string, ...unknown[]];
const FINALS = FINALS_JSON as unknown as { questions: FQ[] };
const TOPICS_KEY = "vc_note_topics_v1";
const ROMAN = ["", "I", "II", "III", "IV", "V"];
export function tickTracker(finalsId: string) {
  const q = FINALS.questions.find((x) => x[0] === finalsId);
  if (!q) return;
  const nid = finalsNoteId(q[1]);
  const iid = finalsItemId(q[0]);
  const topics = { ...readKey<Record<string, StudyItem[]>>(TOPICS_KEY, {}) };
  const items = [...(topics[nid] ?? [])];
  const i = items.findIndex((x) => x.id === iid);
  const now = new Date().toISOString();
  const base: StudyItem = i >= 0 ? items[i] : { id: iid, text: `${q[4]} · ${q[7]}`, chapter: `Unit ${ROMAN[q[2]]} · ${q[3]}`, marks: q[5] === "s" ? 2 : 5, done: false };
  if (base.done) return;
  const next: StudyItem = { ...base, done: true, masteredAt: base.masteredAt ?? now };
  if (i >= 0) items[i] = next; else items.push(next);
  topics[nid] = items;
  writeKey(TOPICS_KEY, topics);
  tickTasksWhere((t) => t.refs?.length === 1 && t.refs[0].itemId === iid);
}

/* ---------- Focus ---------- */
export const logMissionMinutes = (min: number) => { if (min > 0) logFocus(min, { subjectId: SUBJECT }); };

/* ---------- Flashcards ---------- */
type CRow = [string, string, number, string, string, string, string, string];
const MCARDS = (CARDS_JSON as unknown as { cards: CRow[] }).cards;
/** Must-know and diagram cards for every mission whose must-know step (or draw step) you've done. */
export function missionCards(s: MStore): Card[] {
  const out: Card[] = [];
  for (const [id, qid, unit, qno, front, back, , context] of MCARDS) {
    const st = s.q?.[qid];
    if (!st) continue;
    const isFig = id.includes("-f-");
    if (isFig ? !st.steps?.[3] : !st.steps?.[2]) continue;
    out.push({ id, qid: `mission-${qid}`, subject: SUBJECT, unit, qno, date: st.at || todayKey(), front, back, kind: "fact", context });
  }
  return out;
}
