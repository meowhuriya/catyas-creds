"use client";

import { aiPost } from "@/lib/ai/client";
import { chunkText } from "@/lib/notes/parse-questions";
import type { NoteMaterial } from "@/lib/notes/material";

export type AiItem = { text: string; chapter?: string; marks?: number };

/**
 * Lets the AI read a file's questions: the text in pieces, and photos / scanned pages three at a time
 * (that's what the vision model takes). One piece at a time; a failed or rate-limited piece waits and is retried up to 3 times.
 */
export async function aiExtractQuestions(
  m: NoteMaterial,
  subject: string,
  onProgress?: (s: string) => void
): Promise<{ items: AiItem[]; problems: string[] }> {
  type Job = () => Promise<AiItem[]>;
  const jobs: Job[] = [];
  if (m.text.trim().length > 40) for (const c of chunkText(m.text, 9000)) jobs.push(() => ask({ subject, text: c }));
  const pics = m.images.filter((i) => /^image\//.test(i.mimeType));
  for (let i = 0; i < pics.length; i += 3) {
    const group = pics.slice(i, i + 3);
    jobs.push(() => ask({ subject, images: group }));
  }
  const items: AiItem[] = [];
  const problems: string[] = [];
  if (!jobs.length) return { items, problems: ["There's nothing in this file the AI can read."] };
  let done = 0;
  const queue = [...jobs];
  onProgress?.(`AI is reading part 1 of ${jobs.length}`);
  const worker = async () => {
    for (let j = queue.shift(); j; j = queue.shift()) {
      // A busy or rate-limited AI is waited out (up to 3 retries), so a big file still finishes by itself.
      for (let tryNo = 0; ; tryNo++) {
        try {
          items.push(...(await j()));
          break;
        } catch (e) {
          const msg = e instanceof Error ? e.message : String(e);
          if (tryNo >= 3 || /nothing in this file/i.test(msg)) {
            problems.push(msg);
            break;
          }
          const wait = /limit|slow down|busy|try again/i.test(msg) ? 25 : 3;
          for (let t = wait; t > 0; t--) {
            onProgress?.(wait > 5 ? `AI needs a short breather, continuing in ${t}s (${items.length} found so far)` : "Retrying");
            await new Promise((r) => setTimeout(r, 1000));
          }
        }
      }
      done++;
      onProgress?.(`AI is reading part ${Math.min(done + 1, jobs.length)} of ${jobs.length} (${items.length} found so far)`);
    }
  };
  await worker();
  const seen = new Set<string>();
  return {
    items: items.filter((i) => {
      const k = i.text.trim().toLowerCase();
      if (!k || seen.has(k)) return false;
      seen.add(k);
      return true;
    }),
    problems,
  };
}

async function ask(body: { subject: string; text?: string; images?: { mimeType: string; data: string }[] }): Promise<AiItem[]> {
  const r = await aiPost<{ items?: AiItem[] }>("/api/ai/questions", body);
  return r.items ?? [];
}
