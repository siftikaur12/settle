import "server-only";

export type Provider = "gemini" | "anthropic" | "openai";

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

const DEFAULT_MODEL: Record<Provider, string> = {
  gemini: "gemini-2.5-flash",
  anthropic: "claude-sonnet-4-5",
  openai: "gpt-4.1-mini",
};

const KEY_ENV: Record<Provider, string> = { gemini: "GEMINI_API_KEY", anthropic: "ANTHROPIC_API_KEY", openai: "OPENAI_API_KEY" };

function detect(key: string): Provider | null {
  if (key.startsWith("AIza")) return "gemini";
  if (key.startsWith("sk-ant-")) return "anthropic";
  if (key.startsWith("sk-")) return "openai";
  return null;
}

export function aiConfig(): { provider: Provider; model: string; key: string } | null {
  const generic = process.env.AI_API_KEY?.trim();
  if (generic) {
    const p = (process.env.AI_PROVIDER as Provider | undefined) ?? detect(generic);
    if (p) return { provider: p, model: process.env.AI_MODEL || DEFAULT_MODEL[p], key: generic };
  }
  const forced = process.env.AI_PROVIDER as Provider | undefined;
  const order: Provider[] = forced ? [forced] : ["gemini", "anthropic", "openai"];
  for (const p of order) {
    const key = process.env[KEY_ENV[p]];
    if (key) return { provider: p, model: process.env.AI_MODEL || DEFAULT_MODEL[p], key };
  }
  return null;
}

export async function complete(system: string, messages: ChatMessage[], opts: { json?: boolean; maxTokens?: number } = {}): Promise<string> {
  const cfg = aiConfig();
  if (!cfg) throw new Error("AI is not configured");
  const maxTokens = opts.maxTokens ?? 1500;
  const signal = AbortSignal.timeout(30_000);

  if (cfg.provider === "gemini") {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${cfg.model}:generateContent`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": cfg.key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: messages.map((m) => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }] })),
        generationConfig: { temperature: 0, maxOutputTokens: maxTokens, ...(opts.json ? { responseMimeType: "application/json" } : {}) },
      }),
      signal,
    });
    if (!r.ok) throw new Error(`Gemini ${r.status}: ${(await r.text()).slice(0, 300)}`);
    const d = await r.json();
    return (d.candidates?.[0]?.content?.parts ?? []).map((p: { text?: string }) => p.text ?? "").join("");
  }

  if (cfg.provider === "anthropic") {
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": cfg.key, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({ model: cfg.model, max_tokens: maxTokens, temperature: 0, system: opts.json ? `${system}\n\nRespond with a single JSON object only.` : system, messages }),
      signal,
    });
    if (!r.ok) throw new Error(`Anthropic ${r.status}: ${(await r.text()).slice(0, 300)}`);
    const d = await r.json();
    return (d.content ?? []).map((c: { text?: string }) => c.text ?? "").join("");
  }

  const r = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${cfg.key}` },
    body: JSON.stringify({
      model: cfg.model,
      temperature: 0,
      max_tokens: maxTokens,
      messages: [{ role: "system", content: system }, ...messages],
      ...(opts.json ? { response_format: { type: "json_object" } } : {}),
    }),
    signal,
  });
  if (!r.ok) throw new Error(`OpenAI ${r.status}: ${(await r.text()).slice(0, 300)}`);
  const d = await r.json();
  return d.choices?.[0]?.message?.content ?? "";
}

export function parseJson<T>(text: string): T {
  const cleaned = text.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/i, "").trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  return JSON.parse(start >= 0 ? cleaned.slice(start, end + 1) : cleaned) as T;
}
