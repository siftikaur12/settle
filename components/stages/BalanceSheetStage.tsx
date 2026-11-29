"use client";

import { ArrowRight, Gift, Scale } from "lucide-react";
import { useSettle } from "../store";
import { Card, CardHeader, Pill, SourceBadge } from "../ui";
import { ASSET_ICON } from "./InvestigationStage";
import { gbp, ukDate } from "@/lib/format";

export function BalanceSheetStage() {
  const { assets, gifts, setDrawer, tax, flashAsset, setTab, view, liabilities, totalLiabilities, openQs } = useSettle();
  const readOnly = view === "beneficiary";
  const known = assets.reduce((s, a) => s + (a.value ?? 0), 0);
  const pending = assets.filter((a) => a.value === null).length;
  const excluded = new Set(tax.estate.excludedAssets.map((a) => a.id));

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Confirmed assets" value={gbp(known)} />
        <Stat label="Values pending" value={`${pending} item${pending === 1 ? "" : "s"}`} tone="amber" />
        <Stat label="Liabilities" value={gbp(totalLiabilities)} />
      </div>

      <Card>
        <CardHeader icon={<Scale className="h-4 w-4" />} title="Cited Estate Balance Sheet" subtitle="Every figure links to the exact source snippet" />
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                <th className="px-5 py-2.5 font-medium">Item</th>
                <th className="px-3 py-2.5 font-medium">Status</th>
                <th className="px-3 py-2.5 font-medium">IHT treatment</th>
                <th className="px-3 py-2.5 text-right font-medium">Value</th>
                <th className="px-5 py-2.5 text-right font-medium">Evidence</th>
              </tr>
            </thead>
            <tbody>
              <SectionRow label="Assets" />
              {assets.length === 0 && (
                <tr className="border-b border-slate-100">
                  <td colSpan={5} className="px-5 py-3 text-slate-500">No assets recorded yet</td>
                </tr>
              )}
              {assets.map((a) => (
                <tr key={a.id} className={`border-b border-slate-100 transition-colors duration-700 ${flashAsset === a.id ? "bg-emerald-100" : "hover:bg-slate-50"}`}>
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-3">
                      <span className="text-slate-500">{ASSET_ICON[a.category]}</span>
                      <div>
                        <div className="font-medium text-slate-900">{a.institution}</div>
                        <div className="text-xs text-slate-500">{a.label}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-3">
                    <Pill tone={a.status}>{a.status === "pending" ? "Pending" : a.status === "verified" ? `Confirmed by ${a.institution}` : "Confirmed"}</Pill>
                  </td>
                  <td className="px-3 py-3 text-xs text-slate-600">
                    {excluded.has(a.id) ? <Pill tone="excluded">Outside estate (pre-Apr 2027)</Pill> : a.category === "property" ? "In estate · RNRB eligible" : "In estate"}
                  </td>
                  <td className="px-3 py-3 text-right font-semibold tabular-nums text-slate-900">
                    {a.value === null ? <span className="font-normal text-amber-700">[Pending]</span> : gbp(a.value)}
                  </td>
                  <td className="px-5 py-3 text-right">
                    <SourceBadge onClick={() => setDrawer(a.source === "executor" ? { executor: true, assetId: a.id } : a.source)} />
                  </td>
                </tr>
              ))}
              <SectionRow label="Liabilities (deductible)" />
              {liabilities.length === 0 && (
                <tr className="border-b border-slate-100">
                  <td colSpan={5} className="px-5 py-3 text-slate-500">
                    No liabilities recorded yet{openQs.includes("funeral") || openQs.includes("bills") ? " — answer the agent's funeral and final-bills questions on the Agent Log tab" : ""}
                  </td>
                </tr>
              )}
              {liabilities.map((l) => (
                <tr key={l.id} className="border-b border-slate-100">
                  <td className="px-5 py-3">
                    <div className="font-medium text-slate-900">{l.label}</div>
                    <div className="text-xs text-slate-500">{l.detail}</div>
                  </td>
                  <td className="px-3 py-3"><Pill tone={l.amount === null ? "pending" : "confirmed"}>{l.amount === null ? "Pending" : l.source === "executor" ? "Executor" : "Extracted"}</Pill></td>
                  <td className="px-3 py-3 text-xs text-slate-600">Deducted from estate</td>
                  <td className="px-3 py-3 text-right font-semibold tabular-nums">{l.amount === null ? <span className="font-normal text-amber-700">[Pending]</span> : `−${gbp(l.amount, 2)}`}</td>
                  <td className="px-5 py-3 text-right">
                    <SourceBadge onClick={() => setDrawer(l.source === "executor" ? { executor: true } : l.source)} />
                  </td>
                </tr>
              ))}
              <SectionRow label="Lifetime gifts (7-year lookback)" />
              {gifts.length === 0 && (
                <tr className="border-b border-slate-100">
                  <td colSpan={5} className="px-5 py-3 text-slate-500">No lifetime gifts recorded</td>
                </tr>
              )}
              {gifts.map((g) => {
                const r = tax.gifts.find((x) => x.id === g.id);
                return (
                  <tr key={g.id} className="border-b border-slate-100">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <Gift className="h-4 w-4 text-fuchsia-600" />
                        <div>
                          <div className="font-medium text-slate-900">Gift to {g.recipient}</div>
                          <div className="text-xs text-slate-500">{ukDate(g.date)}{g.reference ? ` · “${g.reference}”` : ""}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3"><Pill tone={r?.withinSevenYears ? "confirmed" : "excluded"}>{r?.withinSevenYears ? "PET" : "Exempt (7+ yrs)"}</Pill></td>
                    <td className="px-3 py-3 text-xs text-slate-600">Chargeable after exemptions: <strong>{gbp(r?.chargeableValue ?? 0)}</strong></td>
                    <td className="px-3 py-3 text-right font-semibold tabular-nums">{gbp(g.value)}</td>
                    <td className="px-5 py-3 text-right">
                      <SourceBadge onClick={() => setDrawer(g.source === "executor" ? { executor: true } : g.source)} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="bg-slate-900 text-white">
                <td className="px-5 py-3 font-semibold" colSpan={3}>
                  Gross estate for IHT (confirmed values)
                </td>
                <td className="px-3 py-3 text-right text-lg font-bold tabular-nums">{gbp(tax.estate.grossEstate)}</td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
      </Card>

      {!readOnly && (
        <button onClick={() => setTab("tax")} className="ml-auto flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 font-semibold text-white shadow hover:bg-emerald-700">
          Run IHT Rules Engine <ArrowRight className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}

function SectionRow({ label }: { label: string }) {
  return (
    <tr className="bg-slate-50/70">
      <td colSpan={5} className="px-5 py-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
        {label}
      </td>
    </tr>
  );
}

export function Stat({ label, value, tone }: { label: string; value: string; tone?: "amber" | "emerald" }) {
  return (
    <Card className="px-5 py-4">
      <div className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</div>
      <div className={`mt-1 text-2xl font-bold tabular-nums ${tone === "amber" ? "text-amber-700" : tone === "emerald" ? "text-emerald-700" : "text-slate-900"}`}>{value}</div>
    </Card>
  );
}
