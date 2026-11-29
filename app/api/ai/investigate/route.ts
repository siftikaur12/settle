import { NextResponse } from "next/server";
import { aiConfig, complete } from "@/lib/ai/llm";
import { investigateTask, type InvestigationDoc } from "@/lib/ai/tasks";
import { rateLimited } from "@/lib/ai/limit";

export const dynamic = "force-dynamic";

const g = globalThis as unknown as { __settleInvestigations?: Map<string, unknown> };
const cache = (g.__settleInvestigations ??= new Map<string, unknown>());

export async function POST(req: Request) {
  const cfg = aiConfig();
  if (!cfg) return NextResponse.json({ error: "AI not configured" }, { status: 503 });
  const b = (await req.json().catch(() => null)) as { deceased?: { name: string; dateOfDeath: string }; documents?: InvestigationDoc[] } | null;
  if (!b?.documents?.length) return NextResponse.json({ error: "No documents" }, { status: 400 });
  const key = JSON.stringify([cfg.model, b.deceased, b.documents]);
  if (cache.has(key)) return NextResponse.json({ ...(cache.get(key) as object), cached: true });
  if (rateLimited(req, 20)) return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  try {
    const out = await investigateTask(complete, { deceased: b.deceased, documents: b.documents }, `${cfg.provider}:${cfg.model}`);
    if (out.steps.length) cache.set(key, out);
    return NextResponse.json(out);
  } catch (e) {
    return NextResponse.json({ error: String(e).slice(0, 300) }, { status: 502 });
  }
}
