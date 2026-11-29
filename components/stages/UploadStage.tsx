"use client";

import { useRef, useState } from "react";
import { FileText, Image as ImageIcon, Play, Sparkles, Upload, X, House, Users, Eye } from "lucide-react";
import { useSettle, type MaritalStatus } from "../store";
import { Card, CardHeader } from "../ui";
import { gbp } from "@/lib/format";

export function UploadStage() {
  const { docs, loadDemo, addUploads, removeDoc, setDrawer, runInvestigation, demoLoaded, phase, pushToast } = useSettle();
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFiles = (files: FileList | null) => {
    if (!files) return;
    const list = Array.from(files);
    const n = addUploads(list);
    if (n < list.length) pushToast(`${list.length - n} file(s) skipped — PDFs and images only`);
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
      <div className="space-y-6">
        <button
          onClick={loadDemo}
          className="group relative w-full overflow-hidden rounded-2xl bg-gradient-to-br from-emerald-600 to-emerald-800 p-6 text-left text-white shadow-lg shadow-emerald-900/20 transition hover:shadow-xl hover:shadow-emerald-900/30"
        >
          <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-white/10 transition group-hover:scale-110" />
          <div className="relative flex items-center gap-4">
            <div className="rounded-xl bg-white/15 p-3">
              <Sparkles className="h-7 w-7" />
            </div>
            <div>
              <div className="text-xl font-semibold">Load Margaret Hale Demo Case (4 Files)</div>
              <div className="text-sm text-emerald-100">
                Barclays statement · Aviva policy letter · Midlands Engineering payslip · NS&amp;I Premium Bonds
              </div>
            </div>
          </div>
        </button>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            handleFiles(e.dataTransfer.files);
          }}
          onClick={() => inputRef.current?.click()}
          className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-10 text-center transition ${
            dragging ? "border-emerald-500 bg-emerald-50" : "border-slate-300 bg-white hover:border-emerald-400 hover:bg-emerald-50/40"
          }`}
        >
          <Upload className="mb-3 h-8 w-8 text-slate-400" />
          <div className="font-medium text-slate-800">Drag &amp; drop estate documents</div>
          <div className="text-sm text-slate-500">Bank statements, policy letters, payslips — PDF or image</div>
          <input
            ref={inputRef}
            type="file"
            multiple
            accept="application/pdf,image/*"
            className="hidden"
            onChange={(e) => {
              handleFiles(e.target.files);
              e.target.value = "";
            }}
          />
        </div>

        <Card>
          <CardHeader icon={<FileText className="h-4 w-4" />} title="Estate documents" subtitle={`${docs.length} file(s) — click to preview`} />
          {docs.length === 0 ? (
            <div className="px-5 py-8 text-center text-sm text-slate-400">No documents yet. Load the demo case or upload files.</div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {docs.map((d) => (
                <li key={d.id} className="flex items-center gap-3 px-5 py-3 hover:bg-slate-50">
                  <div className={`rounded-lg p-2 ${d.kind === "pdf" ? "bg-rose-50 text-rose-600" : "bg-sky-50 text-sky-600"}`}>
                    {d.kind === "pdf" ? <FileText className="h-4 w-4" /> : <ImageIcon className="h-4 w-4" />}
                  </div>
                  <button onClick={() => setDrawer({ docId: d.id })} className="min-w-0 flex-1 text-left">
                    <div className="truncate font-mono text-sm font-medium text-slate-800">{d.fileName}</div>
                    <div className="truncate text-xs text-slate-500">
                      {d.size} · {d.description}
                    </div>
                  </button>
                  <button onClick={() => setDrawer({ docId: d.id })} className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700" title="Preview">
                    <Eye className="h-4 w-4" />
                  </button>
                  <button onClick={() => removeDoc(d.id)} className="rounded-md p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600" title="Remove">
                    <X className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="space-y-6">
        <EstateInputsPanel />
        <button
          disabled={docs.length === 0 || phase === "running"}
          onClick={runInvestigation}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-slate-900 px-6 py-4 text-lg font-semibold text-white shadow-lg transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:shadow-none"
        >
          <Play className="h-5 w-5" /> Run Agent Investigation
        </button>
        {!demoLoaded && docs.length > 0 && (
          <p className="text-center text-xs text-slate-500">Uploaded files are previewable and queued for manual review in this demo build.</p>
        )}
      </div>
    </div>
  );
}

export function EstateInputsPanel({ compact = false }: { compact?: boolean }) {
  const { inputs, setInputs } = useSettle();
  return (
    <Card>
      <CardHeader icon={<House className="h-4 w-4" />} title="Estate Property & Family Inputs" subtitle={compact ? undefined : "Pre-filled for Margaret Hale — editable"} />
      <div className="space-y-4 px-5 py-4 text-sm">
        <label className="block">
          <span className="font-medium text-slate-700">Main residence value</span>
          <div className="mt-1 flex items-center rounded-lg border border-slate-300 bg-white focus-within:border-emerald-500 focus-within:ring-2 focus-within:ring-emerald-100">
            <span className="pl-3 text-slate-500">£</span>
            <input
              type="number"
              min={0}
              step={5000}
              value={inputs.residenceValue}
              onChange={(e) => setInputs({ ...inputs, residenceValue: Math.max(0, Number(e.target.value) || 0) })}
              className="w-full rounded-lg bg-transparent px-2 py-2 outline-none"
            />
          </div>
        </label>
        <Toggle
          label="Passing to direct descendants"
          hint="Required for the Residence Nil-Rate Band"
          checked={inputs.passesToDescendants}
          onChange={(v) => setInputs({ ...inputs, passesToDescendants: v })}
        />
        <label className="block">
          <span className="flex items-center gap-1.5 font-medium text-slate-700">
            <Users className="h-3.5 w-3.5" /> Marital status
          </span>
          <select
            value={inputs.maritalStatus}
            onChange={(e) => setInputs({ ...inputs, maritalStatus: e.target.value as MaritalStatus })}
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 outline-none focus:border-emerald-500"
          >
            <option value="widowed">Widowed</option>
            <option value="married">Married / civil partnership</option>
            <option value="divorced">Divorced</option>
            <option value="single">Single</option>
          </select>
        </label>
        {inputs.maritalStatus === "widowed" && (
          <div>
            <span className="font-medium text-slate-700">Unused spouse nil-rate band transferred</span>
            <div className="mt-1 grid grid-cols-2 gap-2">
              {[0, 325_000].map((v) => (
                <button
                  key={v}
                  onClick={() => setInputs({ ...inputs, transferredNrb: v })}
                  className={`rounded-lg border px-3 py-2 font-medium transition ${
                    inputs.transferredNrb === v ? "border-emerald-600 bg-emerald-50 text-emerald-800" : "border-slate-300 text-slate-600 hover:border-slate-400"
                  }`}
                >
                  {gbp(v)}
                  <div className="text-[11px] font-normal text-slate-500">{v === 0 ? "Default demo" : "Complex case"}</div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </Card>
  );
}

function Toggle({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button onClick={() => onChange(!checked)} className="flex w-full items-center justify-between gap-3 text-left">
      <span>
        <span className="block font-medium text-slate-700">{label}</span>
        {hint && <span className="block text-xs text-slate-500">{hint}</span>}
      </span>
      <span className={`relative h-6 w-11 shrink-0 rounded-full transition ${checked ? "bg-emerald-600" : "bg-slate-300"}`}>
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${checked ? "left-[22px]" : "left-0.5"}`} />
      </span>
    </button>
  );
}
