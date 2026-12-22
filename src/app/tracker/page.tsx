"use client";

import * as React from "react";
import Link from "next/link";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { ReaderRoot } from "@/components/lessons/reader";
import FINALS_JSON from "@/data/finals-2026-27.json";
import { finalsItemId, finalsNoteId } from "@/lib/focus/finals-plan";
import { tickTasksWhere } from "@/lib/focus/store";
import { StudyItem, readKey, useStored, writeKey } from "@/lib/notes/study";
import { STATUS_LABEL, statusOf, useTutor } from "@/lib/tutor/store";

type FQ = [string, string, number, string, string, string, string, string, string, string, string, number, string, boolean, boolean];
const FINALS = FINALS_JSON as unknown as { subjects: { code: string; name: string; exam: string; planned: boolean }[]; questions: FQ[] };
const TOPICS_KEY = "vc_note_topics_v1";
const SHORT: Record<string, string> = { MA101BS: "M&C", CH102BS: "Chemistry", EC104ES: "EDC", CS105ES: "PPS" };
const ROMAN = ["", "I", "II", "III", "IV", "V"];
type Filter = "all" | "todo" | "today" | "done";

const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const daysTo = (iso: string) => Math.ceil((+new Date(iso + "T00:00:00") - new Date().setHours(0, 0, 0, 0)) / 86400e3);
const fmtDay = (iso: string) => new Date(iso + "T00:00:00").toLocaleDateString([], { weekday: "short", day: "numeric", month: "short" });
/** ch-uiii-laq4 → ch-l3-4 (Chemistry Tutor id) */
function tutorId(q: FQ) {
  if (q[1] !== "CH102BS") return null;
  const m = q[0].match(/^ch-u([iv]+)-(saq|laq)(\d+)$/);
  if (!m) return null;
  const u = ["", "i", "ii", "iii", "iv", "v"].indexOf(m[1]);
  return `ch-${m[2] === "saq" ? "s" : "l"}${u}-${m[3]}`;
}

function setDone(q: FQ, done: boolean) {
  const nid = finalsNoteId(q[1]);
  const iid = finalsItemId(q[0]);
  const topics = { ...readKey<Record<string, StudyItem[]>>(TOPICS_KEY, {}) };
  const items = [...(topics[nid] ?? [])];
  const i = items.findIndex((x) => x.id === iid);
  const now = new Date().toISOString();
  const base: StudyItem = i >= 0 ? items[i] : { id: iid, text: `${q[4]} · ${q[7]}`, chapter: `Unit ${ROMAN[q[2]]} · ${q[3]}`, marks: q[5] === "s" ? 2 : 5, done: false };
  const next: StudyItem = { ...base, done, masteredAt: done ? base.masteredAt ?? now : undefined };
  if (i >= 0) items[i] = next; else items.push(next);
  topics[nid] = items;
  writeKey(TOPICS_KEY, topics);
  if (done) tickTasksWhere((t) => t.refs?.length === 1 && t.refs[0].itemId === iid);
}

