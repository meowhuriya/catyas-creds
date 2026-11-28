import { NextRequest, NextResponse } from "next/server";
import { AiError, LlmImage, callLlmJson, guard } from "@/lib/ai/llm";

export const maxDuration = 60;

const SYSTEM = `You read the text of a student's study document (question bank, previous paper, solved paper, lab manual) and list ONLY the questions a student has to answer.
Rules:
- Skip answers, explanations, worked solutions, "write this in exam" boxes, tips, code listings that are part of an answer, program outputs, answer keys/tables, instructions ("answer any 5"), headings, page headers/footers.
- Keep multiple-choice options inside the question text, like: "Which operator has the highest precedence? a) * b) + c) = d) &&".
- If a question has independent sub-parts (a), (b), split them into separate items and start each with its number, like "Q3 (a) ...".
- Keep the original wording. Join lines that were broken by the page layout. Fix obvious extraction glitches only.
- "chapter": the unit / part / experiment heading the question sits under, or "" if none. "marks": the marks written for it (number) or null.
Return JSON only: {"items":[{"text":"...","chapter":"...","marks":5}]}`;

export async function POST(req: NextRequest) {
  const g = await guard(req);
  if (g instanceof NextResponse) return g;
  try {
    const body = await req.json();
    const text = typeof body.text === "string" ? body.text.slice(0, 14000) : "";
    const images = (Array.isArray(body.images) ? body.images : [])
      .filter((i: { mimeType?: unknown; data?: unknown }) => typeof i?.mimeType === "string" && /^image\//.test(i.mimeType) && typeof i?.data === "string" && i.data.length < 2_000_000)
      .slice(0, 2) as LlmImage[];
    if (text.trim().length < 30 && !images.length) return NextResponse.json({ error: "There's nothing to read in this file." }, { status: 400 });
    const subject = typeof body.subject === "string" ? body.subject.slice(0, 120) : "";
    const user = images.length
      ? `${subject ? `Subject: ${subject}\n` : ""}The attached photos are pages of the document (a scan or photos). Read them carefully, including handwriting.`
      : `${subject ? `Subject: ${subject}\n` : ""}Document text:\n"""\n${text}\n"""`;
    const out = (await callLlmJson({ system: SYSTEM, user, images, maxTokens: 4000 })) as { items?: unknown };
    const list = Array.isArray(out?.items) ? out.items : [];
    const items = list
      .map((i) => {
        const o = i as { text?: unknown; chapter?: unknown; marks?: unknown };
        const t = typeof o.text === "string" ? o.text.replace(/\s+/g, " ").trim() : "";
        const m = Number(o.marks);
        return {
          text: t.slice(0, 700),
          chapter: typeof o.chapter === "string" && o.chapter.trim() ? o.chapter.trim().slice(0, 80) : undefined,
          marks: Number.isFinite(m) && m >= 1 && m <= 30 ? m : undefined,
        };
      })
      .filter((i) => i.text.length >= 6)
      .slice(0, 80);
    return NextResponse.json({ items });
  } catch (e) {
    if (e instanceof AiError) return NextResponse.json({ error: e.message }, { status: e.status });
    return NextResponse.json({ error: "Couldn't read that right now." }, { status: 502 });
  }
}
