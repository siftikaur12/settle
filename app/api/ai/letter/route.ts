import { NextResponse } from "next/server";
import { aiConfig, complete } from "@/lib/ai/llm";
import { letterTask } from "@/lib/ai/tasks";
import { rateLimited } from "@/lib/ai/limit";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (!aiConfig()) return NextResponse.json({ error: "AI not configured" }, { status: 503 });
  if (rateLimited(req)) return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  const b = await req.json().catch(() => null);
  if (!b?.asset) return NextResponse.json({ error: "No asset" }, { status: 400 });
  try {
    return NextResponse.json({ body: await letterTask(complete, b) });
  } catch (e) {
    return NextResponse.json({ error: String(e).slice(0, 300) }, { status: 502 });
  }
}
