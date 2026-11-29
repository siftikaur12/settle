"use client";

import { useCallback, useEffect, useState } from "react";
import { Eye, FileText, Bot, Scale, Calculator, Send, RotateCcw, Mail, Lock, CircleCheck, BookOpen, LogOut, Pencil, Sparkles, ArrowRight, UserRound, FileCheck2, Landmark } from "lucide-react";
import { SettleProvider, useSettle, type Tab } from "./store";
import { UploadStage } from "./stages/UploadStage";
import { InvestigationStage } from "./stages/InvestigationStage";
import { BalanceSheetStage } from "./stages/BalanceSheetStage";
import { TaxStage } from "./stages/TaxStage";
import { ActionCentre } from "./stages/ActionCentre";
import { ProbatePack } from "./stages/ProbatePack";
import { EstateAccounts } from "./stages/EstateAccounts";
import { AskSettle } from "./AskSettle";
import { AiEnable } from "./AiEnable";
import { Presenter } from "./Presenter";
import { BeneficiaryView } from "./BeneficiaryView";
import { DocumentDrawer } from "./DocumentDrawer";
import { Onboarding } from "./Onboarding";
import { AuthScreen } from "./AuthScreen";
import { EstateSetup } from "./EstateSetup";
import { Card } from "./ui";
import { DEMO_PROFILE, type EstateProfile } from "@/lib/estate";
import { getAccount, getSession, hasOnboarded, markOnboarded, setSession, updateAccount, type Account, type Workspace } from "@/lib/session";
import { ukDate } from "@/lib/format";

const TABS: { id: Tab; step: string; label: string; icon: React.ReactNode }[] = [
  { id: "documents", step: "0", label: "Documents", icon: <FileText className="h-4 w-4" /> },
  { id: "investigation", step: "1·2", label: "Agent Log & Discovery", icon: <Bot className="h-4 w-4" /> },
  { id: "balance", step: "3", label: "Balance Sheet", icon: <Scale className="h-4 w-4" /> },
  { id: "tax", step: "4", label: "IHT Engine", icon: <Calculator className="h-4 w-4" /> },
  { id: "actions", step: "5", label: "Action Centre", icon: <Send className="h-4 w-4" /> },
  { id: "probate", step: "6", label: "Probate Pack", icon: <FileCheck2 className="h-4 w-4" /> },
  { id: "accounts", step: "7", label: "Accounts", icon: <Landmark className="h-4 w-4" /> },
];

type Gate = { kind: "loading" } | { kind: "auth" } | { kind: "guest" } | { kind: "account"; account: Account; editing?: boolean };

