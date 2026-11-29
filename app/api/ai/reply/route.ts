import { NextResponse } from "next/server";
import { aiConfig, complete } from "@/lib/ai/llm";
import { replyTask } from "@/lib/ai/tasks";
import { rateLimited } from "@/lib/ai/limit";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (!aiConfig()) return NextResponse.json({ error: "AI not configured" }, { status: 503 });
  if (rateLimited(req)) return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  const b = (await req.json().catch(() => null)) as { from?: string; subject?: string; text?: string; candidates?: { id: string; institution: string }[] } | null;
  if (!b?.text) return NextResponse.json({ error: "No email" }, { status: 400 });
  try {
    return NextResponse.json(await replyTask(complete, { from: b.from, subject: b.subject, text: b.text, candidates: b.candidates ?? [] }));
  } catch (e) {
    return NextResponse.json({ error: String(e).slice(0, 300) }, { status: 502 });
  }
}
