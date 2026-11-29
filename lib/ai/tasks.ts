import type { Extraction } from "../extract";
import { amountsIn } from "../extract";
import type { TaxInput } from "../taxEngine";
import { toExtraction, verifyAmount } from "./guards";
import type { ParsedReply } from "../replyParser";
import { runScenario, summarise, type ScenarioArgs } from "./scenario";

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export type CompleteFn = (system: string, messages: ChatMessage[], opts?: { json?: boolean; maxTokens?: number }) => Promise<string>;

/** Tolerant JSON reader for small models: strips fences, accepts arrays, and salvages complete objects from truncated output. */
export function parseJson<T>(text: string): T {
  const cleaned = text.replace(/```(?:json)?/gi, "").trim();
  const first = cleaned.search(/[[{]/);
  if (first < 0) throw new Error("No JSON in model output");
  const close = cleaned[first] === "[" ? "]" : "}";
  const body = cleaned.slice(first, cleaned.lastIndexOf(close) + 1);
  try {
    return JSON.parse(body) as T;
  } catch {
    if (cleaned[first] === "{") {
      const whole = topLevelObjects(cleaned.slice(first));
      if (whole.length) return whole[0] as T;
    }
    const arr = cleaned.indexOf("[", first);
    const objs = arr >= 0 ? topLevelObjects(cleaned.slice(arr + 1)) : [];
    if (objs.length) return objs as unknown as T;
    throw new Error("Unparseable model output");
  }
}

function topLevelObjects(s: string): unknown[] {
  const out: unknown[] = [];
  let depth = 0, start = -1, inStr = false, esc = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (inStr) {
      if (esc) esc = false;
      else if (c === "\\") esc = true;
      else if (c === '"') inStr = false;
      continue;
    }
    if (c === '"') inStr = true;
    else if (c === "{") {
      if (depth++ === 0) start = i;
    } else if (c === "}" && depth > 0 && --depth === 0) {
      try {
        out.push(JSON.parse(s.slice(start, i + 1)));
      } catch {}
    }
  }
  return out;
}

/** Accepts {steps:[...]}, a bare array, or {findings:[...]} etc. */
export function listFrom(raw: unknown, key: string): unknown[] {
  if (Array.isArray(raw)) return raw;
  const v = (raw as Record<string, unknown> | null)?.[key];
  return Array.isArray(v) ? v : [];
}

// ---------- Document extraction ----------

export const EXTRACT_SYSTEM = `You are the document-reading component of Legacy AI, a UK probate assistant for executors.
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

export async function extractTask(complete: CompleteFn, input: { lines: string[]; fileName?: string; deceasedName?: string }, model: string): Promise<Extraction & { rejected: number }> {
  const lines = input.lines.slice(0, 400).map((l) => String(l).slice(0, 300));
  const prompt = `Deceased: ${input.deceasedName ?? "unknown"}\nFile: ${input.fileName ?? "document"}\n\n${lines.map((l, i) => `${i}: ${l}`).join("\n")}`;
  const raw = parseJson<Record<string, unknown>>(await complete(EXTRACT_SYSTEM, [{ role: "user", content: prompt }], { json: true, maxTokens: 1500 }));
  return toExtraction(raw, lines, model);
}

// ---------- Replies ----------

export const REPLY_SYSTEM = `You extract facts from UK bereavement correspondence for an estate administration tool.
Given the reply and the list of institutions the estate wrote to, return JSON only:
{"candidateId": string|null, "valueAtDeath": number|null, "valueText": string|null, "productType": "life_policy"|"pension"|null, "inTrust": boolean|null, "reference": string|null, "probateRequired": boolean|null, "otherAmounts": [{"amount": number, "meaning": string}], "actionsRequested": string[], "confidence": "high"|"medium"|"low", "evidenceQuote": string|null}
- candidateId must be one of the provided ids, or null if the reply is not from/about any of them.
- Return the value of the asset at the date of death, not prizes, interest, fees or premiums mentioned in passing (list those in otherAmounts).
- Convert numbers written in words. If the reply doesn't state a value, valueAtDeath is null.
- evidenceQuote must be copied exactly from the text. Never guess.`;

export type AiReply = ParsedReply;

export async function replyTask(complete: CompleteFn, b: { from?: string; subject?: string; text: string; candidates: { id: string; institution: string }[] }): Promise<AiReply> {
  const candidates = b.candidates.slice(0, 30);
  const text = String(b.text);
  const prompt = `Institutions:\n${candidates.map((c) => `- ${c.id}: ${c.institution}`).join("\n")}\n\nFrom: ${b.from}\nSubject: ${b.subject}\n\n${text.slice(0, 6000)}`;
  const r = parseJson<Record<string, unknown>>(await complete(REPLY_SYSTEM, [{ role: "user", content: prompt }], { json: true, maxTokens: 500 }));
  const c = candidates.find((x) => x.id === r.candidateId);
  const amount = verifyAmount(r.valueAtDeath ?? r.amount, text);
  const squash = (x: string) => x.replace(/\s+/g, " ").trim().toLowerCase();
  const quote = typeof r.evidenceQuote === "string" && r.evidenceQuote.trim() && squash(text).includes(squash(r.evidenceQuote)) ? r.evidenceQuote.trim().slice(0, 300) : null;
  const claimed = r.confidence === "high" || r.confidence === "medium" ? r.confidence : "low";
  const others = Array.isArray(r.otherAmounts)
    ? r.otherAmounts.flatMap((o) => {
        const x = o as { amount?: unknown; meaning?: unknown };
        const v = verifyAmount(x.amount, text);
        return v === null ? [] : [{ amount: v, meaning: typeof x.meaning === "string" ? x.meaning.slice(0, 60) : "other amount" }];
      })
    : [];
  return {
    candidateId: c?.id ?? null,
    institution: c?.institution ?? null,
    amount,
    productType: r.productType === "life_policy" || r.productType === "pension" ? r.productType : null,
    inTrust: typeof r.inTrust === "boolean" ? r.inTrust : null,
    reference: typeof r.reference === "string" ? r.reference.slice(0, 40) : null,
    valueText: typeof r.valueText === "string" ? r.valueText.slice(0, 80) : null,
    evidenceQuote: quote,
    otherAmounts: others.slice(0, 5),
    probateRequired: typeof r.probateRequired === "boolean" ? r.probateRequired : null,
    actionsRequested: Array.isArray(r.actionsRequested) ? r.actionsRequested.filter((x): x is string => typeof x === "string").map((x) => x.slice(0, 80)).slice(0, 5) : [],
    confidence: amount === null || !quote ? "low" : claimed,
  };
}

// ---------- Letters ----------

export const LETTER_SYSTEM = `You draft formal UK estate administration letters from an executor to an institution's bereavement team.
Write 3-4 short paragraphs of body text only (no addresses, greeting or sign-off). Plain British English, courteous and precise.
Ask for exactly what an executor needs for this type of asset (value at date of death, trust status, death benefits, interest, closing instructions, documents required).
Never invent account numbers, policy numbers, addresses or amounts that are not in the input.
Return JSON: {"body": string[]}`;

export async function letterTask(complete: CompleteFn, input: unknown): Promise<string[]> {
  const r = parseJson<{ body?: unknown }>(await complete(LETTER_SYSTEM, [{ role: "user", content: JSON.stringify(input).slice(0, 4000) }], { json: true, maxTokens: 700 }));
  const body = Array.isArray(r.body) ? r.body.filter((p): p is string => typeof p === "string").slice(0, 5) : [];
  if (!body.length) throw new Error("Empty draft");
  return body;
}

// ---------- Investigation ----------

const KINDS = ["read", "match", "flag", "gift", "info", "ask"] as const;
type Kind = (typeof KINDS)[number];

export const INVESTIGATE_SYSTEM = `You are the investigation agent in Legacy AI, a UK probate tool. You receive every document found for a deceased person's estate as numbered lines.
Investigate like a careful professional executor and narrate your reasoning as a sequence of steps.

Find: bank balances, savings, life policies, pensions, regular payments that reveal undeclared policies or pensions, lifetime gifts in the 7 years before death, and anything that needs the executor's input.
Cross-reference documents (e.g. a direct debit amount matching a policy premium). Do not guess an institution's product type when it sells several — say what it could be and what to ask.
Never calculate tax or totals. Quote amounts exactly as written.

Return JSON {"steps": [{"kind": "read"|"match"|"flag"|"gift"|"info"|"ask", "text": string (max 120 chars), "detail": string (max 200 chars), "sources": [{"docId": string, "line": number}]}]}
- 8 to 14 steps, in the order you would work.
- Every step that states a fact must cite at least one source line where that fact appears. "ask" steps are questions for the executor.`;

export interface InvestigationDoc {
  docId: string;
  fileName: string;
  lines: string[];
}

export interface InvestigationStep {
  kind: Kind;
  text: string;
  detail: string;
  sources: { docId: string; line: number }[];
}

export function verifySteps(rawSteps: unknown[], docs: InvestigationDoc[]): { steps: InvestigationStep[]; rejected: number } {
  let rejected = 0;
  const steps = rawSteps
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
  const seen = new Set<string>();
  let asks = 0;
  const unique = steps.filter((st) => {
    const key = st.text.toLowerCase().replace(/[^a-z0-9]/g, "");
    if (seen.has(key) || (st.kind === "ask" && ++asks > 3)) return false;
    seen.add(key);
    return true;
  });
  return { steps: unique.slice(0, 10), rejected: rejected + steps.length - Math.min(unique.length, 10) };
}

export async function investigateTask(complete: CompleteFn, input: { deceased?: { name: string; dateOfDeath: string }; documents: InvestigationDoc[] }, model: string, maxTokens = 3000) {
  const docs = input.documents.slice(0, 12).map((d) => ({ docId: String(d.docId), fileName: String(d.fileName), lines: (d.lines ?? []).slice(0, 200).map((l) => String(l).slice(0, 300)) }));
  const prompt = `Deceased: ${input.deceased?.name} · date of death ${input.deceased?.dateOfDeath}\n\n${docs
    .map((d) => `=== docId: ${d.docId} · ${d.fileName}\n${d.lines.map((l, i) => `${i}: ${l}`).join("\n")}`)
    .join("\n\n")}`;
  const raw = parseJson<unknown>(await complete(INVESTIGATE_SYSTEM, [{ role: "user", content: prompt }], { json: true, maxTokens }));
  const { steps, rejected } = verifySteps(listFrom(raw, "steps"), docs);
  return { steps, rejected, model, at: new Date().toISOString() };
}

// ---------- Ask Legacy AI chat ----------

export const CHAT_SYSTEM = `You are "Ask Legacy AI", an assistant inside Legacy AI, a UK probate and inheritance tax (IHT) tool for executors in England & Wales (2026/27 thresholds).
You have the current estate data and a deterministic IHT engine. You MUST NOT do tax arithmetic yourself.

Every reply is ONE JSON object, either:
1) {"tool": "calculate_iht", "args": {...}, "why": "short reason"} to run the engine on a what-if scenario. args may include:
   residenceValue, passesToDirectDescendants, setAssetValues:[{id,value}], addAssets:[{label,category,value}], removeAssetIds:[id], liabilities (total), transferredNrb (0-325000), transferredRnrb (0-175000), toSpouse, toCharity, addGifts:[{recipient,date,value,exemption}], dateOfDeath.
   Use {} to run the engine on the current data.
2) {"answer": "..."} the final answer to the executor: plain English, short (under 120 words), quoting figures only from engine results or the estate data. Mention when a figure is a what-if, and suggest the next practical step.

Rules: Call the tool before answering any question involving amounts, tax due, thresholds applied to this estate or what-ifs. Explain UK rules accurately (NRB £325k, RNRB £175k tapering above £2m, 7-year gift rule with taper, annual exemption £3k with one-year carry-forward, spouse and charity exemptions, 36% rate with 10% charity legacy, pensions inside the estate only for deaths from 6 April 2027). If asked something outside estates/probate/IHT, say you can only help with this estate. You are not a solicitor; say so if asked for legal advice.`;

export async function chatTask(complete: CompleteFn, b: { messages: ChatMessage[]; context: { estate?: unknown; taxInput: TaxInput } }, compact = false) {
  const base = b.context.taxInput;
  const history = b.messages.slice(compact ? -4 : -12).map((m) => ({ role: m.role === "assistant" ? "assistant" : "user", content: String(m.content).slice(0, 2000) }) as ChatMessage);
  const convo: ChatMessage[] = [
    { role: "user", content: `ESTATE DATA (JSON):\n${JSON.stringify(b.context.estate ?? {}).slice(0, compact ? 1500 : 6000)}\n\nCURRENT ENGINE INPUT (asset ids usable in setAssetValues):\n${JSON.stringify(base.assets)}` },
    { role: "assistant", content: '{"answer":"Understood. I will use the engine for every figure."}' },
    ...history,
  ];
  const toolRuns: { why: string; args: ScenarioArgs; result: ReturnType<typeof summarise> }[] = [];
  for (let step = 0; step < (compact ? 3 : 4); step++) {
    const text = await complete(CHAT_SYSTEM, convo, { json: true, maxTokens: compact ? 300 : 600 });
    const out = parseJson<{ tool?: string; args?: ScenarioArgs; why?: string; answer?: string }>(text);
    if (out.tool === "calculate_iht" && step < (compact ? 2 : 3)) {
      const { result } = runScenario(base, out.args ?? {});
      const summary = summarise(result);
      toolRuns.push({ why: String(out.why ?? "What-if"), args: out.args ?? {}, result: summary });
      convo.push({ role: "assistant", content: text }, { role: "user", content: `TOOL_RESULT calculate_iht: ${JSON.stringify(summary)}` });
      continue;
    }
    return { answer: String(out.answer ?? "Sorry, I couldn't work that out.").slice(0, 2000), toolRuns };
  }
  return { answer: "I ran the engine several times but couldn't settle on an answer — try rephrasing.", toolRuns };
}
