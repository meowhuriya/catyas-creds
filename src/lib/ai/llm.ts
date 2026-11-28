import { NextRequest, NextResponse } from "next/server";

/**
 * One small, provider-neutral AI helper (OpenAI-style chat API: Groq, xAI, Mistral, OpenRouter...).
 *
 * The key is read ONLY from server environment variables and is never sent to the browser,
 * logged, or put in a response:
 *   LLM_API_KEY    (or GROQ_API_KEY)  the secret key
 *   LLM_BASE_URL   default https://api.groq.com/openai/v1
 *   LLM_MODEL      default openai/gpt-oss-120b
 *   AI_ALLOWED_EMAILS  optional, comma separated: only these Google accounts may use the AI
 *
 * Every route also needs a signed-in Firebase user, so a stranger who finds the site cannot spend your quota.
 */

const BASE = (process.env.LLM_BASE_URL || "https://api.groq.com/openai/v1").replace(/\/+$/, "");
export const LLM_MODEL = process.env.LLM_MODEL || "openai/gpt-oss-120b";
const key = () => process.env.LLM_API_KEY || process.env.GROQ_API_KEY || "";
export const llmConfigured = () => Boolean(key());

export class AiError extends Error {
  constructor(message: string, public status = 502) {
    super(message);
  }
}

/** Sends one prompt and returns the parsed JSON answer. */
export async function callLlmJson(opts: { system: string; user: string; maxTokens?: number }): Promise<unknown> {
  const k = key();
  if (!k) throw new AiError("The AI key isn't set on the server yet.", 503);
  const ask = async (json: boolean) => {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 50_000);
    try {
      return await fetch(`${BASE}/chat/completions`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${k}` },
        body: JSON.stringify({
          model: LLM_MODEL,
          temperature: 0.1,
          max_tokens: opts.maxTokens ?? 3000,
          ...(json ? { response_format: { type: "json_object" } } : {}),
          messages: [
            { role: "system", content: opts.system },
            { role: "user", content: opts.user },
          ],
        }),
        signal: ctl.signal,
      });
    } finally {
      clearTimeout(timer);
    }
  };
  let res: Response;
  try {
    res = await ask(true);
    if (res.status === 400) res = await ask(false); // a provider without JSON mode
  } catch {
    throw new AiError("The AI took too long to answer. Try again in a moment.", 504);
  }
  if (!res.ok) {
    if (res.status === 401 || res.status === 403) throw new AiError("The AI provider rejected the key. Check LLM_API_KEY and LLM_BASE_URL.", 502);
    if (res.status === 429) throw new AiError("The free AI limit was reached for now. Wait a minute (or until tomorrow) and try again.", 429);
    throw new AiError(`The AI provider returned an error (${res.status}).`, 502);
  }
  const data = (await res.json().catch(() => null)) as { choices?: { message?: { content?: string } }[] } | null;
  const text = data?.choices?.[0]?.message?.content?.trim() ?? "";
  const cleaned = text.replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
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

/* ---------- who may call ---------- */

const verified = new Map<string, { uid: string; email: string; until: number }>();
const calls = new Map<string, number[]>();

/** Checks the Firebase sign-in token from the browser. Returns the user's id, or an error response. */
export async function guard(req: NextRequest): Promise<{ uid: string } | NextResponse> {
  const deny = (error: string, status: number) => NextResponse.json({ error }, { status });
  if (!llmConfigured()) return deny("AI isn't switched on yet: the key is missing on the server.", 503);
  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
  if (!token) return deny("Sign in first, then try again.", 401);

  let who = verified.get(token);
  if (!who || who.until < Date.now()) {
    const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
    if (!apiKey) return deny("Sign-in check isn't configured on the server.", 503);
    try {
      const r = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken: token }),
      });
      if (!r.ok) return deny("Your sign-in expired. Refresh the page and try again.", 401);
      const u = ((await r.json()) as { users?: { localId: string; email?: string }[] }).users?.[0];
      if (!u) return deny("Your sign-in expired. Refresh the page and try again.", 401);
      who = { uid: u.localId, email: (u.email ?? "").toLowerCase(), until: Date.now() + 5 * 60_000 };
      verified.set(token, who);
      if (verified.size > 200) verified.clear();
    } catch {
      return deny("Couldn't check your sign-in right now.", 502);
    }
  }
  const allowed = (process.env.AI_ALLOWED_EMAILS ?? "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
  if (allowed.length && !allowed.includes(who.email)) return deny("This AI is private to its owner.", 403);

  // 60 calls per 10 minutes per user: plenty for imports, stops a runaway loop from burning the free quota
  const now = Date.now();
  const recent = (calls.get(who.uid) ?? []).filter((t) => now - t < 10 * 60_000);
  if (recent.length >= 60) return deny("Slow down a little: too many AI requests in a short time.", 429);
  calls.set(who.uid, [...recent, now]);
  return { uid: who.uid };
}
