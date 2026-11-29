/// <reference lib="webworker" />
import { pipeline as rawPipeline } from "@huggingface/transformers";

type Gen = (msgs: unknown[], opts: object) => Promise<unknown>;
const pipeline = rawPipeline as unknown as (task: string, model: string, opts: object) => Promise<Gen>;

let gen: Gen | null = null;

self.onmessage = async (e: MessageEvent) => {
  const m = e.data;
  try {
    if (m.type === "load") {
      const files = new Map<string, number>();
      gen = await pipeline("text-generation", m.model, {
        device: m.device,
        dtype: m.dtype,
        ...(m.externalData ? { use_external_data_format: true } : {}),
        progress_callback: (p: { status: string; file?: string; progress?: number }) => {
          if (p.status === "progress" && p.file) {
            files.set(p.file, p.progress ?? 0);
            const vals = [...files.values()];
            self.postMessage({ type: "progress", progress: Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) });
          }
        },
      });
      self.postMessage({ type: "ready" });
    } else if (m.type === "generate") {
      if (!gen) throw new Error("Model not loaded");
      const out = (await gen(m.messages, { max_new_tokens: m.maxTokens, do_sample: false })) as unknown as { generated_text: { content: string }[] }[];
      self.postMessage({ type: "result", id: m.id, text: out[0].generated_text.at(-1)?.content ?? "" });
    }
  } catch (err) {
    self.postMessage({ type: m.type === "load" ? "loadError" : "error", id: m.id, error: String(err).slice(0, 300) });
  }
};
