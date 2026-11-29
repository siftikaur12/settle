import { NextResponse } from "next/server";
import { aiConfig, complete } from "@/lib/ai/llm";
import { extractTask } from "@/lib/ai/tasks";
import { rateLimited } from "@/lib/ai/limit";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const cfg = aiConfig();
  if (!cfg) return NextResponse.json({ error: "AI not configured" }, { status: 503 });
  if (rateLimited(req)) return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  const body = (await req.json().catch(() => null)) as { lines?: string[]; fileName?: string; deceasedName?: string } | null;
  if (!body?.lines?.length) return NextResponse.json({ error: "No text" }, { status: 400 });
  try {
    return NextResponse.json({ extraction: await extractTask(complete, { lines: body.lines, fileName: body.fileName, deceasedName: body.deceasedName }, `${cfg.provider}:${cfg.model}`) });
  } catch (e) {
    return NextResponse.json({ error: String(e).slice(0, 300) }, { status: 502 });
  }
}
