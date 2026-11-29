import { NextResponse } from "next/server";
import { aiConfig, complete } from "@/lib/ai/llm";
import { chatTask, type ChatMessage } from "@/lib/ai/tasks";
import { rateLimited } from "@/lib/ai/limit";
import type { TaxInput } from "@/lib/taxEngine";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (!aiConfig()) return NextResponse.json({ error: "AI not configured" }, { status: 503 });
  if (rateLimited(req, 40)) return NextResponse.json({ error: "Too many requests — try again in a few minutes" }, { status: 429 });
  const b = (await req.json().catch(() => null)) as { messages?: ChatMessage[]; context?: { estate?: unknown; taxInput?: TaxInput } } | null;
  if (!b?.context?.taxInput || !Array.isArray(b.messages)) return NextResponse.json({ error: "Bad request" }, { status: 400 });
  try {
    return NextResponse.json(await chatTask(complete, { messages: b.messages, context: { estate: b.context.estate, taxInput: b.context.taxInput } }));
  } catch (e) {
    return NextResponse.json({ error: String(e).slice(0, 300) }, { status: 502 });
  }
}
