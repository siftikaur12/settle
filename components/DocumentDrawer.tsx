"use client";

import { useEffect } from "react";
import { X, FileText, Image as ImageIcon, UserPen } from "lucide-react";
import { useSettle } from "./store";
import { DocumentView } from "./DocumentView";
import { gbp } from "@/lib/format";

export function DocumentDrawer() {
  const { drawer, setDrawer, docs, inputs, assets, liabilities, totalLiabilities } = useSettle();
  useEffect(() => {
    if (!drawer) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setDrawer(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawer, setDrawer]);
  if (!drawer) return null;

  const isExecutor = "executor" in drawer;
  const doc = !isExecutor ? docs.find((d) => d.id === drawer.docId) : undefined;
  const manual = isExecutor && drawer.assetId && drawer.assetId !== "property" ? assets.find((a) => a.id === drawer.assetId) : undefined;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-[2px]" onClick={() => setDrawer(null)} />
      <aside className="relative flex h-full w-full max-w-2xl flex-col bg-slate-100 shadow-2xl animate-[slideIn_0.25s_ease-out]">
        <div className="flex items-center justify-between border-b border-slate-200 bg-white px-5 py-3">
          <div className="flex min-w-0 items-center gap-2">
            {isExecutor ? <UserPen className="h-4 w-4 text-emerald-700" /> : doc?.kind === "image" ? <ImageIcon className="h-4 w-4 text-sky-600" /> : <FileText className="h-4 w-4 text-rose-600" />}
            <span className="truncate font-mono text-sm font-medium text-slate-800">{isExecutor ? "Executor input" : doc?.fileName ?? "Document not loaded"}</span>
            {!isExecutor && drawer.snippetId && <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[11px] font-medium text-amber-800">Cited snippet highlighted</span>}
          </div>
          <button onClick={() => setDrawer(null)} className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-6">
          {manual && (
            <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-700">
              <p className="mb-2 font-semibold text-slate-900">Executor-entered asset</p>
              <p>{manual.institution} — {manual.label}</p>
              <p>Value: <strong>{manual.value === null ? "Pending institution reply" : gbp(manual.value)}</strong></p>
              <p className="mt-3 text-xs text-slate-500">No supporting document linked. Upload a statement and link it when adding the asset for a cited source.</p>
            </div>
          )}
          {isExecutor && !manual && (
            <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-700">
              <p className="mb-2 font-semibold text-slate-900">Estate Property &amp; Family Inputs</p>
              <p>Main residence value entered by the executor: <strong>{gbp(inputs.residenceValue)}</strong></p>
              <p>Passing to direct descendants: <strong>{inputs.passesToDescendants ? "Yes" : "No"}</strong></p>
              <p>Liabilities (debts, funeral costs): <strong>{gbp(totalLiabilities, 2)}</strong></p>
              {liabilities.filter((l) => l.source === "executor").map((l) => (
                <p key={l.id} className="ml-3 text-xs text-slate-600">· {l.label}: {gbp(l.amount ?? 0, 2)}</p>
              ))}
              <p className="mt-3 text-xs text-slate-500">Executor-provided values should be supported by a professional valuation for HMRC.</p>
            </div>
          )}
          {doc?.content && <DocumentView content={doc.content} highlight={!isExecutor ? drawer.snippetId : undefined} isImage={doc.kind === "image"} />}
          {doc?.textLines && (
            <div className="mb-4 rounded-xl border border-slate-200 bg-white p-4">
              <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                Text read by Legacy AI ({doc.readMethod === "ocr" ? "OCR" : "PDF text layer"}) · {doc.extraction?.docType}
              </div>
              <ol className="max-h-72 space-y-0.5 overflow-y-auto font-mono text-xs text-slate-700">
                {doc.textLines.map((t, i) => {
                  const hit = !isExecutor && drawer.snippetId === `line-${i}`;
                  return (
                    <li key={i} ref={hit ? (el) => el?.scrollIntoView({ block: "center" }) : undefined} className={`rounded px-1.5 py-0.5 ${hit ? "bg-amber-200 font-semibold text-slate-900 ring-2 ring-amber-400" : ""}`}>
                      <span className="mr-2 select-none text-slate-400">{String(i + 1).padStart(2, "0")}</span>
                      {t}
                    </li>
                  );
                })}
              </ol>
            </div>
          )}
          {doc?.readStatus === "reading" && <p className="mb-4 text-sm text-slate-500">Reading this document…</p>}
          {doc?.objectUrl &&
            (doc.kind === "pdf" ? (
              <iframe src={doc.objectUrl} className="h-full min-h-[80vh] w-full rounded-lg bg-white" title={doc.fileName} />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={doc.objectUrl} alt={doc.fileName} className="mx-auto max-w-full rounded-lg shadow" />
            ))}
          {!isExecutor && !doc && <p className="text-sm text-slate-500">This document is no longer loaded.</p>}
        </div>
      </aside>
    </div>
  );
}
