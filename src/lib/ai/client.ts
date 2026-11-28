import { auth } from "@/lib/firebase/config";

/** Calls one of our own /api/ai routes with the signed-in user's token. Throws a readable message on failure. */
export async function aiPost<T>(path: string, body: unknown): Promise<T> {
  const token = await auth?.currentUser?.getIdToken();
  if (!token) throw new Error("Sign in with Google first. The AI only works for a signed-in account.");
  const res = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });
  const raw = await res.text();
  let data: { error?: string } & Record<string, unknown> = {};
  try {
    data = JSON.parse(raw);
  } catch {
    /* not JSON */
  }
  if (!res.ok) throw new Error(data.error || (res.status === 413 ? "That's too much text to send at once." : `The AI returned an error (${res.status}).`));
  return data as T;
}
