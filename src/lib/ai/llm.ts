import { NextRequest, NextResponse } from "next/server";
import { verifyIdToken } from "@/lib/ai/verify";

/**
 * One small, provider-neutral AI helper (OpenAI-style chat API: Groq by default; xAI, Mistral, OpenRouter work too).
 *
 * The key is read ONLY from server environment variables and is never sent to the browser,
 * logged, or put in a response:
 *   LLM_API_KEY        (or GROQ_API_KEY)  the secret key
 *   LLM_BASE_URL       default https://api.groq.com/openai/v1
 *   LLM_MODEL          default openai/gpt-oss-120b        (text)
 *   LLM_VISION_MODEL   default qwen/qwen3.8-27b           (photos, scans, handwritten answers)
 *   AI_ALLOWED_EMAILS  optional, comma separated: only these Google accounts may use the AI
 *
 * Every AI route also needs a signed-in Firebase user (checked in src/middleware.ts and again here),
 * so a stranger who finds the site cannot spend the quota.
 */

const BASE = (process.env.LLM_BASE_URL || "https://api.groq.com/openai/v1").replace(/\/+$/, "");
export const LLM_MODEL = process.env.LLM_MODEL || "openai/gpt-oss-120b";
export const LLM_VISION_MODEL = process.env.LLM_VISION_MODEL || "qwen/qwen3.8-27b";
const MAX_IMAGES = 2; // Cerebras and Groq vision both accept 2 per request
const key = () => process.env.LLM_API_KEY || process.env.GROQ_API_KEY || "";
export const llmConfigured = () => Boolean(key());

export class AiError extends Error {
  constructor(message: string, public status = 502) {
    super(message);
  }
}

export interface LlmImage {
  mimeType: string;
  data: string; // base64, no data: prefix
}

/** Sends one prompt and returns the model's text. Photos switch to the vision model (images only, max 3). */
export async function callLlm(opts: { system?: string; user: string; images?: LlmImage[]; json?: boolean; maxTokens?: number }): Promise<string> {
  const k = key();
  if (!k) throw new AiError("The AI key isn't set on the server yet.", 503);
  const pics = (opts.images ?? []).filter((i) => /^image\//.test(i.mimeType) && i.data).slice(0, MAX_IMAGES);
  const model = pics.length ? LLM_VISION_MODEL : LLM_MODEL;
  const userContent = pics.length
    ? [{ type: "text", text: opts.user }, ...pics.map((p) => ({ type: "image_url", image_url: { url: `data:${p.mimeType};base64,${p.data}` } }))]
    : opts.user;
  const messages = [...(opts.system ? [{ role: "system", content: opts.system }] : []), { role: "user", content: userContent }];

  const ask = async (json: boolean) => {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 55_000);
    try {
      return await fetch(`${BASE}/chat/completions`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${k}` },
        body: JSON.stringify({
          model,
          temperature: 0.2,
          max_tokens: opts.maxTokens ?? 3000,
          ...(json ? { response_format: { type: "json_object" } } : {}),
          messages,
        }),
        signal: ctl.signal,
      });
    } finally {
      clearTimeout(timer);
    }
  };

  let res: Response;
  try {
    res = await ask(opts.json !== false);
    if (res.status === 400 && opts.json !== false) res = await ask(false); // model without JSON mode
    if (res.status === 429 || res.status === 503) {
      await new Promise((r) => setTimeout(r, 2500));
      res = await ask(false);
    }
  } catch {
    throw new AiError("The AI took too long to answer. Try again in a moment.", 504);
  }
  if (!res.ok) {
    if (res.status === 401 || res.status === 403) throw new AiError("The AI provider rejected the key. Check LLM_API_KEY (and LLM_BASE_URL if it isn't a Groq key).", 502);
    if (res.status === 429) throw new AiError("The free AI limit was reached for now. Wait a minute (or until tomorrow) and try again.", 429);
    if (res.status === 404) throw new AiError(`The AI model "${model}" isn't available on this provider. Set LLM_MODEL / LLM_VISION_MODEL.`, 502);
    if (res.status === 413) throw new AiError("That was too much to send at once.", 413);
    throw new AiError(`The AI provider returned an error (${res.status}).`, 502);
  }
  const data = (await res.json().catch(() => null)) as { choices?: { message?: { content?: string } }[] } | null;
  const text = data?.choices?.[0]?.message?.content?.trim() ?? "";
  if (!text) throw new AiError("The AI sent back an empty answer. Try again.", 502);
  return text;
}

/** Pulls the JSON object out of a model answer (handles ```json fences and chatter around it). */
export function parseJsonLoose(text: string): unknown {
  const cleaned = text.trim().replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const m = cleaned.match(/\{[\s\S]*\}/);
    if (m) {
      try {
        return JSON.parse(m[0]);
      } catch {
        /* fall through */
      }
    }
    throw new AiError("The AI answered in a shape I couldn't read. Try again.", 502);
  }
}

export async function callLlmJson(opts: { system?: string; user: string; images?: LlmImage[]; maxTokens?: number }): Promise<unknown> {
  return parseJsonLoose(await callLlm({ ...opts, json: true }));
}

/* ---------- who may call ---------- */

const calls = new Map<string, number[]>();

/** Checks the Firebase sign-in token from the browser. Returns the user's id, or an error response. */
export async function guard(req: NextRequest): Promise<{ uid: string } | NextResponse> {
  const deny = (error: string, status: number) => NextResponse.json({ error }, { status });
  if (!llmConfigured()) return deny("AI isn't switched on yet: the key is missing on the server.", 503);
  const v = await verifyIdToken(req.headers.get("authorization"));
  if (!v.ok) return deny(v.error, v.status);

  // 60 calls per 10 minutes per user: plenty for imports, stops a runaway loop from burning the free quota
  const now = Date.now();
  const recent = (calls.get(v.uid) ?? []).filter((t) => now - t < 10 * 60_000);
  if (recent.length >= 60) return deny("Slow down a little: too many AI requests in a short time.", 429);
  calls.set(v.uid, [...recent, now]);
  return { uid: v.uid };
}
