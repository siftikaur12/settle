"use client";

import { chatTask, extractTask, investigateTask, letterTask, replyTask, type ChatMessage, type InvestigationDoc } from "@/lib/ai/tasks";
import type { TaxInput } from "@/lib/taxEngine";
import { localComplete, localStatus } from "./localAi";

export type AiMode = "server" | "local" | "none";

const post = async (url: string, body: unknown) => {
  const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const d = await r.json().catch(() => null);
  if (!r.ok || !d || d.error) throw new Error(d?.error ?? String(r.status));
  return d;
};

const withTimeout = <T,>(p: Promise<T>, ms: number) => Promise.race([p, new Promise<T>((_, rej) => setTimeout(() => rej(new Error("on-device model too slow on this device")), ms))]);

const localModel = () => `on-device:${localStatus().model ?? "model"}`;

/** Every AI call goes to the server key if configured, otherwise to the in-browser model. */
export const aiClient = {
  extract: (mode: AiMode, input: { lines: string[]; fileName: string; deceasedName: string }) =>
    mode === "server" ? post("/api/ai/extract", input).then((d) => d.extraction) : extractTask(localComplete, input, localModel()),
  reply: (mode: AiMode, input: { from: string; subject: string; text: string; candidates: { id: string; institution: string }[] }) =>
    mode === "server" ? post("/api/ai/reply", input) : replyTask(localComplete, input),
  letter: (mode: AiMode, input: unknown) => (mode === "server" ? post("/api/ai/letter", input).then((d) => d.body as string[]) : letterTask(localComplete, input)),
  investigate: (mode: AiMode, input: { deceased: { name: string; dateOfDeath: string }; documents: InvestigationDoc[] }) =>
    mode === "server" ? post("/api/ai/investigate", input) : withTimeout(investigateTask(localComplete, input, localModel(), 1200), 120_000),
  chat: (mode: AiMode, input: { messages: ChatMessage[]; context: { estate?: unknown; taxInput: TaxInput } }) =>
    mode === "server" ? post("/api/ai/chat", input) : withTimeout(chatTask(localComplete, input, true), 180_000),
};
