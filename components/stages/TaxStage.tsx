"use client";

import { ArrowRight, Bot, Calculator, CircleCheck, CircleAlert, Gift, MessageSquare, Sparkles, TriangleAlert, Zap } from "lucide-react";
import { useSettle } from "../store";
import { Card, CardHeader } from "../ui";
import { EstateInputsPanel } from "./UploadStage";
import { AdviceBanner, DRAFT_NOTE } from "../Advice";
import { IHT, ihtDueDate } from "@/lib/taxEngine";
import { durationText, gbp, ukDate, money } from "@/lib/format";
import { VALUATION_LABEL } from "@/lib/questions";

export function TaxStage() {
  const { tax, engineRuns, compareChatbot, setCompareChatbot, setTab, view, estate, isDemo, assets, openQs, answers } = useSettle();
  const readOnly = view === "beneficiary";
  const gift = tax.gifts[0];
  const pensions = assets.filter((a) => a.category === "pension").map((a) => a.institution);
  const recentGifts = tax.gifts.filter((g) => g.withinSevenYears);

  const rows: { label: string; value: string; op?: string; strong?: boolean; note?: string }[] = [
    { label: "Gross estate (confirmed values)", value: gbp(tax.estate.grossEstate) },
    { label: "Liabilities", value: gbp(tax.estate.liabilities), op: "−" },
    { label: "Net estate", value: gbp(tax.estate.netEstate), op: "=", strong: true },
    ...(tax.exemptions.spouse ? [{ label: "Left to surviving spouse (exempt)", value: gbp(tax.exemptions.spouse), op: "−" }] : []),
    ...(tax.exemptions.charity ? [{ label: "Left to charity (exempt)", value: gbp(tax.exemptions.charity), op: "−", note: tax.charity.qualifiesForReducedRate ? `At least 10% of the ${gbp(tax.charity.baseline)} baseline → 36% rate applies` : `Below 10% of the ${gbp(tax.charity.baseline)} baseline → 40% rate` }] : []),
    {
      label: "Residence Nil-Rate Band",
      value: gbp(tax.rnrb.available),
      op: "−",
      note: tax.rnrb.eligible
        ? `${gbp(tax.rnrb.own)}${tax.rnrb.transferred ? ` + ${gbp(tax.rnrb.transferred)} transferred from spouse` : ""}, capped at the home's value${tax.rnrb.taperReduction ? `, tapered by ${gbp(tax.rnrb.taperReduction)} (estate over £2m)` : " · no taper (estate under £2m)"}`
        : "Not available — home not passing to direct descendants",
    },
    {
      label: "Nil-Rate Band available",
      value: gbp(tax.nrb.availableToEstate),
      op: "−",
      note: `${gbp(tax.nrb.base)}${tax.nrb.transferred ? ` + ${gbp(tax.nrb.transferred)} transferred from spouse` : ""}${tax.nrb.usedByGifts ? ` − ${gbp(tax.nrb.usedByGifts)} used by gifts` : " · untouched by gifts"}`,
    },
    { label: "Taxable estate", value: gbp(tax.taxableEstate), op: "=", strong: true },
    { label: `Estate tax at ${tax.charity.rate * 100}%`, value: gbp(tax.estateTax, tax.estateTax % 1 ? 2 : 0), op: "×" },
    { label: "Tax on failed gifts (after taper)", value: gbp(tax.giftTax), op: "+" },
  ];

  return (
    <div className="space-y-6">
      <AdviceBanner />
      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-6">
          <Card className="overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-4 bg-gradient-to-br from-slate-900 to-slate-800 px-6 py-5 text-white">
              <div>
                <div className="text-xs font-medium uppercase tracking-wider text-slate-400">Total Inheritance Tax due</div>
                <div key={tax.totalTax} className="text-4xl font-bold tabular-nums animate-[fadeUp_0.4s_ease-out]">{money(tax.totalTax)}</div>
                <div className="mt-1 text-xs text-slate-400">{DRAFT_NOTE}</div>
                <div className="mt-1 text-sm text-slate-300">
                  {tax.totalTax === 0 ? `Headroom remaining: ${gbp(tax.headroom)}` : `Due by ${ukDate(ihtDueDate(estate.dateOfDeath))} (end of the sixth month after death) · interest after that`}
                </div>
              </div>
              <div className="space-y-2 text-right">
                {tax.excepted.isExcepted ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-3 py-1 text-sm font-semibold text-emerald-300 ring-1 ring-emerald-400/40">
                    <CircleCheck className="h-4 w-4" /> Excepted Estate
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/20 px-3 py-1 text-sm font-semibold text-amber-200 ring-1 ring-amber-400/40">
                    <CircleAlert className="h-4 w-4" /> Not excepted — IHT400 required
                  </span>
                )}
                <div key={engineRuns.count} className="flex items-center justify-end gap-1.5 text-xs text-slate-400 animate-[fadeUp_0.4s_ease-out]">
                  <Zap className="h-3 w-3 text-emerald-400" /> Engine run #{engineRuns.count} · {engineRuns.at}
                </div>
              </div>
            </div>
            <div className="px-6 py-4">
              <table className="w-full text-sm">
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.label} className={`border-b border-slate-100 last:border-0 ${r.strong ? "font-semibold" : ""}`}>
                      <td className="w-6 py-2 font-mono text-slate-400">{r.op}</td>
                      <td className="py-2 text-slate-800">
                        {r.label}
                        {r.note && <div className="text-xs font-normal text-slate-500">{r.note}</div>}
                      </td>
                      <td className="py-2 text-right tabular-nums text-slate-900">{r.value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
                <Calculator className="h-3.5 w-3.5" /> Deterministic rules engine
                <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-slate-700">lib/taxEngine.ts</code>· pure TypeScript · unit-tested · no LLM arithmetic
              </div>
            </div>
          </Card>

          {recentGifts.map((gift) => (
            <Card key={gift.id}>
              <CardHeader icon={<Gift className="h-4 w-4" />} title={`Why the ${gbp(gift.value)} gift becomes ${gbp(gift.chargeableValue)} chargeable`} subtitle={`${ukDate(gift.date)} to ${gift.recipient} · ${durationText(gift.date, estate.dateOfDeath)} before death (${gift.yearsBeforeDeath} full years for taper)`} />
              <ol className="space-y-3 px-5 py-4 text-sm">
                <Step n={1} title="Within the 7-year window → Potentially Exempt Transfer has failed">
                  Made {durationText(gift.date, estate.dateOfDeath)} before death, so it must be considered for IHT.
                </Step>
                {gift.otherExemption > 0 && (
                  <Step n={1} title={`${gift.otherExemptionLabel}: −${gbp(gift.otherExemption)}`}>
                    Applied before the annual exemption.
                  </Step>
                )}
                <Step n={2} title={`Annual exemption for ${gift.taxYear}: −${gbp(gift.annualExemptionCurrentYear)}`}>
                  Each tax year allows {gbp(IHT.ANNUAL_EXEMPTION)} of gifts free of IHT.
                </Step>
                <Step n={3} title={`Unused allowance carried forward from the previous year: −${gbp(gift.annualExemptionCarriedForward)}`}>
                  Unused allowance carries forward one year, so up to {gbp(IHT.ANNUAL_EXEMPTION * 2)} was available (earlier gifts in the same years use the allowance first).
                </Step>
                <Step n={4} title={`Chargeable value: ${gbp(gift.chargeableValue)}`} done>
                  {gift.chargeableValue === 0
                    ? `Nothing eats into the nil-rate band, and taper relief (${gift.taperPercentPayable}% payable at ${gift.yearsBeforeDeath}–${gift.yearsBeforeDeath + 1} years) is irrelevant.`
                    : `Uses ${gbp(gift.nrbUsed)} of the NRB; tax ${gbp(gift.tax)} after taper (${gift.taperPercentPayable}% payable).`}
                </Step>
              </ol>
            </Card>
          ))}
        </div>

        <div className="space-y-6">
          <Card className={tax.excepted.isExcepted ? "border-emerald-200" : "border-amber-200"}>
            <CardHeader
              icon={tax.excepted.isExcepted ? <CircleCheck className="h-4 w-4" /> : <CircleAlert className="h-4 w-4" />}
              title="Excepted estate check"
              subtitle={tax.excepted.form}
            />
            <ul className="space-y-2 px-5 py-4 text-sm text-slate-700">
              {tax.excepted.reasons.map((r) => (
                <li key={r} className="flex gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-slate-400" />
                  {r}
                </li>
              ))}
              {!tax.excepted.isExcepted && tax.nrb.transferred === 0 && estate.isDemo && (
                <li className="rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
                  Try the £325,000 transferred spouse NRB toggle → threshold doubles to £650,000.
                </li>
              )}
            </ul>
          </Card>

          {!readOnly && <EstateInputsPanel compact />}

          <Card className="border-violet-200 bg-violet-50/40">
            <div className="flex gap-3 px-5 py-4 text-sm">
              <TriangleAlert className="mt-0.5 h-5 w-5 shrink-0 text-violet-600" />
              <div>
                <div className="font-semibold text-violet-900">April 2027 pension rule alert</div>
                <p className="text-violet-900/80">
                  {tax.pensionRule.note} {estate.firstName} died on {ukDate(estate.dateOfDeath)}, so{" "}
                  {pensions.length ? `the ${pensions.join(" and ")} pension${pensions.length === 1 ? " is" : "s are"}` : "any unused pension funds are"}{" "}
                  <strong>{tax.pensionRule.deathBeforeInclusionDate ? "excluded" : "included"}</strong>.
                  {tax.pensionRule.deathBeforeInclusionDate && " Had the death been on or after 6 April 2027, they would count towards the estate and could push it over the threshold."}
                </p>
              </div>
            </div>
          </Card>

          {openQs.length > 0 && (
            <Card className="border-sky-200 bg-sky-50/50 px-5 py-4 text-sm text-sky-900">
              <strong>Assumptions pending your answers:</strong>{" "}
              {openQs.map((q) => ({ funeral: "funeral cost (none deducted yet)", bills: "final bills (none deducted yet)", otherGifts: "no other gifts", will: "home passes as entered on the Documents tab", lateSpouse: "no transferred allowances from the late spouse", valuation: "house valuation is open-market value" })[q]).join("; ")}.{" "}
              {!readOnly && (
                <button onClick={() => setTab("investigation")} className="font-semibold underline underline-offset-2">
                  Answer on the Agent Log tab
                </button>
              )}
            </Card>
          )}
          {answers.valuation === "estimate" && (
            <Card className="border-amber-200 bg-amber-50/40 px-5 py-4 text-sm text-amber-900">
              <strong>House valuation risk:</strong> based on “{VALUATION_LABEL.estimate.toLowerCase()}”. HMRC expects the open-market value at the date of death and can challenge it; get a RICS valuation or 2–3 agent appraisals before filing.
            </Card>
          )}
          {tax.estate.pendingAssets.length > 0 && (
            <Card className="border-amber-200 bg-amber-50/40 px-5 py-4 text-sm text-amber-900">
              <strong>Pending:</strong> {tax.estate.pendingAssets.map((a) => a.label).join(", ")} — not yet counted. The engine re-runs automatically when institutions reply.
            </Card>
          )}
        </div>
      </div>

      {isDemo && (
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
          <div className="flex items-center gap-3">
            <MessageSquare className="h-5 w-5 text-slate-500" />
            <div>
              <div className="font-semibold text-slate-900">Compare vs. Generic Chatbot</div>
              <div className="text-sm text-slate-500">Typical errors from a general-purpose AI assistant on this estate (illustrative)</div>
            </div>
          </div>
          <button
            onClick={() => setCompareChatbot(!compareChatbot)}
            className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${compareChatbot ? "bg-slate-900 text-white" : "border border-slate-300 text-slate-700 hover:bg-slate-50"}`}
          >
            {compareChatbot ? "Hide comparison" : "Show comparison"}
          </button>
        </div>
        {compareChatbot && (
          <div className="grid gap-4 border-t border-slate-100 p-5 md:grid-cols-2">
            <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-4">
              <div className="mb-3 flex items-center gap-2 font-semibold text-rose-800">
                <Bot className="h-4 w-4" /> Generic chatbot
              </div>
              <ul className="space-y-2 text-sm text-rose-900/90">
                <li>✗ “The £5,000 gift was within 7 years, so add it back — it uses £5,000 of the nil-rate band.”</li>
                <li>✗ “New rules bring pensions into IHT, so include both pension pots in the estate.”</li>
                <li>✗ “You’ll need a Grant of Probate before Barclays will release anything.”</li>
                <li>✗ Misses the £180/mo Scottish Widows payment and the Midlands workplace pension, or confidently calls the Scottish Widows payment a pension without checking.</li>
                <li>✗ Assumes no funeral costs, debts or other gifts instead of asking.</li>
                <li>✗ Arithmetic done in free text — no citations, no reproducibility.</li>
              </ul>
            </div>
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
              <div className="mb-3 flex items-center gap-2 font-semibold text-emerald-800">
                <Sparkles className="h-4 w-4" /> Legacy AI
              </div>
              <ul className="space-y-2 text-sm text-emerald-900/90">
                <li>✓ Annual exemption {gbp(3000)} + one-year carry-forward {gbp(3000)} → gift chargeable value <strong>{gbp(gift?.chargeableValue ?? 0)}</strong>.</li>
                <li>✓ Pensions join the estate only for deaths from 6 April 2027 — death was 14 Sep 2026, so <strong>excluded</strong>.</li>
                <li>✓ Barclays balance {gbp(18450)} is under Barclays’ £50,000 sole-account limit (barclays.co.uk/bereavement) → close now, no probate needed.</li>
                <li>✓ Cross-document matching found 3 undeclared items, and asks Scottish Widows what the product is instead of guessing.</li>
                <li>✓ Asks the executor about funeral costs, bills, other gifts, the will and the valuation basis.</li>
                <li>✓ Deterministic, unit-tested engine; every figure cites its source.</li>
              </ul>
            </div>
          </div>
        )}
      </Card>
      )}

      {!readOnly && (
        <button onClick={() => setTab("actions")} className="ml-auto flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 font-semibold text-white shadow hover:bg-emerald-700">
          Open Action Centre <ArrowRight className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}

function Step({ n, title, children, done }: { n: number; title: string; children: React.ReactNode; done?: boolean }) {
  return (
    <li className="flex gap-3">
      <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${done ? "bg-emerald-600 text-white" : "bg-slate-100 text-slate-600"}`}>{n}</span>
      <div>
        <div className="font-medium text-slate-900">{title}</div>
        <div className="text-slate-500">{children}</div>
      </div>
    </li>
  );
}

