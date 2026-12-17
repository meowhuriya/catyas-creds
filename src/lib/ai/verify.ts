/**
 * Checks a Firebase sign-in token with Google's public endpoint (works in Edge middleware and Node routes,
 * no admin SDK needed). Results are cached for 5 minutes per token.
 */

type Who = { uid: string; email: string; until: number };
const cache = new Map<string, Who>();

export type VerifyResult = { ok: true; uid: string; email: string } | { ok: false; error: string; status: number };

export async function verifyIdToken(authorization: string | null): Promise<VerifyResult> {
  const token = (authorization ?? "").replace(/^Bearer\s+/i, "").trim();
  if (!token) return { ok: false, error: "Sign in with Google first, then try again.", status: 401 };

  let who = cache.get(token);
  if (!who || who.until < Date.now()) {
    const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
    if (!apiKey) return { ok: false, error: "Sign-in check isn't configured on the server.", status: 503 };
    try {
      const r = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken: token }),
      });
      if (!r.ok) return { ok: false, error: "Your sign-in expired. Refresh the page and try again.", status: 401 };
      const u = ((await r.json()) as { users?: { localId: string; email?: string }[] }).users?.[0];
      if (!u) return { ok: false, error: "Your sign-in expired. Refresh the page and try again.", status: 401 };
      who = { uid: u.localId, email: (u.email ?? "").toLowerCase(), until: Date.now() + 5 * 60_000 };
      if (cache.size > 300) cache.clear();
      cache.set(token, who);
    } catch {
      return { ok: false, error: "Couldn't check your sign-in right now.", status: 502 };
    }
  }
  const allowed = (process.env.AI_ALLOWED_EMAILS ?? "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
  // Fail closed: with no allow-list set, nobody can spend the AI quota.
  if (!allowed.includes(who.email)) return { ok: false, error: "This AI is private to its owner.", status: 403 };
  return { ok: true, uid: who.uid, email: who.email };
}
