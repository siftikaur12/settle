"use client";

import { GIFT_EXEMPTION_LABEL, type GiftExemption } from "@/lib/taxEngine";

import { useRef, useState } from "react";
import { FileText, Image as ImageIcon, Play, Sparkles, Upload, X, House, Users, Eye, Plus, Gift, Landmark, Trash2 } from "lucide-react";
import { DigitalAccountsCard } from "../Advice";
import { useSettle, type MaritalStatus } from "../store";
import type { AssetCategory } from "@/lib/taxEngine";
import { Card, CardHeader } from "../ui";
import { gbp, ukDate } from "@/lib/format";

export function UploadStage() {
  const { docs, loadDemo, addUploads, removeDoc, setDrawer, runInvestigation, phase, pushToast, isDemo, canInvestigate } = useSettle();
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
        {isDemo ? (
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
        ) : (
          <ManualEntry />
        )}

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
          <div className="text-sm text-slate-500">Statements, policy letters, dividend statements, bills — PDF or photo. Read in your browser.</div>
          <div className="mt-3 text-xs text-slate-500" onClick={(e) => e.stopPropagation()}>
            No file to hand? Load a sample:{" "}
            {[
              ["Computershare_Dividend_Statement.pdf", "dividend statement (PDF)", "application/pdf"],
              ["British_Gas_Final_Bill.jpg", "final energy bill (photo)", "image/jpeg"],
            ].map(([f, label, type], i) => (
              <span key={f}>
                {i > 0 && " · "}
                <button
                  type="button"
                  onClick={async () => {
                    const blob = await (await fetch(`/samples/${f}`)).blob();
                    addUploads([new File([blob], f, { type })]);
                  }}
                  className="font-medium text-emerald-700 underline underline-offset-2"
                >
                  {label}
                </button>
                <a href={`/samples/${f}`} download className="ml-1 text-slate-400 hover:text-slate-600" title="Download">↓</a>
              </span>
            ))}
          </div>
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

        <DigitalAccountsCard />

        <Card>
          <CardHeader icon={<FileText className="h-4 w-4" />} title="Estate documents" subtitle={`${docs.length} file(s) — click to preview`} />
          {docs.length === 0 ? (
            <div className="px-5 py-8 text-center text-sm text-slate-400">{isDemo ? "No documents yet. Load the demo case or upload files." : "No documents yet. Upload statements, policy letters or payslips (optional)."}</div>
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
                      {d.size} ·{" "}
                      {d.origin === "demo"
                        ? d.description
                        : d.readStatus === "reading"
                          ? <span className="text-sky-700">Reading{d.kind === "image" ? " (OCR)" : ""}…</span>
                          : d.readStatus === "failed"
                            ? <span className="text-rose-600">Couldn&apos;t read — add its figures manually</span>
                            : <span className="text-emerald-700">{d.extraction?.docType}{d.extraction?.institution ? ` · ${d.extraction.institution}` : ""} · {d.extraction?.findings.length ? `${d.extraction.findings.length} finding${d.extraction.findings.length === 1 ? "" : "s"}` : "nothing recognised"}</span>}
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
          disabled={!canInvestigate || phase === "running"}
          onClick={runInvestigation}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-slate-900 px-6 py-4 text-lg font-semibold text-white shadow-lg transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:shadow-none"
        >
          <Play className="h-5 w-5" /> Run Agent Investigation
        </button>
        {!canInvestigate && (
          <p className="text-center text-xs text-slate-500">
            {isDemo ? "Load the Margaret Hale demo case or upload a document to start." : "Add at least one asset, gift or document to start the investigation."}
          </p>
        )}
        {phase === "done" && docs.some((d) => d.origin === "upload") && (
          <p className="text-center text-xs text-slate-500">New uploads are read and added to the agent log automatically.</p>
        )}
      </div>
    </div>
  );
}

export function EstateInputsPanel({ compact = false }: { compact?: boolean }) {
  const { inputs, setInputs, isDemo, estate } = useSettle();
  return (
    <Card>
      <CardHeader icon={<House className="h-4 w-4" />} title="Estate Property & Family Inputs" subtitle={compact ? undefined : `Pre-filled for ${estate.name} — editable`} />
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
        <label className="block">
          <span className="font-medium text-slate-700">Other debts (mortgage, loans, cards)</span>
          <div className="mt-1 flex items-center rounded-lg border border-slate-300 bg-white focus-within:border-emerald-500 focus-within:ring-2 focus-within:ring-emerald-100">
            <span className="pl-3 text-slate-500">£</span>
            <input
              type="number"
              min={0}
              step={500}
              value={inputs.liabilities}
              onChange={(e) => setInputs({ ...inputs, liabilities: Math.max(0, Number(e.target.value) || 0) })}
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
        {inputs.maritalStatus === "married" && (
          <div className="space-y-2">
            <Toggle
              label="Leaves everything to the surviving spouse"
              hint="Spouse/civil partner gifts are exempt from IHT"
              checked={inputs.spouseAll}
              onChange={(v) => setInputs({ ...inputs, spouseAll: v })}
            />
            {!inputs.spouseAll && (
              <MoneyInput label="Amount left to the spouse" value={inputs.toSpouse} step={5000} onChange={(v) => setInputs({ ...inputs, toSpouse: v })} />
            )}
          </div>
        )}
        <MoneyInput label="Left to charity" hint="Exempt; 10%+ of the baseline cuts the rate to 36%" value={inputs.toCharity} step={1000} onChange={(v) => setInputs({ ...inputs, toCharity: v })} />
        {inputs.maritalStatus === "widowed" && (
          <div>
            <span className="font-medium text-slate-700">Unused residence nil-rate band transferred</span>
            <div className="mt-1 grid grid-cols-2 gap-2">
              {[0, 175_000].map((v) => (
                <button
                  key={v}
                  onClick={() => setInputs({ ...inputs, transferredRnrb: v })}
                  className={`rounded-lg border px-3 py-2 font-medium transition ${
                    inputs.transferredRnrb === v ? "border-emerald-600 bg-emerald-50 text-emerald-800" : "border-slate-300 text-slate-600 hover:border-slate-400"
                  }`}
                >
                  {gbp(v)}
                  <div className="text-[11px] font-normal text-slate-500">{v === 0 ? "None claimed" : "Full 100% (IHT436)"}</div>
                </button>
              ))}
            </div>
          </div>
        )}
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
                  <div className="text-[11px] font-normal text-slate-500">{v === 0 ? (isDemo ? "Default demo" : "None") : isDemo ? "Complex case" : "Full 100%"}</div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </Card>
  );
}

function MoneyInput({ label, hint, value, step, onChange }: { label: string; hint?: string; value: number; step: number; onChange: (v: number) => void }) {
  return (
    <label className="block">
      <span className="font-medium text-slate-700">{label}</span>
      {hint && <span className="block text-xs text-slate-500">{hint}</span>}
      <div className="mt-1 flex items-center rounded-lg border border-slate-300 bg-white focus-within:border-emerald-500 focus-within:ring-2 focus-within:ring-emerald-100">
        <span className="pl-3 text-slate-500">£</span>
        <input type="number" min={0} step={step} value={value} onChange={(e) => onChange(Math.max(0, Number(e.target.value) || 0))} className="w-full rounded-lg bg-transparent px-2 py-2 outline-none" />
      </div>
    </label>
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

const CATEGORIES: { id: AssetCategory; label: string }[] = [
  { id: "bank", label: "Bank account" },
  { id: "savings", label: "Savings / investments" },
  { id: "life_policy", label: "Life insurance policy" },
  { id: "pension", label: "Pension" },
  { id: "other", label: "Other asset" },
];

const field = "mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100";

function ManualEntry() {
  const { manualAssets, manualGifts, addAsset, removeAsset, addGift, removeGift, docs, estate } = useSettle();
  const [mode, setMode] = useState<"asset" | "gift">("asset");
  const [a, setA] = useState({ institution: "", label: "", category: "bank" as AssetCategory, value: "", docId: "" });
  const [g, setG] = useState({ recipient: "", date: "", value: "", reference: "", exemption: "none" as GiftExemption });
  const [err, setErr] = useState("");

  const submitAsset = (e: React.FormEvent) => {
    e.preventDefault();
    if (!a.institution.trim()) return setErr("Enter the institution (e.g. HSBC, Aviva).");
    addAsset({
      institution: a.institution.trim(),
      label: a.label.trim() || CATEGORIES.find((c) => c.id === a.category)!.label,
      category: a.category,
      value: a.value === "" ? null : Math.max(0, Number(a.value) || 0),
      docId: a.docId || undefined,
    });
    setA({ institution: "", label: "", category: a.category, value: "", docId: "" });
    setErr("");
  };
  const submitGift = (e: React.FormEvent) => {
    e.preventDefault();
    if (!g.recipient.trim() || !g.date || !(Number(g.value) > 0)) return setErr("Enter the recipient, date and amount of the gift.");
    if (g.date > estate.dateOfDeath) return setErr("Gift date must be before the date of death.");
    addGift({ recipient: g.recipient.trim(), date: g.date, value: Number(g.value), reference: g.reference.trim(), exemption: g.exemption });
    setG({ recipient: "", date: "", value: "", reference: "", exemption: "none" });
    setErr("");
  };

  return (
    <Card>
      <CardHeader
        icon={<Landmark className="h-4 w-4" />}
        title="Known assets & lifetime gifts"
        subtitle="Add what you know. Leave the value blank if it's unknown and Legacy AI drafts a valuation letter."
      />
      <div className="px-5 pt-4">
        <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-sm">
          {(["asset", "gift"] as const).map((m) => (
            <button
              key={m}
              onClick={() => {
                setMode(m);
                setErr("");
              }}
              className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 font-medium transition ${mode === m ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"}`}
            >
              {m === "asset" ? <Landmark className="h-3.5 w-3.5" /> : <Gift className="h-3.5 w-3.5" />}
              {m === "asset" ? "Add asset" : "Add gift"}
            </button>
          ))}
        </div>
      </div>
      {mode === "asset" ? (
        <form onSubmit={submitAsset} className="grid gap-3 px-5 py-4 text-sm sm:grid-cols-2">
          <label>
            <span className="font-medium text-slate-700">Institution</span>
            <input value={a.institution} onChange={(e) => setA({ ...a, institution: e.target.value })} placeholder="e.g. HSBC" className={field} />
          </label>
          <label>
            <span className="font-medium text-slate-700">Type</span>
            <select value={a.category} onChange={(e) => setA({ ...a, category: e.target.value as AssetCategory })} className={field}>
              {CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>{c.label}</option>
              ))}
            </select>
          </label>
          <label>
            <span className="font-medium text-slate-700">Description / reference</span>
            <input value={a.label} onChange={(e) => setA({ ...a, label: e.target.value })} placeholder="e.g. Current account ****1234" className={field} />
          </label>
          <label>
            <span className="font-medium text-slate-700">Value at date of death</span>
            <input type="number" min={0} step="0.01" value={a.value} onChange={(e) => setA({ ...a, value: e.target.value })} placeholder="Unknown" className={field} />
          </label>
          <label className="sm:col-span-2">
            <span className="font-medium text-slate-700">Evidence document (optional)</span>
            <select value={a.docId} onChange={(e) => setA({ ...a, docId: e.target.value })} className={field}>
              <option value="">{docs.length ? "None" : "Upload a document below to link it"}</option>
              {docs.map((d) => (
                <option key={d.id} value={d.id}>{d.fileName}</option>
              ))}
            </select>
          </label>
          <button type="submit" className="flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 font-semibold text-white hover:bg-emerald-700 sm:col-span-2">
            <Plus className="h-4 w-4" /> Add asset
          </button>
        </form>
      ) : (
        <form onSubmit={submitGift} className="grid gap-3 px-5 py-4 text-sm sm:grid-cols-2">
          <label>
            <span className="font-medium text-slate-700">Recipient</span>
            <input value={g.recipient} onChange={(e) => setG({ ...g, recipient: e.target.value })} placeholder="e.g. Sarah Smith" className={field} />
          </label>
          <label>
            <span className="font-medium text-slate-700">Date of gift</span>
            <input type="date" max={estate.dateOfDeath} value={g.date} onChange={(e) => setG({ ...g, date: e.target.value })} className={field} />
          </label>
          <label>
            <span className="font-medium text-slate-700">Amount</span>
            <input type="number" min={0} step="0.01" value={g.value} onChange={(e) => setG({ ...g, value: e.target.value })} placeholder="£" className={field} />
          </label>
          <label>
            <span className="font-medium text-slate-700">Reference (optional)</span>
            <input value={g.reference} onChange={(e) => setG({ ...g, reference: e.target.value })} placeholder="e.g. Wedding gift" className={field} />
          </label>
          <label className="sm:col-span-2">
            <span className="font-medium text-slate-700">Exemption (optional)</span>
            <select value={g.exemption} onChange={(e) => setG({ ...g, exemption: e.target.value as GiftExemption })} className={field}>
              {(Object.keys(GIFT_EXEMPTION_LABEL) as GiftExemption[]).map((k) => (
                <option key={k} value={k}>{GIFT_EXEMPTION_LABEL[k]}</option>
              ))}
            </select>
          </label>
          <button type="submit" className="flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 font-semibold text-white hover:bg-emerald-700 sm:col-span-2">
            <Plus className="h-4 w-4" /> Add gift
          </button>
        </form>
      )}
      {err && <p className="px-5 pb-3 text-sm text-rose-600">{err}</p>}
      {(manualAssets.length > 0 || manualGifts.length > 0) && (
        <ul className="divide-y divide-slate-100 border-t border-slate-100">
          {manualAssets.map((x) => (
            <li key={x.id} className="flex items-center gap-3 px-5 py-2.5 text-sm">
              <Landmark className="h-4 w-4 text-slate-400" />
              <span className="min-w-0 flex-1 truncate">
                <span className="font-medium text-slate-900">{x.institution}</span> <span className="text-slate-500">— {x.label}</span>
              </span>
              <span className="font-semibold tabular-nums text-slate-900">{x.value === null ? <span className="font-normal text-amber-700">Pending</span> : gbp(x.value)}</span>
              <button onClick={() => removeAsset(x.id)} title="Remove" className="rounded-md p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600">
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </li>
          ))}
          {manualGifts.map((x) => (
            <li key={x.id} className="flex items-center gap-3 px-5 py-2.5 text-sm">
              <Gift className="h-4 w-4 text-fuchsia-500" />
              <span className="min-w-0 flex-1 truncate">
                <span className="font-medium text-slate-900">Gift to {x.recipient}</span> <span className="text-slate-500">— {ukDate(x.date)}</span>
              </span>
              <span className="font-semibold tabular-nums text-slate-900">{gbp(x.value)}</span>
              <button onClick={() => removeGift(x.id)} title="Remove" className="rounded-md p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600">
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
