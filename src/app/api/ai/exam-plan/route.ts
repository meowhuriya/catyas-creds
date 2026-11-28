import { NextRequest, NextResponse } from "next/server";
import { AiError, callLlmJson, guard } from "@/lib/ai/llm";

export const maxDuration = 60;

interface InDay { date: string; label: string; freeMin: number }
interface InChapter { name: string; open: number; weak: number; untried: number; known: number; avgMin: number }

/**
 * Builds a day-by-day plan from today to the exam: which chapter, how many new questions,
 * and spaced recall of what was learnt. The app then picks the exact questions.
 */
export async function POST(req: NextRequest) {
  const g = await guard(req);
  if (g instanceof NextResponse) return g;
  try {
    const body = await req.json();
    const examName = String(body.exam?.name ?? "the exam").slice(0, 80);
    const subject = String(body.exam?.subject ?? "").slice(0, 160);
    const days = ((Array.isArray(body.days) ? body.days : []) as InDay[])
      .filter((d) => typeof d?.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d.date))
      .slice(0, 35)
      .map((d) => ({ date: d.date, label: String(d.label ?? "").slice(0, 20), freeMin: Math.max(0, Math.min(720, Math.round(Number(d.freeMin) || 0))) }));
    const chapters = ((Array.isArray(body.chapters) ? body.chapters : []) as InChapter[]).slice(0, 40).map((c) => ({
      name: String(c?.name ?? "").slice(0, 100),
      open: Math.max(0, Math.round(Number(c?.open) || 0)),
      weak: Math.max(0, Math.round(Number(c?.weak) || 0)),
      untried: Math.max(0, Math.round(Number(c?.untried) || 0)),
      known: Math.max(0, Math.round(Number(c?.known) || 0)),
      avgMin: Math.max(2, Math.min(30, Math.round(Number(c?.avgMin) || 6))),
    }));
    if (!days.length) return NextResponse.json({ error: "There are no study days left before this exam." }, { status: 400 });
    if (!chapters.some((c) => c.open > 0 || c.known > 0)) return NextResponse.json({ error: "This exam has no questions yet. Add a Q-bank first." }, { status: 400 });

    const system = "You are a calm, practical exam coach for a first-year B.Tech (JNTUH) student. You answer with JSON only.";
    const user = `Exam: ${examName}${subject ? ` (${subject})` : ""}.
Study days before the exam, with the minutes still free on each day (other plans already take the rest):
${JSON.stringify(days)}
Chapters of this exam (open = questions not mastered yet, weak = scored low before, untried = never attempted, known = already mastered, avgMin = minutes per question):
${JSON.stringify(chapters)}

Make a day-by-day plan:
- Every open question should be planned once ("learn") before the exam if time allows. Weak and untried chapters earlier, not all on the last day.
- Spaced recall ("review"): a chapter learnt on one day gets a short review 2-4 days later; known questions get a review in the last days. A review question takes about half of avgMin.
- Keep the last study day mostly for review of weak and important chapters.
- Stay within each day's freeMin (count * minutes). A day with freeMin under 10 can stay empty. Mix at most 3 chapters per day.
- If there isn't enough time for everything, plan the most important (weak, untried, many questions) and say what is left out in "warning".
- Use the exact chapter "name" strings and dates given.
Return JSON only:
{"days":[{"date":"YYYY-MM-DD","blocks":[{"chapter":"...","kind":"learn","count":4}],"note":"max 10 words, optional"}],"summary":"2 short sentences: how the plan works and what to watch","warning":"empty string, or what won't fit"}`;

    const out = (await callLlmJson({ system, user, maxTokens: 5000 })) as { days?: unknown; summary?: unknown; warning?: unknown };
    const dayIndex = new Set(days.map((d) => d.date));
    const chIndex = new Map(chapters.map((c) => [c.name, c]));
    const left = new Map(chapters.map((c) => [c.name, c.open]));
    const plan = (Array.isArray(out?.days) ? out.days : [])
      .map((d) => {
        const o = d as { date?: unknown; blocks?: unknown; note?: unknown };
        if (typeof o.date !== "string" || !dayIndex.has(o.date)) return null;
        const blocks = (Array.isArray(o.blocks) ? o.blocks : [])
          .map((b) => {
            const x = b as { chapter?: unknown; kind?: unknown; count?: unknown };
            const ch = typeof x.chapter === "string" ? chIndex.get(x.chapter) : undefined;
            if (!ch) return null; // anything the AI invented is dropped
            const kind = x.kind === "review" ? "review" : "learn";
            let count = Math.max(1, Math.round(Number(x.count) || 1));
            if (kind === "learn") {
              const l = left.get(ch.name) ?? 0;
              if (l < 1) return null;
              count = Math.min(count, l);
              left.set(ch.name, l - count);
            } else count = Math.min(count, 15);
            return { chapter: ch.name, kind, count };
          })
          .filter(Boolean)
          .slice(0, 5);
        return { date: o.date, blocks, note: typeof o.note === "string" ? o.note.slice(0, 80) : "" };
      })
      .filter((d): d is NonNullable<typeof d> => !!d && d.blocks.length > 0)
      .sort((a, b) => a.date.localeCompare(b.date));
    return NextResponse.json({
      days: plan,
      summary: typeof out?.summary === "string" ? out.summary.slice(0, 300) : "",
      warning: typeof out?.warning === "string" ? out.warning.slice(0, 300) : "",
    });
  } catch (e) {
    if (e instanceof AiError) return NextResponse.json({ error: e.message }, { status: e.status });
    return NextResponse.json({ error: "Couldn't make the plan right now." }, { status: 502 });
  }
}
