"use client";

import { Cpu, LoaderCircle } from "lucide-react";
import { useSettle } from "./store";

/** One-click on-device AI: downloads a small open model into the browser (no API key). */
export function AiEnable({ compact = false }: { compact?: boolean }) {
  const { ai, local, enableLocalAi } = useSettle();
  if (ai.mode === "server") return compact ? null : <p className="text-xs text-emerald-700">AI: {ai.model}</p>;
  if (local.state === "ready")
    return (
      <span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-xs font-medium text-emerald-800 ring-1 ring-emerald-200">
        <Cpu className="h-3.5 w-3.5" /> {compact ? "On-device AI" : `On-device AI ready · ${local.model} (${local.device})`}
      </span>
    );
  if (local.state === "loading")
    return (
      <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-medium text-slate-700">
        <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> {compact ? `AI ${local.progress}%` : `Downloading ${local.model} (${local.device}) · ${local.progress}%`}
      </span>
    );
  return (
    <div className={compact ? "" : "space-y-1"}>
      <button onClick={() => enableLocalAi()} className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100" title="Runs a small open model in your browser. No API key; about 0.5–1 GB, cached after the first load.">
        <Cpu className="h-3.5 w-3.5" /> {compact ? "Enable AI" : "Enable on-device AI (no API key)"}
      </button>
      {!compact && (
        <button onClick={() => enableLocalAi(true)} className="block text-[11px] font-medium text-emerald-700 underline" title="Phi-3.5-mini, about 2.2 GB. Needs WebGPU; falls back to the small CPU model without it.">
          Or load the larger model (Phi-3.5-mini, ~2.2 GB, WebGPU only)
        </button>
      )}
      {!compact && <p className="text-[11px] text-slate-500">Runs Qwen2.5 in your browser (WebGPU, or CPU fallback). First load downloads ~0.5–1 GB, then it&apos;s cached.</p>}
      {local.state === "error" && <p className="text-[11px] text-rose-600">Couldn&apos;t start: {local.error}</p>}
    </div>
  );
}
