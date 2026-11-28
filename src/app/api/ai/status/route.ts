import { NextResponse } from "next/server";
import { LLM_MODEL, llmConfigured } from "@/lib/ai/llm";

/** Says whether the AI key is set on the server. Never reveals the key or calls the provider. */
export async function GET() {
  const configured = llmConfigured();
  return NextResponse.json({
    configured,
    model: LLM_MODEL,
    message: configured
      ? "AI is switched on."
      : "AI key missing. Locally: add LLM_API_KEY to .env.local and restart. On Vercel: Project Settings > Environment Variables > add LLM_API_KEY, then Redeploy.",
  });
}
