"use client";

import { useEffect, useRef } from "react";
import {
  ArrowRight, Bot, CircleCheck, FileText, Gift, House, Info, Landmark, Link2, LoaderCircle, Mail, PiggyBank,
  Shield, Briefcase, TriangleAlert, Wallet, MessageCircleQuestion, Check, TrendingDown,
} from "lucide-react";
import { useSettle } from "../store";
import { ExecutorQuestions } from "../ExecutorQuestions";
import { Card, Pill } from "../ui";
import type { LogKind } from "@/lib/demoData";
import { gbp, ukDate } from "@/lib/format";

const KIND_STYLE: Record<LogKind, { icon: React.ReactNode; color: string; label: string }> = {
  read: { icon: <FileText className="h-3.5 w-3.5" />, color: "text-sky-300", label: "PARSE" },
  match: { icon: <Link2 className="h-3.5 w-3.5" />, color: "text-emerald-300", label: "MATCH" },
  flag: { icon: <TriangleAlert className="h-3.5 w-3.5" />, color: "text-amber-300", label: "FLAG" },
  gift: { icon: <Gift className="h-3.5 w-3.5" />, color: "text-fuchsia-300", label: "GIFT" },
  info: { icon: <Info className="h-3.5 w-3.5" />, color: "text-slate-300", label: "INFO" },
  ask: { icon: <MessageCircleQuestion className="h-3.5 w-3.5" />, color: "text-sky-300", label: "ASK" },
  done: { icon: <CircleCheck className="h-3.5 w-3.5" />, color: "text-emerald-300", label: "DONE" },
};

export const ASSET_ICON: Record<string, React.ReactNode> = {
  property: <House className="h-4 w-4" />,
  savings: <PiggyBank className="h-4 w-4" />,
  bank: <Landmark className="h-4 w-4" />,
  life_policy: <Shield className="h-4 w-4" />,
  pension: <Briefcase className="h-4 w-4" />,
  other: <Wallet className="h-4 w-4" />,
};

const CATEGORY_LABEL: Record<string, string> = { property: "Property", savings: "Savings", bank: "Bank account", life_policy: "Life policy", pension: "Pension", other: "Other asset" };