export default function SettleApp() {
  const [gate, setGate] = useState<Gate>({ kind: "loading" });
  const [guide, setGuide] = useState(false);

  const [presenter, setPresenter] = useState(false);
  useEffect(() => {
    if (new URLSearchParams(window.location.search).has("demo")) {
      setSession({ kind: "guest" });
      markOnboarded();
      setPresenter(true);
      setGate({ kind: "guest" });
      return;
    }
    const s = getSession();
    const acc = s?.kind === "account" ? getAccount(s.email) : undefined;
    setGate(s?.kind === "guest" ? { kind: "guest" } : acc ? { kind: "account", account: acc } : { kind: "auth" });
  }, []);

  const inApp = gate.kind === "guest" || (gate.kind === "account" && !!gate.account.profile && !gate.editing);
  useEffect(() => {
    if (inApp && !hasOnboarded()) setGuide(true);
  }, [inApp]);

  const closeGuide = useCallback(() => {
    setGuide(false);
    markOnboarded();
  }, []);

  const signOut = useCallback(() => {
    setSession(null);
    setGate({ kind: "auth" });
  }, []);

  const accountEmail = gate.kind === "account" ? gate.account.email : null;
  const persistWorkspace = useCallback(
    (w: Workspace) => {
      if (accountEmail) updateAccount(accountEmail, { workspace: w });
    },
    [accountEmail],
  );

  const onboarding = <Onboarding open={guide} onClose={closeGuide} />;

  if (gate.kind === "loading") return <div className="min-h-screen" />;

  if (gate.kind === "auth")
    return (
      <>
        <AuthScreen
          onGuest={() => {
            setSession({ kind: "guest" });
            setGate({ kind: "guest" });
          }}
          onAuthed={(account) => {
            setSession({ kind: "account", email: account.email });
            setGate({ kind: "account", account });
          }}
          onHowItWorks={() => setGuide(true)}
        />
        {onboarding}
      </>
    );

  if (gate.kind === "account" && (!gate.account.profile || gate.editing)) {
    const acc = gate.account;
    return (
      <EstateSetup
        initial={acc.profile}
        accountName={acc.name}
        accountEmail={acc.email}
        onCancel={acc.profile ? () => setGate({ kind: "account", account: acc }) : signOut}
        onSave={(profile: EstateProfile) => {
          const workspace = acc.workspace ? { ...acc.workspace, inputs: undefined } : undefined;
          updateAccount(acc.email, { profile, workspace });
          setGate({ kind: "account", account: { ...acc, profile, workspace } });
        }}
      />
    );
  }

  const profile = gate.kind === "account" ? gate.account.profile! : DEMO_PROFILE;
  const account = gate.kind === "account" ? gate.account : null;

  return (
    <SettleProvider key={`${account?.email ?? "guest"}-${profile.updatedAt}`} profile={profile} workspace={account?.workspace} onWorkspaceChange={persistWorkspace}>
      <Shell
        presenter={presenter && !account}
        onTogglePresenter={() => setPresenter((p) => !p)}
        userLabel={account ? account.name : "Guest"}
        onGuide={() => setGuide(true)}
        onSignOut={signOut}
        onEditEstate={account ? () => setGate({ kind: "account", account: getAccount(account.email) ?? account, editing: true }) : undefined}
      />
      {onboarding}
    </SettleProvider>
  );
}