function Ring({ pct, size = 64 }: { pct: number; size?: number }) {
  const r = size / 2 - 6, c = 2 * Math.PI * r;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="shrink-0" aria-hidden>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--r-line)" strokeWidth="6" />
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--r-accent)" strokeWidth="6" strokeLinecap="round"
        strokeDasharray={`${(pct / 100) * c} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} style={{ transition: "stroke-dasharray .4s" }} />
      <text x="50%" y="50%" textAnchor="middle" dominantBaseline="central" fontSize={size / 4.2} fontWeight={700} fill="var(--r-ink)">{pct}%</text>
    </svg>
  );
}

export default function TrackerPage() {
  const topics = useStored<Record<string, StudyItem[]>>(TOPICS_KEY, {});
  const tutor = useTutor();
  const subs = React.useMemo(() => FINALS.subjects.filter((s) => s.planned).sort((a, b) => a.exam.localeCompare(b.exam)), []);
  const upcoming = subs.find((s) => daysTo(s.exam) >= 0) ?? subs[subs.length - 1];
  const [code, setCode] = React.useState(upcoming.code);
  const [filter, setFilter] = React.useState<Filter>("todo");
  const [pop, setPop] = React.useState<string | null>(null);
  React.useEffect(() => {
    try { const s = localStorage.getItem("vc_tracker_view"); if (s) { const v = JSON.parse(s); if (subs.some((x) => x.code === v.code)) setCode(v.code); if (v.filter) setFilter(v.filter); } } catch { /* ignore */ }
  }, [subs]);
  React.useEffect(() => { try { localStorage.setItem("vc_tracker_view", JSON.stringify({ code, filter })); } catch { /* ignore */ } }, [code, filter]);

  const isDone = React.useCallback((q: FQ) => {
    const it = topics[finalsNoteId(q[1])]?.find((x) => x.id === finalsItemId(q[0]));
    return it ? it.done : !!q[13];
  }, [topics]);

  const stat = (c: string) => { const qs = FINALS.questions.filter((q) => q[1] === c); const d = qs.filter(isDone).length; return { d, t: qs.length, pct: qs.length ? Math.round((d / qs.length) * 100) : 0 }; };
  const sub = subs.find((s) => s.code === code)!;
  const qs = FINALS.questions.filter((q) => q[1] === code);
  const st = stat(code);
  const t = today();
  const behind = qs.filter((q) => q[6] < t && !isDone(q)).length;
  const dueToday = qs.filter((q) => q[6] === t);
  const todayDone = dueToday.filter(isDone).length;
  const dl = daysTo(sub.exam);

  const shown = qs.filter((q) => filter === "all" ? true : filter === "done" ? isDone(q) : filter === "today" ? q[6] <= t && (q[6] === t || !isDone(q)) : !isDone(q));
  const units = [...new Set(shown.map((q) => q[2]))].sort();

  const toggle = (q: FQ) => {
    const d = !isDone(q);
    setDone(q, d);
    if (d) { setPop(q[0]); setTimeout(() => setPop((p) => (p === q[0] ? null : p)), 700); }
  };

  const msg = st.pct === 100 ? "Everything ticked. Now it's just recall 🎉" : behind > 0 ? `${behind} from earlier days still open. Do those first.` : dueToday.length ? `${todayDone}/${dueToday.length} of today's done.` : "You're on track.";

  return (
    <ReaderRoot className="-mx-2 sm:mx-0">
      <div className="mx-auto max-w-[980px] px-4 py-6 sm:px-6 space-y-5">
        <header>
          <p className="rd-label">Slip questions only · tick as you finish</p>
          <h1 className="rd-title text-[2em]">Question tracker</h1>
        </header>

        <div className="trk-subs">
          {subs.map((s) => {
            const x = stat(s.code); const d = daysTo(s.exam);
            return (
              <button key={s.code} type="button" onClick={() => setCode(s.code)} className={cn("trk-sub", s.code === code && "is-on", d < 0 && "is-past")}>
                <span className="font-semibold">{SHORT[s.code] ?? s.name}</span>
                <span className="rd-muted text-[12px]">{d < 0 ? "exam done" : d === 0 ? "exam today" : `${d} day${d > 1 ? "s" : ""} · ${fmtDay(s.exam)}`}</span>
                <span className="trk-bar"><span style={{ width: `${x.pct}%` }} /></span>
                <span className="text-[12px] tabular-nums">{x.d}/{x.t}</span>
              </button>
            );
          })}
        </div>

        <section className="trk-hero">
          <Ring pct={st.pct} size={92} />
          <div className="min-w-0 space-y-1">
            <p className="text-[1.25em] font-bold">{sub.name}</p>
            <p className="rd-muted">{st.d} of {st.t} done · {st.t - st.d} left{dl > 0 ? ` · exam in ${dl} day${dl > 1 ? "s" : ""}` : dl === 0 ? " · exam today" : ""}</p>
            <p className={cn("font-semibold", behind > 0 ? "trk-warn" : "trk-good")}>{msg}</p>
          </div>
        </section>

        <div className="flex flex-wrap gap-2">
          {([["todo", "To do"], ["today", "Today"], ["all", "All"], ["done", "Done"]] as const).map(([k, l]) => (
            <button key={k} type="button" onClick={() => setFilter(k)} className={cn("rd-pill", filter === k && "is-on")}>{l}</button>
          ))}
        </div>

        {units.length === 0 && <p className="rd-soft p-4">{filter === "done" ? "Nothing ticked yet. Your first tick is one question away." : "Nothing here. Nice."}</p>}

        {units.map((u) => {
          const list = shown.filter((q) => q[2] === u);
          const all = qs.filter((q) => q[2] === u);
          const ud = all.filter(isDone).length;
          return (
            <section key={u} className="space-y-2">
              <div className="flex items-baseline justify-between gap-3">
                <p className="font-bold">Unit {ROMAN[u]} · {all[0][3]}</p>
                <p className="rd-muted text-[13px] tabular-nums shrink-0">{ud}/{all.length}</p>
              </div>
              <ul className="grid gap-2">
                {list.map((q) => {
                  const d = isDone(q);
                  const tid = tutorId(q);
                  const ts = tid ? statusOf(tutor.q[tid]) : null;
                  const late = !d && q[6] < t;
                  return (
                    <li key={q[0]} className={cn("trk-row", d && "is-done", pop === q[0] && "is-pop")}>
                      <button type="button" onClick={() => toggle(q)} className="trk-box" aria-pressed={d} aria-label={d ? "Untick" : "Tick"}>
                        {d && <Check className="h-4 w-4" strokeWidth={3} />}
                      </button>
                      <div className="min-w-0 flex-1">
                        <p className="trk-q"><b>{q[4]}</b> {q[7]}</p>
                        <p className="mt-1 flex flex-wrap items-center gap-1.5 text-[12px]">
                          <span className="trk-tag">{q[5] === "s" ? "short · 2M" : "long · 5M"}</span>
                          <span className={cn("trk-tag", late && "is-late", q[6] === t && "is-today")}>{q[6] === t ? `today ${q[9]}` : late ? `was ${fmtDay(q[6])}` : `${fmtDay(q[6])} ${q[9]}`}</span>
                          {ts && ts !== "new" && <span className={cn("trk-tag", ts === "ready" && "is-ready")}>{STATUS_LABEL[ts]}</span>}
                          {tid && <Link href={`/tutor/${tid}`} className="trk-link">study →</Link>}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>
    </ReaderRoot>
  );
}
