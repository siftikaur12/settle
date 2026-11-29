"use client";

import type { CompleteFn } from "@/lib/ai/tasks";

export type LocalStatus = { state: "idle" | "loading" | "ready" | "error"; progress: number; model?: string; device?: "webgpu" | "wasm"; error?: string };

let worker: Worker | null = null;
let loading: Promise<void> | null = null;
let status: LocalStatus = { state: "idle", progress: 0 };
let nextId = 0;
const pending = new Map<number, { resolve: (s: string) => void; reject: (e: Error) => void }>();
const listeners = new Set<(s: LocalStatus) => void>();
const emit = (s: Partial<LocalStatus>) => {
  status = { ...status, ...s };
  listeners.forEach((l) => l(status));
};

export const localStatus = () => status;
export function onLocalStatus(fn: (s: LocalStatus) => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

/** Downloads (once, then browser-cached) and starts a small open model in a Web Worker. No server, no API key. */
export function loadLocalModel(large = false) {
  if (loading) return loading;
  loading = new Promise<void>((done) => {
    (async () => {
      const gpu = (navigator as Navigator & { gpu?: { requestAdapter: () => Promise<unknown> } }).gpu;
      const hasGpu = !!(gpu && (await gpu.requestAdapter().catch(() => null)));
      const device = hasGpu ? "webgpu" : "wasm";
      const model = !hasGpu ? "onnx-community/Qwen2.5-0.5B-Instruct" : large ? "onnx-community/Phi-3.5-mini-instruct-onnx-web" : "onnx-community/Qwen2.5-1.5B-Instruct";
      emit({ state: "loading", progress: 0, model: model.split("/")[1], device, error: undefined });
      worker = new Worker(new URL("./aiWorker.ts", import.meta.url), { type: "module" });
      worker.onmessage = (e: MessageEvent) => {
        const m = e.data;
        if (m.type === "progress") emit({ progress: m.progress });
        else if (m.type === "ready") {
          emit({ state: "ready", progress: 100 });
          done();
        } else if (m.type === "loadError") {
          emit({ state: "error", error: m.error });
          worker?.terminate();
          worker = null;
          loading = null;
          done();
        } else if (m.type === "result" || m.type === "error") {
          const p = pending.get(m.id);
          pending.delete(m.id);
          if (m.type === "result") p?.resolve(m.text);
          else p?.reject(new Error(m.error));
        }
      };
      worker.postMessage({ type: "load", model, device, dtype: hasGpu ? "q4f16" : "q4", externalData: hasGpu && large });
    })().catch((e) => {
      emit({ state: "error", error: String(e).slice(0, 200) });
      loading = null;
      done();
    });
  });
  return loading;
}

let queue: Promise<unknown> = Promise.resolve();

/** Requests are serialised: one generation at a time on the single model. */
export const localComplete: CompleteFn = (system, messages, opts) => {
  const run = queue.then(() => generate(system, messages, opts));
  queue = run.catch(() => undefined);
  return run;
};

const generate: CompleteFn = (system, messages, opts) =>
  new Promise((resolve, reject) => {
    if (!worker || status.state !== "ready") return reject(new Error("On-device model not loaded"));
    const id = ++nextId;
    pending.set(id, { resolve, reject });
    worker.postMessage({ type: "generate", id, messages: [{ role: "system", content: system }, ...messages], maxTokens: opts?.maxTokens ?? 600 });
  });