function Shell({ userLabel, onGuide, onSignOut, onEditEstate, presenter, onTogglePresenter }: { userLabel: string; onGuide: () => void; onSignOut: () => void; onEditEstate?: () => void; presenter: boolean; onTogglePresenter: () => void }) {
  const { tab, setTab, phase, view, setView, demoLoaded, reset, toasts, estate, isDemo } = useSettle();
  const unlocked = (t: Tab) => t === "documents" || (t === "investigation" ? phase !== "idle" : phase === "done");
  const showEstate = !isDemo || demoLoaded;

  return (
    <div className="min-h-screen">
      <header className="no-print sticky top-0 z-40 border-b border-slate-200 bg-white/90 backdrop-blur">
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
          {showEstate && (
            <div className="hidden min-w-0 items-center gap-3 text-xs 2xl:flex">
              <span className="rounded-full bg-slate-100 px-3 py-1 font-medium text-slate-700">
                Estate of {estate.name} · d. {ukDate(estate.dateOfDeath)}
              </span>
              <span className="flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 font-mono text-emerald-800 ring-1 ring-emerald-200">
                <Mail className="h-3 w-3" /> {estate.email}
              </span>
            </div>
          )}
          <div className="flex flex-wrap items-center gap-2">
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
            <AiEnable compact />
            <button onClick={onGuide} className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900">
              <BookOpen className="h-4 w-4" /> <span className="hidden lg:inline">How it works</span>
            </button>
            {onEditEstate && (
              <button onClick={onEditEstate} title="Edit estate details" className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:bg-slate-50 hover:text-slate-800">
                <Pencil className="h-4 w-4" />
              </button>
            )}
            <button onClick={reset} title={isDemo ? "Reset demo" : "Restart workflow (keeps your assets)"} className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:bg-slate-50 hover:text-slate-800">
              <RotateCcw className="h-4 w-4" />
            </button>
            <span className="hidden items-center gap-1.5 pl-1 text-sm text-slate-600 lg:flex">
              <UserRound className="h-4 w-4 text-slate-400" /> {userLabel}
            </span>
            <button onClick={onSignOut} title={isDemo ? "Exit guest mode" : "Sign out"} className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:bg-slate-50 hover:text-slate-800">
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
        {view === "executor" && (
          <nav className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-6 [scrollbar-width:none]">
            {TABS.map((t) => {
              const ok = unlocked(t.id);
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => setTab(t.id)}
                  title={ok ? undefined : "Locked: complete the previous step first"}
                  className={`flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 text-sm font-medium transition ${
                    active ? "border-emerald-600 text-emerald-800" : ok ? "border-transparent text-slate-600 hover:text-slate-900" : "border-transparent text-slate-400 hover:text-slate-600"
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
        ) : !unlocked(tab) ? (
          <LockedStage tab={tab} />
        ) : (
          <>
            {tab === "documents" && <UploadStage />}
            {tab === "investigation" && <InvestigationStage />}
            {tab === "balance" && <BalanceSheetStage />}
            {tab === "tax" && <TaxStage />}
            {tab === "actions" && <ActionCentre />}
            {tab === "probate" && <ProbatePack />}
            {tab === "accounts" && <EstateAccounts />}
          </>
        )}
      </main>

      <footer className="no-print mx-auto max-w-7xl px-6 pb-10 text-center text-xs text-slate-400">
        Demo only — not legal or tax advice. IHT figures computed by a deterministic rules engine using 2026/27 thresholds.
        <br />
        Settle helps executors who apply for probate themselves and hands complex estates to a regulated firm; it does not carry out reserved legal activities. Documents are read in your browser; if AI is enabled, extracted text (not the files) is sent to the AI provider.
      </footer>

      <DocumentDrawer />
      <AskSettle />
      {isDemo && <Presenter active={presenter} onToggle={onTogglePresenter} />}

      <div className="no-print fixed bottom-6 right-6 z-50 space-y-2">
        {toasts.map((t) => (
          <div key={t.id} className="flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-sm font-medium text-white shadow-xl animate-[fadeUp_0.3s_ease-out]">
            <CircleCheck className="h-4 w-4 text-emerald-400" /> {t.text}
          </div>
        ))}
      </div>
    </div>
  );
}

function LockedStage({ tab }: { tab: Tab }) {
  const { setTab, phase, isDemo, docs, canInvestigate, runInvestigation, loadDemoAndRun } = useSettle();
  const meta = TABS.find((t) => t.id === tab)!;
  const steps = [
    { label: isDemo ? "Load the demo case or upload documents" : "Add documents, assets or gifts", done: isDemo ? docs.length > 0 : canInvestigate },
    { label: "Run the agent investigation", done: phase !== "idle" },
    { label: "Let the investigation finish", done: phase === "done" },
  ];

  return (
    <Card className="mx-auto max-w-xl px-8 py-10 text-center">
      <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
        <Lock className="h-6 w-6" />
      </div>
      <h2 className="text-xl font-semibold text-slate-900">{meta.label} unlocks after the investigation</h2>
      <p className="mt-2 text-sm text-slate-500">Settle works step by step, so each tab opens once the one before it is complete.</p>
      <ol className="mx-auto mt-6 max-w-sm space-y-2 text-left text-sm">
        {steps.map((s, i) => (
          <li key={s.label} className="flex items-center gap-3">
            {s.done ? (
              <CircleCheck className="h-5 w-5 shrink-0 text-emerald-600" />
            ) : (
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 border-slate-300 text-[10px] font-semibold text-slate-400">{i + 1}</span>
            )}
            <span className={s.done ? "text-slate-900" : "text-slate-500"}>{s.label}</span>
          </li>
        ))}
      </ol>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        {phase === "running" ? (
          <button onClick={() => setTab("investigation")} className="flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-3 font-semibold text-white hover:bg-slate-800">
            Watch the agent log <ArrowRight className="h-4 w-4" />
          </button>
        ) : (
          <>
            {isDemo && (
              <button onClick={loadDemoAndRun} className="flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 font-semibold text-white shadow hover:bg-emerald-700">
                <Sparkles className="h-4 w-4" /> Load demo case &amp; run agent
              </button>
            )}
            {!isDemo && canInvestigate && (
              <button onClick={runInvestigation} className="flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 font-semibold text-white shadow hover:bg-emerald-700">
                <Bot className="h-4 w-4" /> Run agent investigation
              </button>
            )}
            <button onClick={() => setTab("documents")} className="flex items-center gap-2 rounded-xl border border-slate-300 px-5 py-3 font-semibold text-slate-700 hover:bg-slate-50">
              <FileText className="h-4 w-4" /> Go to Documents
            </button>
          </>
        )}
      </div>
    </Card>
  );
}
