import { NextRequest, NextResponse } from "next/server";
import { verifyIdToken } from "@/lib/ai/verify";

/**
 * Every /api/ai/* call (except the on/off status check) must come from a signed-in account,
 * and is rate limited, so nobody else can spend the AI quota through this site.
 */
const calls = new Map<string, number[]>();

export async function middleware(req: NextRequest) {
  if (req.nextUrl.pathname === "/api/ai/status") return NextResponse.next();
  if (req.method === "GET" || req.method === "HEAD" || req.method === "OPTIONS") return NextResponse.next(); // on/off checks only, no AI is called
  const v = await verifyIdToken(req.headers.get("authorization"));
  if (!v.ok) return NextResponse.json({ error: v.error }, { status: v.status });
  const now = Date.now();
  const recent = (calls.get(v.uid) ?? []).filter((t) => now - t < 10 * 60_000);
  if (recent.length >= 80) return NextResponse.json({ error: "Slow down a little: too many AI requests in a short time." }, { status: 429 });
  calls.set(v.uid, [...recent, now]);
  if (calls.size > 500) calls.clear();
  return NextResponse.next();
}

export const config = { matcher: ["/api/ai/:path*"] };
