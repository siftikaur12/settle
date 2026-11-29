"use client";

import { Eye, FileText, Bot, Scale, Calculator, Send, RotateCcw, Mail, Lock, CircleCheck } from "lucide-react";
import { SettleProvider, useSettle, type Tab } from "./store";
import { UploadStage } from "./stages/UploadStage";
import { InvestigationStage } from "./stages/InvestigationStage";
import { BalanceSheetStage } from "./stages/BalanceSheetStage";
import { TaxStage } from "./stages/TaxStage";
import { ActionCentre } from "./stages/ActionCentre";
import { BeneficiaryView } from "./BeneficiaryView";
import { DocumentDrawer } from "./DocumentDrawer";
import { DECEASED, ESTATE_EMAIL } from "@/lib/demoData";

const TABS: { id: Tab; step: string; label: string; icon: React.ReactNode }[] = [
  { id: "documents", step: "0", label: "Documents", icon: <FileText className="h-4 w-4" /> },
  { id: "investigation", step: "1·2", label: "Agent Log & Discovery", icon: <Bot className="h-4 w-4" /> },
  { id: "balance", step: "3", label: "Balance Sheet", icon: <Scale className="h-4 w-4" /> },
  { id: "tax", step: "4", label: "IHT Engine", icon: <Calculator className="h-4 w-4" /> },
  { id: "actions", step: "5", label: "Action Centre", icon: <Send className="h-4 w-4" /> },
];

export default function SettleApp() {
  return (
    <SettleProvider>
      <Shell />
    </SettleProvider>
  );
}

function Shell() {
  const { tab, setTab, phase, view, setView, demoLoaded, reset, toasts, docs } = useSettle();
  const unlocked = (t: Tab) => t === "documents" || (t === "investigation" ? phase !== "idle" : phase === "done" && demoLoaded);

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-6 py-3">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-700 text-white shadow-sm">
              <Scale className="h-5 w-5" />
            </div>
            <div>
              <div className="text-lg font-bold leading-tight tracking-tight text-slate-900">Settle</div>
              <div className="text-xs text-slate-500">AI estate executor · UK probate &amp; inheritance tax</div>
            </div>
          </div>
          {docs.length > 0 && demoLoaded && (
            <div className="hidden items-center gap-3 text-xs md:flex">
              <span className="rounded-full bg-slate-100 px-3 py-1 font-medium text-slate-700">
                Estate of {DECEASED.name} · d. 14 Sep 2026
              </span>
              <span className="flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 font-mono text-emerald-800 ring-1 ring-emerald-200">
                <Mail className="h-3 w-3" /> {ESTATE_EMAIL}
              </span>
            </div>
          )}
          <div className="flex items-center gap-2">
            <div className="flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-sm">
              <button
                onClick={() => setView("executor")}
                className={`rounded-md px-3 py-1.5 font-medium transition ${view === "executor" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"}`}
              >
                Executor
              </button>
              <button
                onClick={() => setView("beneficiary")}
                className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 font-medium transition ${view === "beneficiary" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"}`}
              >
                <Eye className="h-3.5 w-3.5" /> Beneficiary view
              </button>
            </div>
            <button onClick={reset} title="Reset demo" className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:bg-slate-50 hover:text-slate-800">
              <RotateCcw className="h-4 w-4" />
            </button>
          </div>
        </div>
        {view === "executor" && (
          <nav className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-6">
            {TABS.map((t) => {
              const ok = unlocked(t.id);
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  disabled={!ok}
                  onClick={() => setTab(t.id)}
                  className={`flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 text-sm font-medium transition ${
                    active ? "border-emerald-600 text-emerald-800" : ok ? "border-transparent text-slate-600 hover:text-slate-900" : "cursor-not-allowed border-transparent text-slate-300"
                  }`}
                >
                  <span className={`rounded px-1.5 py-0.5 font-mono text-[11px] ${active ? "bg-emerald-100" : "bg-slate-100"}`}>{t.step}</span>
                  {t.icon}
                  {t.label}
                  {!ok && <Lock className="h-3 w-3" />}
                </button>
              );
            })}
          </nav>
        )}
      </header>

      <main className="mx-auto max-w-7xl px-6 py-8">
        {view === "beneficiary" ? (
          <BeneficiaryView />
        ) : (
          <>
            {tab === "documents" && <UploadStage />}
            {tab === "investigation" && <InvestigationStage />}
            {tab === "balance" && <BalanceSheetStage />}
            {tab === "tax" && <TaxStage />}
            {tab === "actions" && <ActionCentre />}
          </>
        )}
      </main>

      <footer className="mx-auto max-w-7xl px-6 pb-10 text-center text-xs text-slate-400">
        Demo only — not legal or tax advice. IHT figures computed by a deterministic rules engine using 2026/27 thresholds.
      </footer>

      <DocumentDrawer />

      <div className="fixed bottom-6 right-6 z-50 space-y-2">
        {toasts.map((t) => (
          <div key={t.id} className="flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-sm font-medium text-white shadow-xl animate-[fadeUp_0.3s_ease-out]">
            <CircleCheck className="h-4 w-4 text-emerald-400" /> {t.text}
          </div>
        ))}
      </div>
    </div>
  );
}
