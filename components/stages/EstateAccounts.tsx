"use client";

import { DraftNote } from "../Advice";
import { CalendarClock, CircleCheck, Lock, Scale, Users } from "lucide-react";
import { useSettle } from "../store";
import { Card, CardHeader } from "../ui";
import { gbp, money, ukDate } from "@/lib/format";
import { ihtDueDate } from "@/lib/taxEngine";

const addDays = (iso: string, d: number) => new Date(Date.parse(`${iso}T12:00:00Z`) + d * 86_400_000).toISOString().slice(0, 10);
const addMonthsEnd = (iso: string, m: number) => {
  const [y, mo] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, mo - 1 + m + 1, 0)).toISOString().slice(0, 10);
};

export function EstateAccounts() {
  const { estate, tax, totalLiabilities, answers, assets } = useSettle();
  const dod = estate.dateOfDeath;
  const probateFee = tax.estate.grossEstate > 5_000 ? 300 : 0;
  const residue = Math.max(0, tax.estate.grossEstate - totalLiabilities - tax.totalTax - probateFee - tax.exemptions.spouse - tax.exemptions.charity);
  const shares = estate.beneficiaries.map((b) => ({ ...b, pct: Number.parseFloat(b.share) }));
  const totalPct = shares.reduce((s, b) => s + (Number.isFinite(b.pct) ? b.pct : 0), 0);
  const pending = tax.estate.pendingAssets.length;
  const today = new Date().toISOString().slice(0, 10);

  const timeline: { date: string; title: string; detail: string }[] = [
    { date: dod, title: "Date of death", detail: "Values for IHT are taken at this date." },
    { date: addDays(dod, 5), title: "Register the death", detail: "Within 5 days in England & Wales. Ask the registrar for Tell Us Once to notify DWP, HMRC, DVLA and the council in one go." },
    { date: addDays(dod, 30), title: "Check home insurance", detail: "Many policies restrict cover once a home is unoccupied for 30–60 days. Tell the insurer now." },
    { date: ihtDueDate(dod), title: `Pay inheritance tax${tax.totalTax ? ` (${money(tax.totalTax)})` : ""}`, detail: tax.totalTax ? "Due by the end of the sixth month after death; HMRC charges interest after this. Use the Direct Payment Scheme (IHT423) to pay from the deceased's accounts." : "No IHT payable on current figures." },
    { date: addMonthsEnd(dod, 12), title: tax.excepted.isExcepted ? "Excepted estate — no IHT400" : "IHT400 account due", detail: tax.excepted.isExcepted ? "Report values in the probate application instead." : "Due within 12 months of the end of the month of death. Apply for probate 20 working days after sending it." },
    { date: "", title: "Statutory notice to creditors", detail: "Place a Deceased Estates notice (The Gazette and a local paper) and wait 2 months before distributing, to protect the executor from unknown debts." },
    { date: "", title: "Final estate accounts & distribution", detail: "Once the grant is issued, assets collected and debts paid, sign off the accounts with the beneficiaries and distribute." },
  ];

  return (
    <div className="space-y-6">
      <DraftNote className="font-medium" />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader icon={<Scale className="h-4 w-4" />} title="Draft estate accounts" subtitle={pending ? `${pending} value(s) still pending — figures will change` : "Based on confirmed values"} />
          <table className="w-full text-sm">
            <tbody>
              {(
                [
                  ["Assets (confirmed values)", tax.estate.grossEstate],
                  ["Debts and funeral costs", -totalLiabilities],
                  ["Inheritance tax", -tax.totalTax],
                  ["Probate application fee (check current fee on gov.uk)", -probateFee],
                  ...(tax.exemptions.spouse ? [["Left to surviving spouse", -tax.exemptions.spouse]] : []),
                  ...(tax.exemptions.charity ? [["Charity legacy", -tax.exemptions.charity]] : []),
                ] as [string, number][]
              ).map(([k, v]) => (
                <tr key={k} className="border-b border-slate-100">
                  <td className="px-5 py-2 text-slate-700">{k}</td>
                  <td className="px-5 py-2 text-right tabular-nums">{v < 0 ? `−${money(-v)}` : money(v)}</td>
                </tr>
              ))}
              <tr className="bg-slate-900 font-semibold text-white">
                <td className="px-5 py-3">Residuary estate to distribute</td>
                <td className="px-5 py-3 text-right tabular-nums">{money(residue)}</td>
              </tr>
            </tbody>
          </table>
          <p className="px-5 py-3 text-xs text-slate-500">Excludes solicitor/valuation fees and pensions paid outside the estate ({assets.filter((a) => a.category === "pension").length} recorded).</p>
        </Card>

        <Card>
          <CardHeader icon={<Users className="h-4 w-4" />} title="Distribution to beneficiaries" subtitle="Residue split by the shares recorded for each beneficiary" />
          {!answers.will ? (
            <div className="flex items-start gap-3 px-5 py-6 text-sm text-slate-600">
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
              Answer the will question on the Agent Log tab first. Who inherits depends on the will, or on the intestacy rules if there isn&apos;t one.
            </div>
          ) : (
            <>
              <ul className="divide-y divide-slate-100 text-sm">
                {shares.map((b) => (
                  <li key={b.id} className="flex items-center justify-between px-5 py-3">
                    <div>
                      <div className="font-medium text-slate-900">{b.name}</div>
                      <div className="text-xs text-slate-500">{b.relationship || "Beneficiary"} · {b.share || "share not set"}</div>
                    </div>
                    <div className="font-semibold tabular-nums">{Number.isFinite(b.pct) ? gbp((residue * b.pct) / 100, 2) : "—"}</div>
                  </li>
                ))}
              </ul>
              {Math.abs(totalPct - 100) > 0.01 && <p className="px-5 py-3 text-xs text-amber-700">Shares add up to {totalPct}%, not 100%. Check the will.</p>}
            </>
          )}
        </Card>
      </div>

      <Card>
        <CardHeader icon={<CalendarClock className="h-4 w-4" />} title="Executor timeline" subtitle={`Key deadlines from the date of death (${ukDate(dod)})`} />
        <ol className="space-y-0 px-5 py-4">
          {timeline.map((t, i) => {
            const past = t.date && t.date < today;
            return (
              <li key={t.title} className="relative flex gap-4 pb-5 last:pb-0">
                {i < timeline.length - 1 && <span className="absolute left-[9px] top-6 h-full w-px bg-slate-200" />}
                {past ? <CircleCheck className="relative mt-0.5 h-5 w-5 shrink-0 text-emerald-600" /> : <span className="relative mt-1 h-[18px] w-[18px] shrink-0 rounded-full border-2 border-slate-300 bg-white" />}
                <div className="text-sm">
                  <div className="font-medium text-slate-900">
                    {t.title}
                    {t.date && <span className={`ml-2 rounded px-1.5 py-0.5 text-xs font-normal ${past ? "bg-slate-100 text-slate-500" : "bg-amber-50 text-amber-800"}`}>{ukDate(t.date)}</span>}
                  </div>
                  <div className="text-slate-500">{t.detail}</div>
                </div>
              </li>
            );
          })}
        </ol>
      </Card>
    </div>
  );
}
