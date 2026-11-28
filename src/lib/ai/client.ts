import { auth } from "@/lib/firebase/config";

async function authHeader(): Promise<Record<string, string>> {
  const token = await auth?.currentUser?.getIdToken().catch(() => undefined);
  return token ? { Authorization: `Bearer ${token}` } : {};
}

/** fetch() for our own /api/ai routes: adds the signed-in user's token. Same return value as fetch. */
export async function aiFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  for (const [k, v] of Object.entries(await authHeader())) headers.set(k, v);
  return fetch(input, { ...init, headers });
}

/** Calls one of our own /api/ai routes. Throws a readable message on failure. */
export async function aiPost<T>(path: string, body: unknown): Promise<T> {
  if (!auth?.currentUser) throw new Error("Sign in with Google first. The AI only works for a signed-in account.");
  const res = await aiFetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const raw = await res.text();
  let data: { error?: string } & Record<string, unknown> = {};
  try {
    data = JSON.parse(raw);
  } catch {
    /* not JSON */
  }
  if (!res.ok) throw new Error(data.error || (res.status === 413 ? "That's too much to send at once." : `The AI returned an error (${res.status}).`));
  return data as T;
}
