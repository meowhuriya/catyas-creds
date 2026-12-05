import { NextRequest, NextResponse } from "next/server";
import { AiError, callLlmJson, guard } from "@/lib/ai/llm";

export const maxDuration = 60;

interface InChapter { name: string; open: number; weak: number; untried: number; due?: number; avgMin: number }
interface InSubject { id: string; code?: string; title?: string; exam?: string; daysLeft: number | null; chapters: InChapter[] }

/** Splits a day's study minutes across subjects/chapters. The app then picks the exact questions. */
export async function POST(req: NextRequest) {
  const g = await guard(req);
  if (g instanceof NextResponse) return g;
  try {
    const body = await req.json();
    const subjects = ((Array.isArray(body.subjects) ? body.subjects : []) as InSubject[]).slice(0, 25);
    const budget = Math.max(20, Math.min(720, Number(body.budgetMin) || 120));
    if (!subjects.length) return NextResponse.json({ error: "No open questions to plan." }, { status: 400 });

    const exams = (Array.isArray(body.exams) ? body.exams : []).slice(0, 10) as { name?: string; daysLeft?: number | null }[];
    const assignments = (Array.isArray(body.assignments) ? body.assignments : []).slice(0, 6) as { title?: string; subject?: string; daysLeft?: number | null }[];
    const system = `You are a calm, practical study coach for a first-year B.Tech student preparing for her upcoming exams. You answer with JSON only.`;
    const user = `She has about ${budget} minutes of study time for this day. What is still not mastered, per subject and chapter
(open = questions not mastered yet, weak = scored low before, untried = never attempted, due = questions she already knows that are due for spaced recall today, avgMin = minutes per question, daysLeft = days to that subject's next exam or null):
${JSON.stringify(subjects)}

Her upcoming exams: ${JSON.stringify(exams)}
Her unfinished assignments (they already have their own time slots today, do NOT turn them into blocks, but you may mention the most urgent one in the message): ${JSON.stringify(assignments)}

Plan this one day ONLY for those upcoming exams: every subject above belongs to one of them, nothing else. Split the minutes across subjects and chapters:
- Closer exams and more weak questions get more time, but never ignore a subject whose exam is very close.
- Prefer finishing weak and untried questions in a chapter over spreading thin; 2 to 6 blocks in total.
- count * avgMin over all blocks should add up to roughly ${budget} minutes. Never exceed "open" for a chapter.
- Two kinds of block: "learn" (open questions) and "review" (due recall questions). If anything is due, give recall about 10-20% of the time; a review question takes about half of avgMin.
- Use the exact subject "id" and chapter "name" strings given ("" means no chapter).
Return JSON only:
{"blocks":[{"subjectId":"...","chapter":"...","kind":"learn","count":3,"why":"short reason, max 8 words"}],"message":"one kind, encouraging sentence about this day's plan"}`;

    const out = (await callLlmJson({ system, user, maxTokens: 1500 })) as { blocks?: unknown; message?: unknown };
    const byId = new Map(subjects.map((s) => [s.id, s]));
    const blocks = (Array.isArray(out?.blocks) ? out.blocks : [])
      .map((b) => {
        const o = b as { subjectId?: unknown; chapter?: unknown; count?: unknown; why?: unknown; kind?: unknown };
        const s = typeof o.subjectId === "string" ? byId.get(o.subjectId) : undefined;
        const ch = s?.chapters.find((c) => c.name === (typeof o.chapter === "string" ? o.chapter : ""));
        if (!s || !ch) return null; // anything the AI invented is dropped
        const kind = o.kind === "review" ? "review" : "learn";
        const limit = kind === "review" ? ch.due ?? 0 : ch.open;
        if (limit < 1) return null;
        const count = Math.max(1, Math.min(limit, Math.round(Number(o.count) || 1)));
        return { subjectId: s.id, chapter: ch.name, kind, count, why: typeof o.why === "string" ? o.why.slice(0, 60) : undefined };
      })
      .filter(Boolean)
      .slice(0, 8);
    return NextResponse.json({ blocks, message: typeof out?.message === "string" ? out.message.slice(0, 200) : "" });
  } catch (e) {
    if (e instanceof AiError) return NextResponse.json({ error: e.message }, { status: e.status });
    return NextResponse.json({ error: "Couldn't plan right now." }, { status: 502 });
  }
}
