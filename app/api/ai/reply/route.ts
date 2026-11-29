import { NextResponse } from "next/server";
import { aiConfig, complete, parseJson } from "@/lib/ai/llm";
import { verifyAmount } from "@/lib/ai/guards";
import { rateLimited } from "@/lib/ai/limit";

export const dynamic = "force-dynamic";

const SYSTEM = `You read replies from banks, insurers and pension providers sent to a UK estate's inbox.
Given the email and the list of institutions the estate wrote to, return JSON:
{"candidateId": string|null, "amount": number|null, "productType": "life_policy"|"pension"|null, "inTrust": boolean|null, "reference": string|null}
- candidateId must be one of the provided ids, or null if the email is not from/about any of them.
- amount is the value or sum payable at the date of death exactly as written in the email (no arithmetic). null if none.
- inTrust: true if the policy is written in trust, false if explicitly not, else null.`;

export async function POST(req: Request) {
  if (!aiConfig()) return NextResponse.json({ error: "AI not configured" }, { status: 503 });
  if (rateLimited(req)) return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  const b = (await req.json().catch(() => null)) as { from?: string; subject?: string; text?: string; candidates?: { id: string; institution: string }[] } | null;
  if (!b?.text) return NextResponse.json({ error: "No email" }, { status: 400 });
  const candidates = (b.candidates ?? []).slice(0, 30);
  const prompt = `Institutions:\n${candidates.map((c) => `- ${c.id}: ${c.institution}`).join("\n")}\n\nFrom: ${b.from}\nSubject: ${b.subject}\n\n${String(b.text).slice(0, 6000)}`;
  try {
    const r = parseJson<Record<string, unknown>>(await complete(SYSTEM, [{ role: "user", content: prompt }], { json: true, maxTokens: 400 }));
    const c = candidates.find((x) => x.id === r.candidateId);
    return NextResponse.json({
      candidateId: c?.id ?? null,
      institution: c?.institution ?? null,
      amount: verifyAmount(r.amount, String(b.text)),
      productType: r.productType === "life_policy" || r.productType === "pension" ? r.productType : null,
      inTrust: typeof r.inTrust === "boolean" ? r.inTrust : null,
      reference: typeof r.reference === "string" ? r.reference.slice(0, 40) : null,
    });
  } catch (e) {
    return NextResponse.json({ error: String(e).slice(0, 300) }, { status: 502 });
  }
}
