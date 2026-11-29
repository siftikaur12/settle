import { NextResponse } from "next/server";
import { aiConfig, complete, parseJson } from "@/lib/ai/llm";
import { toExtraction } from "@/lib/ai/guards";
import { rateLimited } from "@/lib/ai/limit";

export const dynamic = "force-dynamic";

const SYSTEM = `You are the document-reading component of Settle, a UK probate assistant for executors.
You receive the text of ONE document belonging to a deceased person's estate, as numbered lines.
Identify assets, liabilities and leads that matter for UK inheritance tax and estate administration.

Rules:
- Cite the 0-based line number where each value appears. Only report a value that is written on that exact line. Never calculate, sum or estimate values; if no value is printed, use null.
- kind: "asset" (something the estate owns), "liability" (a debt owed at death, e.g. final bills, funeral invoice, care fees, council tax) or "lead" (evidence of something that needs investigating, e.g. a regular payment to an insurer or pension provider).
- category for assets/leads: one of bank, savings, life_policy, pension, property, other. Shares and investment funds are "savings".
- liabilityType for liabilities: funeral, utility, council_tax, care, other.
- For life policies, say in detail whether it is written in trust if stated (in trust → outside the estate).
- Be conservative: if unsure, prefer a lead with value null.
- nameMatch: true if the document names the deceased (surname match is enough), false if it clearly names someone else, null if no name.

Return JSON: {"institution": string|null, "docType": string, "nameMatch": boolean|null, "references": string[], "findings": [{"kind","category","liabilityType","institution","label","value","line","detail"}]}`;

export async function POST(req: Request) {
  const cfg = aiConfig();
  if (!cfg) return NextResponse.json({ error: "AI not configured" }, { status: 503 });
  if (rateLimited(req)) return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  const body = (await req.json().catch(() => null)) as { lines?: string[]; fileName?: string; deceasedName?: string } | null;
  const lines = (body?.lines ?? []).slice(0, 400).map((l) => String(l).slice(0, 300));
  if (!lines.length) return NextResponse.json({ error: "No text" }, { status: 400 });
  const prompt = `Deceased: ${body?.deceasedName ?? "unknown"}\nFile: ${body?.fileName ?? "document"}\n\n${lines.map((l, i) => `${i}: ${l}`).join("\n")}`;
  try {
    const raw = parseJson<Record<string, unknown>>(await complete(SYSTEM, [{ role: "user", content: prompt }], { json: true, maxTokens: 2000 }));
    return NextResponse.json({ extraction: toExtraction(raw, lines, `${cfg.provider}:${cfg.model}`) });
  } catch (e) {
    return NextResponse.json({ error: String(e).slice(0, 300) }, { status: 502 });
  }
}
