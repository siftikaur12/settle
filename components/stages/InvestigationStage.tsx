"use client";

import { useEffect, useRef } from "react";
import {
  ArrowRight, Bot, CircleCheck, FileText, Gift, House, Info, Landmark, Link2, LoaderCircle, Mail, PiggyBank,
  Shield, Briefcase, TriangleAlert, Wallet, MessageCircleQuestion,
} from "lucide-react";
import { useSettle } from "../store";
import { ExecutorQuestions } from "../ExecutorQuestions";
import { Card, CardHeader, Pill } from "../ui";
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

export function InvestigationStage() {
  const { log, logIndex, phase, docs, setDrawer, assets, gifts, revealed, setTab, skipAnimation, estate, aiRun, isDemo, ai } = useSettle();
  const scrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [logIndex]);

  const docName = (id: string) => docs.find((d) => d.id === id)?.fileName.split("_")[0].replace(".pdf", "") ?? id;
  const visibleAssets = assets.filter((a) => revealed.has(a.id));
  const visibleGifts = gifts.filter((g) => revealed.has(g.id));

  return (
    <div className="space-y-6">
    <div className="grid gap-6 lg:grid-cols-[1.25fr_1fr]">
      <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-950 shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
            <Bot className="h-4 w-4 text-emerald-400" /> Live Agent Investigation Log
          </div>
          <div className="flex items-center gap-3">
            <span className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${(isDemo ? aiRun.status === "done" : ai.enabled) ? "bg-emerald-500/20 text-emerald-300" : "bg-slate-700 text-slate-300"}`}>
              {isDemo
                ? aiRun.status === "done"
                  ? `AI · ${aiRun.model?.split(":").pop()}${aiRun.note ? " · cached" : ""}`
                  : aiRun.status === "running"
                    ? "AI · reasoning…"
                    : aiRun.status === "failed"
                      ? "SCRIPTED · no AI key"
                      : "AI"
                : ai.enabled
                  ? `AI · ${ai.model}`
                  : "RULES · no AI key"}
            </span>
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

        <Card>
          <CardHeader icon={<Landmark className="h-4 w-4" />} title="Asset Discovery" subtitle={`${visibleAssets.length} of ${assets.length} assets identified`} />
          <ul className="divide-y divide-slate-100">
            {visibleAssets.map((a) => (
              <li key={a.id} className="flex items-center gap-3 px-5 py-3 animate-[fadeUp_0.35s_ease-out]">
                <div className="rounded-lg bg-slate-100 p-2 text-slate-600">{ASSET_ICON[a.category]}</div>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium text-slate-900">
                    {a.institution} — {a.label}
                  </div>
                  <div className="truncate text-xs text-slate-500">{a.note}</div>
                </div>
                {a.value === null ? <Pill tone="pending">Value pending</Pill> : <span className="text-sm font-semibold text-slate-900">{gbp(a.value)}</span>}
              </li>
            ))}
            {visibleGifts.map((g) => (
              <li key={g.id} className="flex items-center gap-3 bg-fuchsia-50/40 px-5 py-3 animate-[fadeUp_0.35s_ease-out]">
                <div className="rounded-lg bg-fuchsia-100 p-2 text-fuchsia-700">
                  <Gift className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium text-slate-900">Gift to {g.recipient} — {ukDate(g.date)}</div>
                  <div className="text-xs text-slate-500">{g.date < `${Number(estate.dateOfDeath.slice(0, 4)) - 7}${estate.dateOfDeath.slice(4)}` ? "Over 7 years before death · exempt" : "Potentially Exempt Transfer · 7-year rule applies"}</div>
                </div>
                <span className="text-sm font-semibold text-slate-900">{gbp(g.value)}</span>
              </li>
            ))}
            {visibleAssets.length === 0 && visibleGifts.length === 0 && <li className="px-5 py-8 text-center text-sm text-slate-400">Findings will appear here as the agent works.</li>}
          </ul>
        </Card>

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
    </div>
  );
}
