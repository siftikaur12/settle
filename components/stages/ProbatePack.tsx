"use client";

import { CircleAlert, CircleCheck, FileCheck2, Printer, Circle } from "lucide-react";
import { useSettle } from "../store";
import { Card, CardHeader, Pill } from "../ui";
import { gbp, ukDate, money } from "@/lib/format";
import { ihtDueDate } from "@/lib/taxEngine";
import { hasWill } from "@/lib/questions";
import { useState } from "react";
import { AdviceBanner, DraftNote, ProfessionalAdviceCard } from "../Advice";

export function ProbatePack() {
  const { estate, assets, gifts, tax, liabilities, totalLiabilities, answers, inputs, openQs } = useSettle();
  const excepted = tax.excepted.isExcepted;
  const [ack, setAck] = useState(false);
  const funeral = liabilities.filter((l) => l.id === "funeral" || /funeral/i.test(l.label)).reduce((s, l) => s + (l.amount ?? 0), 0);
  const debts = totalLiabilities - funeral;
  const recentGifts = tax.gifts.filter((g) => g.withinSevenYears);
  const accounts = assets.filter((a) => a.category === "bank" || (a.category === "savings" && !/shareholding/i.test(a.label)));
  const shares = assets.filter((a) => /shareholding/i.test(a.label));
  const will = answers.will;
  const form = will === undefined ? "PA1P (will) or PA1A (no will)" : hasWill(will) ? "PA1P — probate application (there is a will)" : "PA1A — application for letters of administration (no will)";

  const schedules: { code: string; name: string; applies: boolean; why: string }[] = [
    { code: "IHT402", name: "Claim to transfer unused nil-rate band", applies: tax.nrb.transferred > 0, why: tax.nrb.transferred ? `${gbp(tax.nrb.transferred)} claimed from late spouse` : "No transferred NRB claimed" },
    { code: "IHT403", name: "Gifts and other transfers of value", applies: gifts.length > 0, why: gifts.length ? `${gifts.length} gift(s) in the 7-year lookback` : "No gifts recorded" },
    { code: "IHT405", name: "Houses, land, buildings and interests in land", applies: inputs.residenceValue > 0, why: inputs.residenceValue ? `Main residence ${gbp(inputs.residenceValue)}` : "No property" },
    { code: "IHT406", name: "Bank and building society accounts and National Savings & Investments", applies: accounts.length > 0, why: `${accounts.length} account(s)` },
    { code: "IHT409", name: "Pensions", applies: assets.some((a) => a.category === "pension"), why: tax.pensionRule.deathBeforeInclusionDate ? "Declare pensions; unused funds outside estate (death before 6 Apr 2027)" : "Unused pension funds included" },
    { code: "IHT410", name: "Life assurance and annuities", applies: assets.some((a) => a.category === "life_policy"), why: assets.filter((a) => a.category === "life_policy").map((a) => a.institution).join(", ") || "None" },
    { code: "IHT411", name: "Listed stocks and shares", applies: shares.length > 0, why: shares.length ? shares.map((s) => s.institution).join(", ") : "None" },
    { code: "IHT435", name: "Residence nil-rate band", applies: tax.rnrb.eligible, why: tax.rnrb.eligible ? `${gbp(tax.rnrb.available)} claimed — home to direct descendants` : "Not claimed" },
    { code: "IHT436", name: "Claim to transfer unused residence nil-rate band", applies: tax.rnrb.eligible && tax.rnrb.transferred > 0, why: tax.rnrb.transferred ? `${gbp(tax.rnrb.transferred)} claimed from late spouse` : "No transferred RNRB claimed" },
  ];

  const summary: [string, number, string?][] = [
    ["Gross estate (confirmed values)", tax.estate.grossEstate],
    ["Funeral expenses", -funeral],
    ["Debts owed at death", -debts],
    ["Net estate", tax.estate.netEstate, "strong"],
    ["Exempt: left to spouse / civil partner", -tax.exemptions.spouse],
    ["Exempt: left to charity", -tax.exemptions.charity],
    ["Chargeable lifetime gifts", tax.totalChargeableGifts],
    ["Nil-rate band available to estate", tax.nrb.availableToEstate],
    ["  of which transferred from spouse (IHT402)", tax.nrb.transferred],
    ["Residence nil-rate band (IHT435)", tax.rnrb.available],
    ["  of which transferred from spouse (IHT436)", tax.rnrb.transferred],
    ["Taxable estate", tax.taxableEstate, "strong"],
    ["Inheritance tax payable", tax.totalTax, "strong"],
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">Probate pack — Estate of {estate.name}</h2>
          <p className="text-sm text-slate-500">Draft figures to copy into the official HMRC and HMCTS forms. Check everything before submitting.</p>
          <DraftNote className="mt-1 font-medium" />
        </div>
        <div className="no-print flex max-w-sm flex-col items-end gap-2">
          <label className="flex cursor-pointer items-start gap-2 text-xs text-slate-600">
            <input type="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)} className="mt-0.5 accent-[#4075AD]" />
            I understand these are draft figures, I&apos;ll check them before submitting, and Legacy AI isn&apos;t giving legal or tax advice.
          </label>
          <button onClick={() => window.print()} disabled={!ack} title={ack ? undefined : "Tick the box above first"} className="flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-300">
            <Printer className="h-4 w-4" /> Print / save as PDF
          </button>
        </div>
      </div>

      <AdviceBanner />

      {(openQs.length > 0 || tax.estate.pendingAssets.length > 0) && (
        <div className="flex gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-5 py-4 text-sm text-amber-900">
          <CircleAlert className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <strong>Not ready to file.</strong>{" "}
            {tax.estate.pendingAssets.length > 0 && `${tax.estate.pendingAssets.length} value(s) still awaiting institution replies. `}
            {openQs.length > 0 && `${openQs.length} agent question(s) unanswered (Agent Log tab).`}
          </div>
        </div>
      )}

      <Card className={excepted ? "border-emerald-200" : "border-slate-300"}>
        <CardHeader icon={<FileCheck2 className="h-4 w-4" />} title={excepted ? "Route: excepted estate" : "Route: full IHT400 account"} subtitle={tax.excepted.form} />
        <ol className="list-decimal space-y-1.5 px-10 py-4 text-sm text-slate-700">
          {excepted ? (
            <>
              <li>No IHT400 needed. Give the gross and net estate values in the probate application.</li>
              <li>Apply for probate (online at gov.uk, or paper form {form.split(" ")[0]}).</li>
            </>
          ) : (
            <>
              <li>Complete IHT400 with the schedules ticked below and send it to HMRC.</li>
              {tax.totalTax > 0 && (
                <li>
                  Pay {money(tax.totalTax)} IHT (or the first instalment on property) — due by <strong>{ukDate(ihtDueDate(estate.dateOfDeath))}</strong>; interest runs after that. The accounts are frozen, so use HMRC&apos;s Direct Payment Scheme (form IHT423) to have the banks pay HMRC directly.
                </li>
              )}
              <li>Wait 20 working days after sending IHT400, then apply for probate (online at gov.uk, or {form.split(" ")[0]}).</li>
            </>
          )}
        </ol>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="IHT400 summary" subtitle={`Death on ${ukDate(estate.dateOfDeath)} · 2026/27 thresholds`} />
          <table className="w-full text-sm">
            <tbody>
              {summary.map(([label, v, strong]) => (
                <tr key={label} className={`border-b border-slate-100 last:border-0 ${strong ? "font-semibold" : ""}`}>
                  <td className="whitespace-pre px-5 py-2 text-slate-700">{label}</td>
                  <td className="px-5 py-2 text-right tabular-nums">{v < 0 ? `−${gbp(-v, 2)}` : gbp(v, 2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>

        <Card>
          <CardHeader title="Schedules to attach" subtitle={excepted ? "Not needed for an excepted estate (shown for reference)" : "Based on the assets and answers recorded"} />
          <ul className="divide-y divide-slate-100 text-sm">
            {schedules.map((s) => (
              <li key={s.code} className="flex items-start gap-3 px-5 py-2.5">
                {s.applies ? <CircleCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /> : <Circle className="mt-0.5 h-4 w-4 shrink-0 text-slate-300" />}
                <div className={s.applies ? "" : "text-slate-400"}>
                  <span className="font-mono font-semibold">{s.code}</span> {s.name}
                  <div className="text-xs text-slate-500">{s.why}</div>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <Card>
        <CardHeader title="IHT403 — gifts in the 7 years before death" />
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
              <th className="px-5 py-2 font-medium">Date</th>
              <th className="px-3 py-2 font-medium">Recipient</th>
              <th className="px-3 py-2 font-medium">Description</th>
              <th className="px-3 py-2 text-right font-medium">Value</th>
              <th className="px-3 py-2 text-right font-medium">Annual exemptions</th>
              <th className="px-5 py-2 text-right font-medium">Chargeable</th>
            </tr>
          </thead>
          <tbody>
            {recentGifts.length === 0 && (
              <tr>
                <td colSpan={6} className="px-5 py-3 text-slate-500">No gifts within 7 years{answers.otherGifts === "none" ? " (executor confirmed)" : ""}</td>
              </tr>
            )}
            {recentGifts.map((g) => (
              <tr key={g.id} className="border-b border-slate-100 last:border-0">
                <td className="px-5 py-2">{ukDate(g.date)}</td>
                <td className="px-3 py-2">{g.recipient}</td>
                <td className="px-3 py-2 text-slate-600">{gifts.find((x) => x.id === g.id)?.reference || "Gift"}</td>
                <td className="px-3 py-2 text-right tabular-nums">{gbp(g.value, 2)}</td>
                <td className="px-3 py-2 text-right tabular-nums">−{gbp(g.annualExemptionCurrentYear + g.annualExemptionCarriedForward, 2)}</td>
                <td className="px-5 py-2 text-right font-semibold tabular-nums">{gbp(g.chargeableValue, 2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <Card>
        <CardHeader title="IHT406 — bank, building society and NS&I accounts" />
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
              <th className="px-5 py-2 font-medium">Institution</th>
              <th className="px-3 py-2 font-medium">Account / reference</th>
              <th className="px-3 py-2 font-medium">Status</th>
              <th className="px-5 py-2 text-right font-medium">Value at date of death</th>
            </tr>
          </thead>
          <tbody>
            {accounts.length === 0 && (
              <tr>
                <td colSpan={4} className="px-5 py-3 text-slate-500">No accounts recorded</td>
              </tr>
            )}
            {accounts.map((a) => (
              <tr key={a.id} className="border-b border-slate-100 last:border-0">
                <td className="px-5 py-2 font-medium">{a.institution}</td>
                <td className="px-3 py-2 text-slate-600">{a.label}</td>
                <td className="px-3 py-2"><Pill tone={a.status}>{a.status === "verified" ? `Confirmed by ${a.institution}` : a.status === "pending" ? "Pending" : "Per statement — confirm with bank"}</Pill></td>
                <td className="px-5 py-2 text-right tabular-nums">{a.value === null ? "[Pending]" : gbp(a.value, 2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <Card>
        <CardHeader title={`Probate application draft — ${form}`} subtitle="Pre-filled answers to copy into the online service or paper form" />
        <dl className="grid gap-x-8 gap-y-3 px-5 py-4 text-sm sm:grid-cols-2">
          {[
            ["Deceased's full name", estate.name],
            ["Last permanent address", estate.address || "—"],
            ["Date of death", ukDate(estate.dateOfDeath)],
            ["Was there a will?", will === undefined ? "Not yet answered" : hasWill(will) ? "Yes — original will to be sent with application" : "No"],
            ["Applicant", `${estate.executor}${estate.executorEmail ? ` · ${estate.executorEmail}` : ""}`],
            ["Applicant's role", will === undefined ? "Executor / administrator" : hasWill(will) ? "Executor named in the will" : "Administrator (next of kin)"],
            ["Inheritance tax", excepted ? "Excepted estate — no IHT400" : `IHT400 sent to HMRC${tax.totalTax ? ` · ${money(tax.totalTax)} payable` : " · no tax payable"}`],
            ["Gross value of estate", gbp(tax.estate.grossEstate, 2)],
            ["Net value of estate", gbp(tax.estate.netEstate, 2)],
            ["Beneficiaries (for your records)", will === undefined ? "Shown once the will question is answered" : estate.beneficiaries.map((b) => `${b.name}${b.share ? ` (${b.share})` : ""}`).join(", ") || "—"],
          ].map(([k, v]) => (
            <div key={k}>
              <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">{k}</dt>
              <dd className="text-slate-900">{v}</dd>
            </div>
          ))}
        </dl>
      </Card>

      <ProfessionalAdviceCard />
    </div>
  );
}
