"use client";

import { useCallback, useEffect, useState } from "react";
import { Eye, FileText, Bot, Scale, Calculator, Send, RotateCcw, Lock, CircleCheck, Check, ArrowLeft, Leaf, BookOpen, LogOut, Pencil, Sparkles, ArrowRight, UserRound, FileCheck2, Landmark } from "lucide-react";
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

const TABS: { id: Tab; label: string; icon: React.ReactNode; eyebrow: string; title: string; intro: string }[] = [
  { id: "documents", label: "Documents", icon: <FileText className="h-4 w-4" />, eyebrow: "Upload papers", title: "Let's gather the paperwork", intro: "Drop in bank statements, policy letters and bills, or load the demo case. Everything is read here in your browser." },
  { id: "investigation", label: "AI Discovery", icon: <Bot className="h-4 w-4" />, eyebrow: "AI document discovery", title: "Here is everything we found in your papers", intro: "Legacy AI reads each document line by line. Review what was found and answer a few quick questions." },
  { id: "balance", label: "Balance Sheet", icon: <Scale className="h-4 w-4" />, eyebrow: "Estate balance sheet", title: "What the estate owns and owes", intro: "Every figure links back to the document it came from, with a status showing how sure we are." },
  { id: "tax", label: "Inheritance Tax", icon: <Calculator className="h-4 w-4" />, eyebrow: "Inheritance tax", title: "Is any inheritance tax due?", intro: "Calculated by a fixed rules engine using HMRC's 2026/27 thresholds. No AI does the maths." },
  { id: "actions", label: "Letters & Replies", icon: <Send className="h-4 w-4" />, eyebrow: "Letters & replies", title: "Tell the banks and insurers", intro: "Send the letters in one go. When replies come back, you confirm each figure before it is used." },
  { id: "probate", label: "Probate Pack", icon: <FileCheck2 className="h-4 w-4" />, eyebrow: "Probate pack", title: "Your probate papers, ready to copy across", intro: "Draft figures for the IHT400 schedules and the probate application, ready to print." },
  { id: "accounts", label: "Accounts", icon: <Landmark className="h-4 w-4" />, eyebrow: "Accounts & distribution", title: "Paying the beneficiaries", intro: "Draft estate accounts, each beneficiary's share and the deadlines still ahead." },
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
  const { unlocked, stepDone } = useSteps();
  const showEstate = !isDemo || demoLoaded;

  return (
    <div className="min-h-screen">
      <header className="no-print sticky top-0 z-40 bg-[#f3f1e2]/95 shadow-[0_1px_8px_rgba(28,71,116,0.06)] backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-6 py-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-800 text-white shadow-[0_2px_8px_rgba(28,71,116,0.15)]">
              <Scale className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xl font-semibold leading-tight tracking-tight text-emerald-800">Legacy AI</span>
                <span className="rounded-full bg-white/70 px-2 py-0.5 text-[11px] font-medium text-slate-600">UK Probate</span>
              </div>
              <div className="text-xs text-slate-500">A gentle guide to probate &amp; inheritance tax</div>
            </div>
          </div>
          {showEstate && (
            <div className="hidden min-w-0 items-center gap-4 text-xs xl:flex">
              <div className="flex items-center gap-2.5 rounded-xl bg-white/70 px-3 py-1.5">
                <UserRound className="h-4 w-4 text-emerald-600" />
                <div className="leading-tight">
                  <div className="font-semibold text-slate-900">Estate of {estate.name}</div>
                  <div className="text-emerald-600">{phase === "done" ? "In progress" : "Getting started"} · d. {ukDate(estate.dateOfDeath)}</div>
                </div>
              </div>
              <span className="flex items-center gap-1.5 text-slate-500">
                <span className={`h-2 w-2 rounded-full ${isDemo ? "bg-amber-500" : "bg-emerald-600"}`} />
                {isDemo ? "Guest demo · not saved" : "Auto-saved in this browser"}
              </span>
            </div>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-xl bg-white/70 p-0.5 text-sm">
              <button
                onClick={() => setView("executor")}
                className={`rounded-lg px-3 py-1.5 font-medium transition ${view === "executor" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"}`}
              >
                Executor
              </button>
              <button
                onClick={() => setView("beneficiary")}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-medium transition ${view === "beneficiary" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"}`}
              >
                <Eye className="h-3.5 w-3.5" /> Beneficiary view
              </button>
            </div>
            <AiEnable compact />
            <button onClick={onGuide} className="flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-sm font-medium text-slate-600 hover:bg-white/70 hover:text-slate-900">
              <BookOpen className="h-4 w-4" /> <span className="hidden lg:inline">How it works</span>
            </button>
            {onEditEstate && (
              <button onClick={onEditEstate} title="Edit estate details" className="rounded-lg p-2 text-slate-500 hover:bg-white/70 hover:text-slate-800">
                <Pencil className="h-4 w-4" />
              </button>
            )}
            <button onClick={reset} title={isDemo ? "Reset demo" : "Restart workflow (keeps your assets)"} className="rounded-lg p-2 text-slate-500 hover:bg-white/70 hover:text-slate-800">
              <RotateCcw className="h-4 w-4" />
            </button>
            <button onClick={onSignOut} title={isDemo ? "Exit guest mode" : `Sign out (${userLabel})`} className="flex items-center gap-1.5 rounded-full bg-emerald-800 py-1.5 pl-2 pr-2.5 text-xs font-medium text-white hover:bg-emerald-900">
              <UserRound className="h-3.5 w-3.5" /> <span className="hidden lg:inline">{userLabel}</span> <LogOut className="h-3.5 w-3.5 opacity-70" />
            </button>
          </div>
        </div>
        {view === "executor" && (
          <nav className="mx-auto max-w-7xl overflow-x-auto px-6 pb-3 pt-1 [scrollbar-width:none]">
            <ol className="relative flex items-start sm:min-w-[860px] justify-between">
              <div className="absolute left-[7%] right-[7%] top-4 h-0.5 rounded bg-slate-200" />
              <div className="absolute left-[7%] top-4 h-0.5 rounded bg-emerald-300 transition-all duration-700" style={{ width: `${(86 * Math.max(0, TABS.findIndex((t) => t.id === tab))) / (TABS.length - 1)}%` }} />
              {TABS.map((t, i) => {
                const ok = unlocked(t.id);
                const active = tab === t.id;
                const done = stepDone(t.id) && !active;
                return (
                  <li key={t.id} className="relative z-10 flex w-[14%] justify-center">
                    <button
                      onClick={() => setTab(t.id)}
                      title={ok ? t.title : "Locked: complete the previous step first"}
                      className={`group flex flex-col items-center gap-1.5 text-xs font-medium transition ${active ? "text-emerald-800" : ok ? "text-slate-600 hover:text-slate-900" : "text-slate-400 hover:text-slate-600"}`}
                    >
                      <span
                        className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-semibold ring-4 ring-[#f3f1e2] transition-all duration-300 ${
                          active ? "scale-110 bg-emerald-600 text-white shadow-[0_4px_12px_rgba(64,117,173,0.35)]" : done ? "bg-emerald-300 text-emerald-900" : ok ? "bg-white text-slate-700 shadow-sm" : "bg-slate-100 text-slate-400"
                        }`}
                      >
                        {done ? <Check className="h-4 w-4" /> : !ok ? <Lock className="h-3.5 w-3.5" /> : i + 1}
                      </span>
                      <span className="hidden whitespace-nowrap sm:inline">
                        {i + 1}. {t.label}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </nav>
        )}
      </header>

      <main className={`mx-auto max-w-7xl px-6 py-8 ${view === "executor" ? "pb-32" : ""}`}>
        {view === "beneficiary" ? (
          <BeneficiaryView />
        ) : !unlocked(tab) ? (
          <LockedStage tab={tab} />
        ) : (
          <div key={tab} className="animate-[stepIn_0.45s_ease-out]">
            <StepIntro tab={tab} />
            {tab === "documents" && <UploadStage />}
            {tab === "investigation" && <InvestigationStage />}
            {tab === "balance" && <BalanceSheetStage />}
            {tab === "tax" && <TaxStage />}
            {tab === "actions" && <ActionCentre />}
            {tab === "probate" && <ProbatePack />}
            {tab === "accounts" && <EstateAccounts />}
          </div>
        )}
      </main>

      <footer className={`no-print mx-auto max-w-7xl px-6 text-center text-xs text-slate-400 ${view === "executor" ? "pb-28" : "pb-10"}`}>
        <span className="font-medium text-slate-500">Legacy AI is not a law firm and doesn&apos;t give legal or tax advice. It helps you organise the estate and prepare figures; you remain responsible for what you submit. For advice on your situation, speak to a regulated probate professional.</span>
        <br />
        IHT figures computed by a deterministic rules engine using 2026/27 thresholds.
        <br />
        Legacy AI helps executors who apply for probate themselves and hands complex estates to a regulated firm; it does not carry out reserved legal activities. Documents are read in your browser; if AI is enabled, extracted text (not the files) is sent to the AI provider.
      </footer>

      {view === "executor" && <StepFooter />}
      <DocumentDrawer />
      <AskSettle />
      {isDemo && <Presenter active={presenter} onToggle={onTogglePresenter} />}

      <div className={`no-print fixed right-6 z-50 space-y-2 ${view === "executor" ? "bottom-24" : "bottom-6"}`}>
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
      <p className="mt-2 text-sm text-slate-500">Legacy AI works step by step, so each tab opens once the one before it is complete.</p>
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

function useSteps() {
  const { phase, docs, letterStatus, openQs, tab } = useSettle();
  const current = TABS.findIndex((x) => x.id === tab);
  const unlocked = (t: Tab) => t === "documents" || (t === "investigation" ? phase !== "idle" : phase === "done");
  const sent = Object.values(letterStatus).some((v) => v !== "ready");
  const stepDone = (t: Tab) =>
    t === "documents" ? docs.length > 0 && phase !== "idle" : t === "investigation" ? phase === "done" && openQs.length === 0 : t === "actions" ? sent : t === "accounts" ? false : unlocked(t) && TABS.findIndex((x) => x.id === t) < current;
  return { unlocked, stepDone };
}

function StepIntro({ tab }: { tab: Tab }) {
  const i = TABS.findIndex((t) => t.id === tab);
  const t = TABS[i];
  return (
    <section className="mb-7 max-w-3xl">
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-600">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
        Step {i + 1} of {TABS.length} · {t.eyebrow}
      </div>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-emerald-800 sm:text-[34px] sm:leading-[42px]">{t.title}</h1>
      <p className="mt-2 text-base text-slate-600">{t.intro}</p>
    </section>
  );
}

function StepFooter() {
  const { tab, setTab, phase, isDemo, docs, canInvestigate, runInvestigation, loadDemoAndRun, skipAnimation } = useSettle();
  const { unlocked } = useSteps();
  const i = TABS.findIndex((t) => t.id === tab);
  const prev = TABS[i - 1];
  const next = TABS[i + 1];
  const go = (t: Tab) => {
    setTab(t);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  let label = next ? `Continue to ${next.label}` : "All steps complete";
  let action: (() => void) | null = next && unlocked(next.id) ? () => go(next.id) : null;
  if (tab === "documents" && phase === "idle") {
    if (canInvestigate) {
      label = "Run the AI discovery";
      action = () => {
        runInvestigation();
        go("investigation");
      };
    } else if (isDemo && docs.length === 0) {
      label = "Load demo case & continue";
      action = () => {
        loadDemoAndRun();
        go("investigation");
      };
    }
  } else if (phase === "running" && tab !== "documents") {
    label = "Finish reading";
    action = skipAnimation;
  }
  return (
    <footer className="no-print fixed bottom-0 left-0 right-0 z-40 bg-[#f3f1e2]/95 shadow-[0_-1px_8px_rgba(28,71,116,0.06)] backdrop-blur-xl">
      <div className="mx-auto flex h-20 max-w-7xl items-center justify-between gap-4 px-6">
        <button
          onClick={() => prev && go(prev.id)}
          disabled={!prev}
          className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-emerald-800 transition hover:bg-white/70 disabled:invisible"
        >
          <ArrowLeft className="h-4 w-4" /> Back
        </button>
        <div className="hidden items-center gap-2 text-sm text-slate-500 md:flex">
          <Leaf className="h-4 w-4 text-emerald-500" /> Take your time. You can pause and come back whenever you like.
        </div>
        <button
          onClick={() => action?.()}
          disabled={!action}
          className="flex items-center gap-2 rounded-xl bg-emerald-600 px-6 py-3 text-sm font-semibold text-white shadow-[0_4px_16px_rgba(64,117,173,0.25)] transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:shadow-none"
        >
          <span className="hidden sm:inline">{label}</span>
          <span className="sm:hidden">{label.startsWith("Continue") ? "Continue" : label}</span>
          {next && <ArrowRight className="h-4 w-4" />}
        </button>
      </div>
    </footer>
  );
}
