/**
 * Chemistry Tutor: every slip question goes Understand → Exam answer → Practice → Recall → Prove.
 * Progress lives in vc_tutor_v1 (synced). Recall sessions drive a compressed spaced queue
 * (20 min → 3 h → next morning → next day) and feed the Mark-Leakage Vault (morning sheet).
 */
import raw from "@/data/tutor-ch.json";
import { readKey, useStored, writeKey } from "@/lib/notes/study";

export type Mark = "got" | "part" | "miss";
export type Conf = "low" | "med" | "high";
export interface Check { q: string; options: string[]; answer: number; why: string }
export interface Chunk { t: string; simple: string; why?: string | null; ex?: string | null; check?: Check }
export interface RubricItem { id: string; k: "def" | "head" | "eq" | "fig" | "table" | "final" | "point"; t: string; sp?: string; hint?: string }
export interface Cloze { p: string; a: string }
export interface NumVariant { given: string; steps: [string, string][]; answer: string }
export interface TutorQ {
  id: string; unit: number; unitName: string; kind: "saq" | "laq"; no: number; marks: number; q: string;
  type: "theory" | "reaction" | "diagram" | "numerical" | "comparison";
  answer: string; ext: string | null;
  lesson?: { h: string; body: string }[];
  extLesson?: { h: string; body: string }[];
  est?: { learn: number; ten: number };
  chunks: Chunk[]; hooks: string[]; markmap: [string, number][];
  order: { t: string; steps: string[] } | null;
  why: { q: string; a: string }[];
  labels: Record<string, string[]>;
  rubric: RubricItem[]; extRubric: RubricItem[]; clozes: Cloze[];
  num?: { steps: [string, string][]; variants: NumVariant[] };
  figs: string[]; ready: boolean;
  /** per answer section (heading or bold label, "" = opening): why the part is there */
  notes?: Record<string, string>;
}
interface TutorFile { subject: string; name: string; exam: string; units: Record<string, string>; questions: TutorQ[] }
const FILE = raw as unknown as TutorFile;
export const TUTOR = FILE;
export const TQS: TutorQ[] = FILE.questions;
export const tq = (id: string) => TQS.find((q) => q.id === id);
export const qLabel = (q: TutorQ) => `Unit ${["I", "II", "III", "IV", "V"][q.unit - 1]} · ${q.kind === "saq" ? "SAQ" : "LAQ"} ${q.no}`;
export const FIG_BASE = "/tutor/ch/";

export interface Session { at: string; conf: Conf; score: number; ext: boolean; misses: string[]; mock?: boolean }
export interface QProgress {
  checks: Record<string, number>; // chunk index -> chosen option
  learnDone?: string; examRead?: string; practiceDone?: string;
  clozes: Record<string, Mark>;
  order?: boolean;
  sessions: Session[];
  step: number; due?: string; illusion?: boolean;
}
export interface VaultItem { qid: string; text: string; kind: string; miss: number; last: Mark; at: string }
export interface TutorStore { q: Record<string, QProgress>; vault: Record<string, VaultItem>; ext?: boolean; checkpointAt?: string; tests?: { at: string; score: number; n: number }[] }
export const TUTOR_KEY = "vc_tutor_v1";
const EMPTY: TutorStore = { q: {}, vault: {} };
const blank = (): QProgress => ({ checks: {}, clozes: {}, sessions: [], step: 0 });

export function useTutor(): TutorStore {
  return useStored<TutorStore>(TUTOR_KEY, EMPTY);
}
function edit(fn: (s: TutorStore) => void) {
  const cur = readKey<TutorStore>(TUTOR_KEY, EMPTY);
  const s: TutorStore = JSON.parse(JSON.stringify({ ...EMPTY, ...cur }));
  fn(s);
  writeKey(TUTOR_KEY, s);
}
function prog(s: TutorStore, id: string) { return (s.q[id] ||= blank()); }

export function setExtMode(on: boolean) { edit((s) => { s.ext = on; }); }
export function answerCheck(id: string, i: number, opt: number) { edit((s) => { const c = prog(s, id).checks; if (opt < 0) delete c[String(i)]; else c[String(i)] = opt; }); }
export function markStage(id: string, stage: "learnDone" | "examRead" | "practiceDone") {
  edit((s) => { const p = prog(s, id); if (!p[stage]) p[stage] = new Date().toISOString(); });
}
function vaultPut(s: TutorStore, key: string, item: Omit<VaultItem, "miss" | "last" | "at">, m: Mark) {
  const v = s.vault[key];
  if (m === "got") { if (v) { v.last = "got"; v.at = new Date().toISOString(); } return; }
  s.vault[key] = { ...item, miss: (v?.miss ?? 0) + 1, last: m, at: new Date().toISOString() };
}
export function markCloze(id: string, i: number, m: Mark) {
  const q = tq(id); if (!q) return;
  edit((s) => {
    prog(s, id).clozes[String(i)] = m;
    const c = q.clozes[i];
    vaultPut(s, `${id}#c${i}`, { qid: id, text: `${c.p} ${c.a}`, kind: "eq" }, m);
  });
}
export function markOrder(id: string, ok: boolean) { edit((s) => { prog(s, id).order = ok; }); }
export function markLabel(id: string, fig: string, label: string, m: Mark) {
  edit((s) => vaultPut(s, `${id}#l:${fig}:${label}`, { qid: id, text: `Label: ${label}`, kind: "label" }, m));
}

