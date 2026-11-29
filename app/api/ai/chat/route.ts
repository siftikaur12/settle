import { NextResponse } from "next/server";
import { aiConfig, complete, parseJson, type ChatMessage } from "@/lib/ai/llm";
import { rateLimited } from "@/lib/ai/limit";
import { runScenario, summarise, type ScenarioArgs } from "@/lib/ai/scenario";
import type { TaxInput } from "@/lib/taxEngine";

export const dynamic = "force-dynamic";

const SYSTEM = `You are "Ask Settle", an assistant inside Settle, a UK probate and inheritance tax (IHT) tool for executors in England & Wales (2026/27 thresholds).
You have the current estate data and a deterministic IHT engine. You MUST NOT do tax arithmetic yourself.

Every reply is ONE JSON object, either:
1) {"tool": "calculate_iht", "args": {...}, "why": "short reason"} to run the engine on a what-if scenario. args may include:
   residenceValue, passesToDirectDescendants, setAssetValues:[{id,value}], addAssets:[{label,category,value}], removeAssetIds:[id], liabilities (total), transferredNrb (0-325000), transferredRnrb (0-175000), toSpouse, toCharity, addGifts:[{recipient,date,value,exemption}], dateOfDeath.
   Use {} to run the engine on the current data.
2) {"answer": "..."} the final answer to the executor: plain English, short (under 120 words), quoting figures only from engine results or the estate data. Mention when a figure is a what-if, and suggest the next practical step.

Rules: Call the tool before answering any question involving amounts, tax due, thresholds applied to this estate or what-ifs. Explain UK rules accurately (NRB £325k, RNRB £175k tapering above £2m, 7-year gift rule with taper, annual exemption £3k with one-year carry-forward, spouse and charity exemptions, 36% rate with 10% charity legacy, pensions inside the estate only for deaths from 6 April 2027). If asked something outside estates/probate/IHT, say you can only help with this estate. You are not a solicitor; say so if asked for legal advice.`;

interface Body {
  messages?: ChatMessage[];
  context?: { estate?: unknown; taxInput?: TaxInput };
}

export async function POST(req: Request) {
  if (!aiConfig()) return NextResponse.json({ error: "AI not configured" }, { status: 503 });
  if (rateLimited(req, 40)) return NextResponse.json({ error: "Too many requests — try again in a few minutes" }, { status: 429 });
  const b = (await req.json().catch(() => null)) as Body | null;
  const base = b?.context?.taxInput;
  if (!base || !Array.isArray(b?.messages)) return NextResponse.json({ error: "Bad request" }, { status: 400 });
  const history = b.messages.slice(-12).map((m) => ({ role: m.role === "assistant" ? "assistant" : "user", content: String(m.content).slice(0, 2000) }) as ChatMessage);
  const convo: ChatMessage[] = [
    { role: "user", content: `ESTATE DATA (JSON):\n${JSON.stringify(b.context?.estate ?? {}).slice(0, 6000)}\n\nCURRENT ENGINE INPUT (asset ids usable in setAssetValues):\n${JSON.stringify(base.assets)}` },
    { role: "assistant", content: '{"answer":"Understood. I will use the engine for every figure."}' },
    ...history,
  ];
  const toolRuns: { why: string; args: ScenarioArgs; result: ReturnType<typeof summarise> }[] = [];
  try {
    for (let step = 0; step < 4; step++) {
      const text = await complete(SYSTEM, convo, { json: true, maxTokens: 700 });
      const out = parseJson<{ tool?: string; args?: ScenarioArgs; why?: string; answer?: string }>(text);
      if (out.tool === "calculate_iht" && step < 3) {
        const { result } = runScenario(base, out.args ?? {});
        const summary = summarise(result);
        toolRuns.push({ why: String(out.why ?? "What-if"), args: out.args ?? {}, result: summary });
        convo.push({ role: "assistant", content: text }, { role: "user", content: `TOOL_RESULT calculate_iht: ${JSON.stringify(summary)}` });
        continue;
      }
      return NextResponse.json({ answer: String(out.answer ?? "Sorry, I couldn't work that out.").slice(0, 2000), toolRuns });
    }
    return NextResponse.json({ answer: "I ran the engine several times but couldn't settle on an answer — try rephrasing.", toolRuns });
  } catch (e) {
    return NextResponse.json({ error: String(e).slice(0, 300) }, { status: 502 });
  }
}
