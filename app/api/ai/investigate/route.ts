import { NextResponse } from "next/server";
import { aiConfig, complete, parseJson } from "@/lib/ai/llm";
import { rateLimited } from "@/lib/ai/limit";
import { amountsIn } from "@/lib/extract";

export const dynamic = "force-dynamic";

const KINDS = ["read", "match", "flag", "gift", "info", "ask"] as const;
type Kind = (typeof KINDS)[number];

const SYSTEM = `You are the investigation agent in Settle, a UK probate tool. You receive every document found for a deceased person's estate as numbered lines.
Investigate like a careful professional executor and narrate your reasoning as a sequence of steps.

Find: bank balances, savings, life policies, pensions, regular payments that reveal undeclared policies or pensions, lifetime gifts in the 7 years before death, and anything that needs the executor's input.
Cross-reference documents (e.g. a direct debit amount matching a policy premium). Do not guess an institution's product type when it sells several — say what it could be and what to ask.
Never calculate tax or totals. Quote amounts exactly as written.

Return JSON {"steps": [{"kind": "read"|"match"|"flag"|"gift"|"info"|"ask", "text": string (max 120 chars), "detail": string (max 200 chars), "sources": [{"docId": string, "line": number}]}]}
- 8 to 14 steps, in the order you would work.
- Every step that states a fact must cite at least one source line where that fact appears. "ask" steps are questions for the executor.`;

interface Doc {
  docId: string;
  fileName: string;
  lines: string[];
}

const g = globalThis as unknown as { __settleInvestigations?: Map<string, unknown> };
const cache = (g.__settleInvestigations ??= new Map<string, unknown>());

export async function POST(req: Request) {
  const cfg = aiConfig();
  if (!cfg) return NextResponse.json({ error: "AI not configured" }, { status: 503 });
  const b = (await req.json().catch(() => null)) as { deceased?: { name: string; dateOfDeath: string }; documents?: Doc[] } | null;
  const docs = (b?.documents ?? []).slice(0, 12).map((d) => ({ docId: String(d.docId), fileName: String(d.fileName), lines: (d.lines ?? []).slice(0, 200).map((l) => String(l).slice(0, 300)) }));
  if (!docs.length) return NextResponse.json({ error: "No documents" }, { status: 400 });
  const key = JSON.stringify([cfg.model, b?.deceased, docs]);
  if (cache.has(key)) return NextResponse.json({ ...(cache.get(key) as object), cached: true });
  if (rateLimited(req, 20)) return NextResponse.json({ error: "Too many requests" }, { status: 429 });

  const prompt = `Deceased: ${b?.deceased?.name} · date of death ${b?.deceased?.dateOfDeath}\n\n${docs
    .map((d) => `=== docId: ${d.docId} · ${d.fileName}\n${d.lines.map((l, i) => `${i}: ${l}`).join("\n")}`)
    .join("\n\n")}`;
  try {
    const raw = parseJson<{ steps?: unknown[] }>(await complete(SYSTEM, [{ role: "user", content: prompt }], { json: true, maxTokens: 3000 }));
    let rejected = 0;
    const steps = (raw.steps ?? [])
      .map((s) => s as Record<string, unknown>)
      .flatMap((s) => {
        const kind = KINDS.includes(s.kind as Kind) ? (s.kind as Kind) : "info";
        const sources = (Array.isArray(s.sources) ? s.sources : [])
          .map((x) => x as { docId?: string; line?: number })
          .filter((x) => {
            const d = docs.find((dd) => dd.docId === x.docId);
            return d && Number.isInteger(x.line) && x.line! >= 0 && x.line! < d.lines.length;
          })
          .map((x) => ({ docId: x.docId!, line: x.line! }));
        const text = String(s.text ?? "").slice(0, 160);
        const detail = String(s.detail ?? "").slice(0, 240);
        const cited = sources.map((x) => docs.find((d) => d.docId === x.docId)!.lines[x.line]).join("\n");
        const claimed = amountsIn(`${text} ${detail}`);
        const unsupported = claimed.some((a) => !amountsIn(cited).some((c) => Math.abs(c - a) < 0.005));
        if (!text || (kind !== "ask" && sources.length === 0) || unsupported) {
          rejected++;
          return [];
        }
        return [{ kind, text, detail, sources }];
      });
    const out = { steps, rejected, model: `${cfg.provider}:${cfg.model}`, at: new Date().toISOString() };
    if (steps.length) cache.set(key, out);
    return NextResponse.json(out);
  } catch (e) {
    return NextResponse.json({ error: String(e).slice(0, 300) }, { status: 502 });
  }
}