/** Quick-test answers: misses go to the vault like any other miss. */
export function markQuiz(qid: string, key: string, text: string, kind: string, m: Mark) {
  edit((s) => vaultPut(s, `${qid}#t:${key}`, { qid, text, kind }, m));
}
export function finishTest(score: number, n: number) {
  edit((s) => { s.checkpointAt = new Date().toISOString(); (s.tests ||= []).push({ at: s.checkpointAt, score, n }); });
}
/** Questions studied (Understand or Exam answer finished) since the last checkpoint test. */
export function sinceCheckpoint(store: TutorStore) {
  const t = store.checkpointAt ? +new Date(store.checkpointAt) : 0;
  return TQS.filter((q) => { const p = store.q[q.id]; const d = p?.examRead || p?.learnDone; return d && +new Date(d) > t; });
}
export type TestItem =
  | { kind: "mcq"; q: TutorQ; key: string; prompt: string; options: string[]; answer: number; why: string }
  | { kind: "cloze"; q: TutorQ; key: string; prompt: string; answer: string }
  | { kind: "why"; q: TutorQ; key: string; prompt: string; answer: string }
  | { kind: "order"; q: TutorQ; key: string; prompt: string; steps: string[] };
function rng(seed: number) { let s = seed % 2147483647 || 1; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
/** A mixed recall test from these questions: re-asked checks (options shuffled), reactions, whys and one sequence. */
export function buildTest(qs: TutorQ[], max = 10, seed = Date.now()): TestItem[] {
  const r = rng(seed);
  const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)];
  const pool: TestItem[] = [];
  for (const q of qs) {
    const per: TestItem[] = [];
    q.chunks.forEach((c, i) => {
      if (!c.check) return;
      const idx = c.check.options.map((_, j) => j).sort(() => r() - 0.5);
      per.push({ kind: "mcq", q, key: `m${i}`, prompt: c.check.q, options: idx.map((j) => c.check!.options[j]), answer: idx.indexOf(c.check.answer), why: c.check.why });
    });
    q.clozes.forEach((c, i) => per.push({ kind: "cloze", q, key: `c${i}`, prompt: c.p, answer: c.a }));
    q.why.forEach((w, i) => per.push({ kind: "why", q, key: `w${i}`, prompt: w.q, answer: w.a }));
    if (q.order) per.push({ kind: "order", q, key: "o", prompt: q.order.t, steps: q.order.steps });
    // up to 3 per question, preferring production (cloze / why / order) over recognition (mcq)
    const prod = per.filter((x) => x.kind !== "mcq").sort(() => r() - 0.5);
    const mcq = per.filter((x) => x.kind === "mcq").sort(() => r() - 0.5);
    pool.push(...[...prod.slice(0, 2), ...mcq.slice(0, 1)].slice(0, 3));
  }
  const out = pool.sort(() => r() - 0.5).slice(0, max);
  if (!out.length && qs.length) { const q = pick(qs); if (q.clozes[0]) out.push({ kind: "cloze", q, key: "c0", prompt: q.clozes[0].p, answer: q.clozes[0].a }); }
  return out;
}

