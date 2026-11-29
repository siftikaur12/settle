import { NextResponse } from "next/server";
import { aiConfig, complete, parseJson } from "@/lib/ai/llm";
import { rateLimited } from "@/lib/ai/limit";

export const dynamic = "force-dynamic";

const SYSTEM = `You draft formal UK estate administration letters from an executor to an institution's bereavement team.
Write 3-4 short paragraphs of body text only (no addresses, greeting or sign-off). Plain British English, courteous and precise.
Ask for exactly what an executor needs for this type of asset (value at date of death, trust status, death benefits, interest, closing instructions, documents required).
Never invent account numbers, policy numbers, addresses or amounts that are not in the input.
Return JSON: {"body": string[]}`;

export async function POST(req: Request) {
  if (!aiConfig()) return NextResponse.json({ error: "AI not configured" }, { status: 503 });
  if (rateLimited(req)) return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  const b = await req.json().catch(() => null);
  if (!b?.asset) return NextResponse.json({ error: "No asset" }, { status: 400 });
  try {
    const r = parseJson<{ body?: unknown }>(await complete(SYSTEM, [{ role: "user", content: JSON.stringify(b).slice(0, 4000) }], { json: true, maxTokens: 800 }));
    const body = Array.isArray(r.body) ? r.body.filter((p): p is string => typeof p === "string").slice(0, 5) : [];
    if (!body.length) throw new Error("Empty draft");
    return NextResponse.json({ body });
  } catch (e) {
    return NextResponse.json({ error: String(e).slice(0, 300) }, { status: 502 });
  }
}
