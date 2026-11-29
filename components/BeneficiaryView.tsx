"use client";

import { BadgeCheck, CircleCheck, Clock, Lock, Users } from "lucide-react";
import { useSettle } from "./store";
import { Card, CardHeader, Pill } from "./ui";
import { ASSET_ICON } from "./stages/InvestigationStage";
import { STATUS_LABEL } from "./stages/ActionCentre";
import { Stat } from "./stages/BalanceSheetStage";
import { gbp, ukDate, money } from "@/lib/format";

export function BeneficiaryView() {
  const { assets, tax, letters, letterStatus, activity, phase, estate } = useSettle();
  const verified = Object.values(letterStatus).filter((s) => s === "verified").length;
  const sent = Object.values(letterStatus).some((s) => s !== "ready");
  const milestones = [
    { label: "Documents gathered", done: assets.length > 0 },
    { label: "Assets identified", done: phase === "done" },
    { label: "Inheritance tax position calculated", done: phase === "done" },
    { label: "Institutions notified", done: sent },
    { label: "All valuations confirmed", done: letters.length > 0 && verified === letters.length },
    { label: "Probate application & distribution", done: false },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white px-6 py-5 shadow-sm">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-700">
            <Users className="h-4 w-4" /> Shared family status page
          </div>
          <h2 className="mt-1 text-2xl font-semibold text-slate-900">Estate of {estate.name}</h2>
          <p className="text-sm text-slate-500">Died {ukDate(estate.dateOfDeath)} · Executor: {estate.executor}</p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1.5 text-sm font-medium text-slate-700">
          <Lock className="h-4 w-4" /> Read-only view
        </span>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Confirmed estate value" value={gbp(tax.estate.grossEstate)} />
        <Stat label="Inheritance tax due" value={money(tax.totalTax)} tone="emerald" />
        <Stat label="Institutions confirmed" value={`${verified} of ${letters.length}`} tone="amber" />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_1.2fr]">
        <Card>
          <CardHeader icon={<CircleCheck className="h-4 w-4" />} title="Progress" />
          <ol className="space-y-3 px-5 py-4">
            {milestones.map((m) => (
              <li key={m.label} className="flex items-center gap-3 text-sm">
                {m.done ? <CircleCheck className="h-5 w-5 text-emerald-600" /> : <span className="h-5 w-5 rounded-full border-2 border-slate-300" />}
                <span className={m.done ? "text-slate-900" : "text-slate-500"}>{m.label}</span>
              </li>
            ))}
          </ol>
        </Card>

        <Card>
          <CardHeader icon={<BadgeCheck className="h-4 w-4" />} title="Assets & institutions" />
          <ul className="divide-y divide-slate-100 text-sm">
            {assets.map((a) => {
              const inst = letters.find((l) => l.assetId === a.id);
              return (
                <li key={a.id} className="flex items-center gap-3 px-5 py-2.5">
                  <span className="text-slate-500">{ASSET_ICON[a.category]}</span>
                  <span className="flex-1 text-slate-800">{a.institution}</span>
                  {inst && <Pill tone={letterStatus[a.id]}>{STATUS_LABEL[letterStatus[a.id]]}</Pill>}
                  <span className="w-24 text-right font-semibold tabular-nums">{a.value === null ? <span className="font-normal text-amber-700">Pending</span> : gbp(a.value)}</span>
                </li>
              );
            })}
            {assets.length === 0 && <li className="px-5 py-6 text-center text-slate-400">Nothing shared yet.</li>}
          </ul>
        </Card>
      </div>

      <Card>
        <CardHeader icon={<Users className="h-4 w-4" />} title="Beneficiaries" subtitle="As recorded by the executor" />
        <ul className="divide-y divide-slate-100 text-sm">
          {estate.beneficiaries.map((b) => (
            <li key={b.id} className="flex items-center gap-3 px-5 py-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-50 text-xs font-semibold text-emerald-700">
                {b.name.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase()}
              </span>
              <span className="flex-1">
                <span className="block font-medium text-slate-900">{b.name}</span>
                <span className="block text-xs text-slate-500">{b.relationship}</span>
              </span>
              {b.share && <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">{b.share}</span>}
            </li>
          ))}
          {estate.beneficiaries.length === 0 && <li className="px-5 py-6 text-center text-slate-400">No beneficiaries recorded.</li>}
        </ul>
      </Card>

      <Card>
        <CardHeader icon={<Clock className="h-4 w-4" />} title="Recent updates" />
        <ul className="divide-y divide-slate-100 text-sm">
          {activity.map((a, i) => (
            <li key={i} className="flex gap-4 px-5 py-2.5">
              <span className="w-20 shrink-0 font-mono text-xs text-slate-400">{a.time}</span>
              <span className="text-slate-700">{a.text}</span>
            </li>
          ))}
          {activity.length === 0 && <li className="px-5 py-6 text-center text-slate-400">No updates yet.</li>}
        </ul>
      </Card>
      <p className="text-center text-xs text-slate-400">Account numbers, letters and executor tools are hidden from beneficiaries.</p>
    </div>
  );
}