/** Compressed spacing for a 2-day run-up. */
function nextDue(step: number, now = new Date()): Date {
  const d = new Date(now);
  if (step <= 0) return new Date(+d + 20 * 60e3);
  if (step === 1) return new Date(+d + 3 * 3600e3);
  const m = new Date(d); m.setDate(m.getDate() + 1); m.setHours(6, 30, 0, 0);
  if (step === 2) return m;
  m.setDate(m.getDate() + 1); return m;
}
export function scoreOf(marks: Record<string, Mark>, items: RubricItem[]) {
  if (!items.length) return 0;
  const pts = items.reduce((a, it) => a + (marks[it.id] === "got" ? 1 : marks[it.id] === "part" ? 0.5 : 0), 0);
  return pts / items.length;
}
/** Save a recall (or mock) session: schedule, illusion flag, vault. Returns the new due time. */
export function saveSession(id: string, conf: Conf, marks: Record<string, Mark>, ext: boolean, mock = false): { score: number; due: Date; illusion: boolean } {
  const q = tq(id)!;
  const items = [...q.rubric, ...(ext ? q.extRubric : [])];
  const score = scoreOf(marks, items);
  const misses = items.filter((it) => marks[it.id] !== "got").map((it) => it.id);
  const illusion = conf === "high" && misses.length > 0;
  let due = new Date();
  edit((s) => {
    const p = prog(s, id);
    p.sessions.push({ at: new Date().toISOString(), conf, score, ext, misses, mock });
    const clean = score >= 0.9 && !items.some((it) => marks[it.id] === "miss");
    p.step = clean ? Math.min(p.step + 1, 3) : 0;
    if (!clean) p.step = 0;
    due = nextDue(clean ? p.step : 0);
    p.due = due.toISOString();
    if (illusion) p.illusion = true; else if (conf === "high" && clean) p.illusion = false;
    for (const it of items) vaultPut(s, `${id}#r:${it.id}`, { qid: id, text: it.t, kind: it.k }, marks[it.id] ?? "miss");
  });
  return { score, due, illusion };
}

export type Status = "new" | "learning" | "ready";
export const STATUS_LABEL: Record<Status, string> = { new: "Not started", learning: "Learning", ready: "Exam-ready" };
/** Exam-ready = two sessions ≥ 90% with high confidence, at least 2 hours apart, and the latest one clean. */
export function statusOf(p?: QProgress): Status {
  if (!p || (!p.sessions.length && !p.learnDone && !p.examRead)) return "new";
  const good = p.sessions.filter((x) => x.score >= 0.9 && x.conf === "high");
  const last = p.sessions[p.sessions.length - 1];
  if (good.length >= 2 && last && last.score >= 0.9 && +new Date(good[good.length - 1].at) - +new Date(good[0].at) >= 2 * 3600e3) return "ready";
  return "learning";
}
export const bestScore = (p?: QProgress) => (p?.sessions.length ? Math.max(...p.sessions.map((x) => x.score)) : null);
export const lastScore = (p?: QProgress) => (p?.sessions.length ? p.sessions[p.sessions.length - 1].score : null);

/** What to do now: due reviews first (illusions first, then lowest score), then the next new question. */
export function todayQueue(store: TutorStore, now = new Date()) {
  const due = TQS.filter((q) => { const p = store.q[q.id]; return p?.due && new Date(p.due) <= now; })
    .sort((a, b) => {
      const pa = store.q[a.id], pb = store.q[b.id];
      if (!!pb.illusion !== !!pa.illusion) return pb.illusion ? 1 : -1;
      return (lastScore(pa) ?? 0) - (lastScore(pb) ?? 0);
    });
  const fresh = TQS.filter((q) => !store.q[q.id]?.sessions.length);
  const later = TQS.filter((q) => { const p = store.q[q.id]; return p?.due && new Date(p.due) > now; })
    .sort((a, b) => +new Date(store.q[a.id].due!) - +new Date(store.q[b.id].due!));
  return { due, fresh, later };
}
/** Missed items for the morning sheet: still-missed first, then repeat offenders. */
export function vaultList(store: TutorStore) {
  return Object.entries(store.vault)
    .filter(([, v]) => v.last !== "got" || v.miss >= 2)
    .sort(([, a], [, b]) => (a.last === "got" ? 1 : 0) - (b.last === "got" ? 1 : 0) || b.miss - a.miss);
}
/** Every equation in the answers, grouped by question, for the master sheet. */
export function masterEquations() {
  return TQS.map((q) => ({ q, eqs: (q.answer + "\n" + (q.ext ?? "")).split("\n").map((l) => l.trim()).filter((l) => l.startsWith("= ")).map((l) => l.slice(2)) })).filter((x) => x.eqs.length);
}
export function unitStats(store: TutorStore, unit: number) {
  const qs = TQS.filter((q) => q.unit === unit);
  const st = qs.map((q) => statusOf(store.q[q.id]));
  return { total: qs.length, ready: st.filter((s) => s === "ready").length, learning: st.filter((s) => s === "learning").length };
}
export function fmtDue(iso?: string) {
  if (!iso) return "";
  const d = new Date(iso), now = new Date();
  const mins = Math.round((+d - +now) / 60e3);
  if (mins <= 0) return "due now";
  if (mins < 60) return `in ${mins} min`;
  const sameDay = d.toDateString() === now.toDateString();
  const t = d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  return sameDay ? `today ${t}` : `${d.toLocaleDateString([], { weekday: "short" })} ${t}`;
}
