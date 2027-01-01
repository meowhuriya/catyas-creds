"use client";

import Link from "next/link";
import { DAYS_FULL, SEED, SUBJECTS } from "@/lib/hq/seed";
import { LADDER, diffDays, nextExam, subjectReadiness, todayIso, unitKey, unitLevel } from "@/lib/hq/logic";
import { useHq } from "@/lib/hq/store";
import { Bar, HqTabs, useMounted } from "@/components/hq/ui";
import { RunningBar } from "@/components/hq/session";

export default function HqAcademics() {
  const mounted = useMounted(); const s = useHq();
  if (!mounted) return <div className="hq-root"><div className="hq-page" /></div>;
  const date = todayIso() < SEED.semester.start ? SEED.semester.start : todayIso();
  const ne = nextExam(date, s); const ex = ne?.key === "mid2" ? "mid2" : "mid1";
  const openMistakes = s.mistakes.filter((m) => !m.fixed).length;
  return (
    <div className="hq-root">
      <div className="hq-page">
        <HqTabs />
        <header className="hq-head">
          <div><p className="hq-eyebrow">5 subjects · {ne ? `${ne.name} in ${Math.max(0, diffDays(date, ne.start))} days` : "Semester 2"}</p><h1 className="hq-h1">Academics</h1>
            <p className="hq-sub">A unit climbs the ladder only with real evidence: a class, explaining it without notes, problems solved, then scored tests from memory.</p></div>
          <div className="hq-row"><Link className="hq-btn hq-btn-ghost" href="/hq/labs">Labs</Link><Link className="hq-btn hq-btn-ghost" href="/hq/marks">Marks and SGPA</Link></div>
        </header>
        <RunningBar />
        <div className="hq-panel hq-sec" style={{ overflow: "hidden" }}>
          <div className="hq-table-wrap"><table className="hq-table">
            <thead><tr><th>Subject</th>{SUBJECTS[0].units.map((u) => <th key={u.key} className="hq-cell-c">Unit {u.key}</th>)}<th className="hq-cell-r">{ex === "mid1" ? "Mid 1" : "Mid 2"} ready</th></tr></thead>
            <tbody>{SUBJECTS.map((sub) => {
              const r = subjectReadiness(sub, s, ex);
              return (
                <tr key={sub.key} className={`s-${sub.color}`}>
                  <td><Link href={`/hq/academics/${sub.key}`} style={{ textDecoration: "none" }}><b>{sub.short}</b><div className="hq-tiny hq-mute">{sub.code} · {DAYS_FULL[sub.day]}</div></Link></td>
                  {sub.units.map((u) => {
                    const lv = unitLevel(s.units[unitKey(sub.key, u.key)], s.settings.pass);
                    return <td key={u.key} className="hq-cell-c" title={`${u.title}: ${LADDER[lv]}`}><div className="hq-ladder" style={{ width: 70, margin: "0 auto" }}>{[1, 2, 3, 4, 5].map((i) => <i key={i} className={i <= lv ? "on" : ""} />)}</div><div className="hq-tiny hq-mute" style={{ marginTop: 3 }}>{LADDER[lv]}</div></td>;
                  })}
                  <td className="hq-cell-r" style={{ minWidth: 120 }}><div className="hq-num">{r.pct}%</div><Bar pct={r.pct} /></td>
                </tr>
              );
            })}</tbody>
          </table></div>
        </div>
        <div className="hq-grid hq-g3">
          <div className="hq-panel hq-pad"><p className="hq-eyebrow">Mistakes to fix</p><p className="hq-h1 hq-num">{openMistakes}</p><p className="hq-small hq-mute">Before a paper, this is the only thing you read.</p></div>
          <div className="hq-panel hq-pad"><p className="hq-eyebrow">The ladder</p><ol className="hq-small" style={{ margin: 0, paddingLeft: 18 }}>
            <li><b>Studied</b>: the class is done</li><li><b>Understood</b>: you explained it with the book closed</li><li><b>Practised</b>: 5 problems solved</li>
            <li><b>Recalled</b>: same-week test from memory at or above {s.settings.pass}%</li><li><b>Exam-ready</b>: second test or pre-mid test at or above {s.settings.pass}%</li></ol></div>
          <div className="hq-panel hq-pad"><p className="hq-eyebrow">Test each unit four times</p><ol className="hq-small" style={{ margin: 0, paddingLeft: 18 }}>
            <li>The same week: 20 minutes, no notes</li><li>One or two weeks later: only what you got wrong</li><li>Before the mid: mixed, with a timer</li><li>Before the final: one full question</li></ol></div>
        </div>
      </div>
    </div>
  );
}