export function InvestigationStage() {
  const { log, logIndex, phase, docs, setDrawer, assets, gifts, revealed, setTab, skipAnimation, estate, aiRun, isDemo, ai, tax, totalLiabilities, openQs } = useSettle();
  const scrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [logIndex]);

  const docName = (id: string) => docs.find((d) => d.id === id)?.fileName.split("_")[0].replace(".pdf", "") ?? id;
  const visibleAssets = assets.filter((a) => revealed.has(a.id));
  const visibleGifts = gifts.filter((g) => revealed.has(g.id));

  const needCheck = visibleAssets.filter((a) => a.value === null || a.status === "pending").length;
  const docLabel = (a: (typeof assets)[number]) => (a.source === "executor" ? "Entered by executor" : docName(a.source.docId));

  return (
    <div className="space-y-6">
    {phase === "done" && (
      <section className="relative overflow-hidden rounded-2xl bg-white p-6 shadow-[0_4px_24px_-4px_rgba(28,71,116,0.10)] animate-[fadeUp_0.4s_ease-out]">
        <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-sky-200/50 blur-3xl" />
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-2xl font-semibold tracking-tight text-emerald-800">
              <span className="relative flex h-3 w-3">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-sky-300 opacity-75" />
                <span className="relative inline-flex h-3 w-3 rounded-full bg-emerald-600" />
              </span>
              {visibleAssets.length} asset{visibleAssets.length === 1 ? "" : "s"} found{needCheck ? `, ${needCheck} need${needCheck === 1 ? "s" : ""} checking` : ", all with values"}
            </div>
            <div className="mt-3 flex flex-wrap gap-2 text-sm">
              <span className="flex items-center gap-1.5 rounded-full bg-[#f3f1e2] px-3 py-1 text-slate-700"><FileText className="h-3.5 w-3.5 text-emerald-600" /> {docs.length} document{docs.length === 1 ? "" : "s"} read</span>
              <span className="flex items-center gap-1.5 rounded-full bg-[#f3f1e2] px-3 py-1 text-slate-700"><Landmark className="h-3.5 w-3.5 text-emerald-600" /> {gbp(tax.estate.grossEstate)} gross assets identified</span>
              <span className="flex items-center gap-1.5 rounded-full bg-[#f3f1e2] px-3 py-1 text-slate-700"><TrendingDown className="h-3.5 w-3.5 text-emerald-600" /> {gbp(totalLiabilities)} deductions found</span>
              {visibleGifts.length > 0 && <span className="flex items-center gap-1.5 rounded-full bg-[#f3f1e2] px-3 py-1 text-slate-700"><Gift className="h-3.5 w-3.5 text-emerald-600" /> {visibleGifts.length} lifetime gift{visibleGifts.length === 1 ? "" : "s"}</span>}
            </div>
          </div>
          <div className="rounded-xl bg-sky-50 px-4 py-3 text-sm text-slate-700">
            {openQs.length ? <><b className="text-emerald-800">{openQs.length} quick question{openQs.length === 1 ? "" : "s"}</b> below</> : <><CircleCheck className="mr-1 inline h-4 w-4 text-emerald-600" />All questions answered</>}
          </div>
        </div>
      </section>
    )}
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
      <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-950 shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
            <Bot className="h-4 w-4 text-emerald-400" /> Live Agent Investigation Log
          </div>
          <div className="flex items-center gap-3">
            {(isDemo ? aiRun.status === "done" || aiRun.status === "running" : true) && (
              <span className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${isDemo || ai.enabled ? "bg-emerald-500/20 text-emerald-300" : "bg-slate-700 text-slate-300"}`}>
                {isDemo ? (aiRun.status === "done" ? `AI CROSS-CHECK · ${aiRun.model?.split(":").pop()}` : "AI cross-checking…") : ai.enabled ? `RULES + AI · ${ai.model}` : "RULES · CITED"}
              </span>
            )}
            {phase === "running" && (
              <button onClick={skipAnimation} className="text-xs text-slate-400 hover:text-slate-200">
                Skip ›
              </button>
            )}
            <span className={`flex items-center gap-1.5 text-xs ${phase === "running" ? "text-emerald-400" : "text-slate-400"}`}>
              <span className={`h-2 w-2 rounded-full ${phase === "running" ? "animate-pulse bg-emerald-400" : phase === "done" ? "bg-emerald-500" : "bg-slate-600"}`} />
              {phase === "running" ? "Investigating" : phase === "done" ? "Complete" : "Idle"}
            </span>
          </div>
        </div>
        <div ref={scrollRef} className="h-[520px] space-y-3 overflow-y-auto px-5 py-4 font-mono text-[13px]">
          {phase === "idle" && <div className="text-slate-500">Run the agent from the Documents tab to start.</div>}
          {log.slice(0, logIndex).map((e, i) => {
            const k = KIND_STYLE[e.kind];
            return (
              <div key={i} className="animate-[fadeUp_0.35s_ease-out]">
                <div className="flex gap-2">
                  <span className="shrink-0 text-slate-600">{String(i + 1).padStart(2, "0")}</span>
                  <span className={`flex shrink-0 items-center gap-1 ${k.color}`}>
                    {k.icon}
                    <span className="w-11 text-[11px] font-semibold">{k.label}</span>
                  </span>
                  <span className="text-slate-100">{e.text}</span>
                </div>
                {(e.detail || e.sources) && (
                  <div className="ml-[88px] mt-1 space-y-1">
                    {e.detail && <div className="text-slate-400">↳ {e.detail}</div>}
                    {e.sources && (
                      <div className="flex flex-wrap gap-1.5">
                        {e.sources.map((s, j) => (
                          <button
                            key={j}
                            onClick={() => setDrawer(s)}
                            className="rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 text-[11px] text-emerald-300 hover:border-emerald-500"
                          >
                            [Source: {docName(s.docId)}]
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
          {phase === "running" && (
            <div className="flex items-center gap-2 text-slate-500">
              <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> reasoning…
            </div>
          )}
        </div>
      </div>

      <div className="space-y-6">
        <Card className="border-emerald-200 bg-emerald-50/50">
          <div className="flex items-center gap-3 px-5 py-4">
            <div className="rounded-lg bg-emerald-600 p-2 text-white">
              <Mail className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-medium uppercase tracking-wide text-emerald-800">Inbound agent email for this estate</div>
              <div className="truncate font-mono text-sm font-semibold text-slate-900">{estate.email}</div>
            </div>
          </div>
        </Card>

        <section>
          <div className="mb-3 flex items-end justify-between">
            <div>
              <h2 className="text-lg font-semibold text-emerald-800">Document audit trail</h2>
              <p className="text-sm text-slate-500">{visibleAssets.length} of {assets.length} assets identified · each one cited to its source</p>
            </div>
          </div>
          <div className="relative space-y-4 pl-8">
            <div className="absolute bottom-3 left-[9px] top-3 w-0.5 rounded bg-slate-200" />
            {visibleAssets.map((a) => {
              const check = a.value === null || a.status === "pending";
              return (
                <div key={a.id} className="relative animate-[fadeUp_0.35s_ease-out]">
                  <div className={`absolute -left-8 top-4 flex h-5 w-5 items-center justify-center rounded-full ring-4 ring-[#f3f1e2] ${check ? "bg-amber-500 text-white" : "bg-emerald-600 text-white"}`}>
                    {check ? <span className="text-[11px] font-bold">!</span> : <Check className="h-3 w-3" />}
                  </div>
                  <div className={`rounded-xl p-4 shadow-[0_4px_20px_-4px_rgba(28,71,116,0.08)] ${check ? "bg-amber-50/70" : "bg-white"}`}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                          <span className={check ? "text-amber-700" : "text-emerald-600"}>{check ? "Needs quick check" : CATEGORY_LABEL[a.category] ?? "Asset"}</span>
                          <span>·</span>
                          <span className="truncate normal-case tracking-normal">{docLabel(a)}</span>
                        </div>
                        <div className="mt-0.5 flex items-center gap-2 font-semibold text-emerald-800">
                          <span className="text-slate-500">{ASSET_ICON[a.category]}</span> {a.institution} — {a.label}
                        </div>
                      </div>
                      {a.value === null ? <Pill tone="pending">Value pending</Pill> : <span className="shrink-0 text-base font-semibold text-emerald-800">{gbp(a.value)}</span>}
                    </div>
                    <p className="mt-1.5 text-sm text-slate-600">{a.note}</p>
                    {a.source !== "executor" && (
                      <button onClick={() => setDrawer(a.source as { docId: string; snippetId?: string })} className="mt-2 text-xs font-medium text-emerald-600 hover:text-emerald-800">
                        View source excerpt ↗
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
            {visibleGifts.map((g) => (
              <div key={g.id} className="relative animate-[fadeUp_0.35s_ease-out]">
                <div className="absolute -left-8 top-4 flex h-5 w-5 items-center justify-center rounded-full bg-amber-400 text-white ring-4 ring-[#f3f1e2]">
                  <Gift className="h-3 w-3" />
                </div>
                <div className="rounded-xl bg-white p-4 shadow-[0_4px_20px_-4px_rgba(28,71,116,0.08)]">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-[11px] font-semibold uppercase tracking-wide text-amber-700">Lifetime gift</div>
                      <div className="font-semibold text-emerald-800">Gift to {g.recipient} — {ukDate(g.date)}</div>
                    </div>
                    <span className="text-base font-semibold text-emerald-800">{gbp(g.value)}</span>
                  </div>
                  <p className="mt-1.5 text-sm text-slate-600">{g.date < `${Number(estate.dateOfDeath.slice(0, 4)) - 7}${estate.dateOfDeath.slice(4)}` ? "Over 7 years before death · exempt" : "Potentially exempt transfer · 7-year rule applies"}</p>
                </div>
              </div>
            ))}
            {visibleAssets.length === 0 && visibleGifts.length === 0 && <div className="rounded-xl bg-white/60 px-5 py-8 text-center text-sm text-slate-400">Findings will appear here as the agent works.</div>}
          </div>
        </section>

        {phase === "done" && assets.length > 0 && (
          <button
            onClick={() => setTab("balance")}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 font-semibold text-white shadow hover:bg-emerald-700"
          >
            View Cited Balance Sheet <ArrowRight className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
    {phase === "done" && <ExecutorQuestions />}
    {phase === "done" && (
      <div className="flex items-center gap-4 rounded-2xl bg-white/70 p-5">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-emerald-600 shadow-sm">
          <PiggyBank className="h-5 w-5" />
        </div>
        <div>
          <div className="text-sm font-semibold text-emerald-800">{tax.totalTax ? `Estimated inheritance tax so far: ${gbp(tax.totalTax)}` : "No inheritance tax due on what we've found so far"}</div>
          <p className="text-sm text-slate-600">
            Net estate {gbp(tax.estate.netEstate)} against available allowances of {gbp(tax.nrb.availableToEstate + tax.rnrb.available)}
            {tax.totalTax ? "." : ` (headroom ${gbp(tax.headroom)}).`} This updates as you answer questions and replies come in.
          </p>
        </div>
      </div>
    )}
    </div>
  );
}
