"use client";

import { useState } from "react";
import { CircleCheck, MessageCircleQuestion, Pencil } from "lucide-react";
import { useSettle } from "./store";
import { Card, CardHeader } from "./ui";
import { gbp } from "@/lib/format";
import { DEMO_ANSWERS, LATE_SPOUSE_LABEL, VALUATION_LABEL, WILL_LABEL, billsTotal, type Bills, type LateSpouseAnswer, type QuestionId, type ValuationAnswer, type WillAnswer } from "@/lib/questions";
import { GIFT_EXEMPTION_LABEL, type GiftExemption } from "@/lib/taxEngine";

const field = "w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100";

const TITLE: Record<QuestionId, { q: string; why: string }> = {
  funeral: { q: "What did the funeral cost?", why: "Reasonable funeral costs (including a headstone) are deductible from the estate for IHT." },
  bills: { q: "Were there final bills or debts at the date of death?", why: "Council tax, energy, water, care fees and credit cards owed at death all reduce the estate." },
  otherGifts: { q: "Any other gifts in the 7 years before death?", why: "Gifts from other accounts, in cash or of property won't appear in these documents, but they count towards the nil-rate band." },
  will: { q: "Is there a will, and who inherits the home?", why: "The £175,000 residence nil-rate band only applies if the home goes to children or grandchildren." },
  lateSpouse: { q: "Did the late husband, wife or civil partner leave everything to the deceased?", why: "If so, their unused nil-rate band (£325,000) and residence nil-rate band (£175,000) usually transfer, and can remove the tax bill entirely. If they died before 6 April 2017, the residence band is treated as 100% unused." },
  valuation: { q: "Where did the house valuation come from?", why: "HMRC expects the open-market value at the date of death and can challenge (and penalise) careless estimates." },
};

export function ExecutorQuestions() {
  const { questions, answers, setAnswer, clearAnswer, openQs, isDemo, inputs, addGift, estate } = useSettle();
  const [funeral, setFuneral] = useState("");
  const [bills, setBills] = useState<Record<keyof Bills, string>>({ councilTax: "", utilities: "", careFees: "", other: "" });
  const [gift, setGift] = useState({ recipient: "", date: "", value: "", reference: "", exemption: "none" as GiftExemption });
  const [giftErr, setGiftErr] = useState("");
  const num = (s: string) => Math.max(0, Number(s) || 0);

  const summary = (q: QuestionId) => {
    if (q === "funeral") return gbp(answers.funeral ?? 0, 2);
    if (q === "bills") return `${gbp(billsTotal(answers.bills), 2)} in total`;
    if (q === "otherGifts") return answers.otherGifts === "none" ? "No other gifts" : "Further gifts added";
    if (q === "will") return WILL_LABEL[answers.will!];
    if (q === "lateSpouse") return LATE_SPOUSE_LABEL[answers.lateSpouse!] + (answers.lateSpouse === "all" ? " → +£325,000 NRB and +£175,000 RNRB claimed (IHT402, IHT436)" : "");
    return VALUATION_LABEL[answers.valuation!];
  };

  return (
    <Card className={openQs.length ? "border-sky-200" : ""}>
      <CardHeader
        icon={<MessageCircleQuestion className="h-4 w-4" />}
        title={openQs.length ? `Settle needs ${openQs.length} answer${openQs.length === 1 ? "" : "s"} from you` : "All agent questions answered"}
        subtitle="The agent asks instead of assuming. Every answer updates the balance sheet and tax position."
        right={
          isDemo && (answers.funeral === undefined || answers.bills === undefined) ? (
            <button
              onClick={() => {
                setAnswer("funeral", DEMO_ANSWERS.funeral);
                setAnswer("bills", DEMO_ANSWERS.bills);
              }}
              className="shrink-0 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Fill demo costs
            </button>
          ) : undefined
        }
      />
      <ul className="divide-y divide-slate-100">
        {questions.map((q) => {
          const answered = answers[q] !== undefined;
          return (
            <li key={q} className="px-5 py-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 font-medium text-slate-900">
                    {answered ? <CircleCheck className="h-4 w-4 text-emerald-600" /> : <span className="h-2 w-2 rounded-full bg-sky-500" />}
                    {q === "valuation" ? `Where did the ${gbp(inputs.residenceValue)} house valuation come from?` : TITLE[q].q}
                  </div>
                  {!answered && <p className="mt-0.5 text-xs text-slate-500">{TITLE[q].why}</p>}
                  {answered && <p className="mt-0.5 text-sm text-emerald-800">{summary(q)}</p>}
                  {answered && q === "valuation" && answers.valuation === "estimate" && (
                    <p className="mt-1 rounded-md bg-amber-50 px-2 py-1 text-xs text-amber-800">HMRC may challenge an estimate. Get a RICS valuation or 2–3 estate agent appraisals before filing.</p>
                  )}
                </div>
                {answered && (
                  <button onClick={() => clearAnswer(q)} className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700" title="Change answer">
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              {!answered && (
                <div className="mt-3">
                  {q === "funeral" && (
                    <form className="flex flex-wrap items-center gap-2" onSubmit={(e) => (e.preventDefault(), funeral !== "" && setAnswer("funeral", num(funeral)))}>
                      <span className="text-sm text-slate-500">£</span>
                      <input type="number" min={0} step="0.01" value={funeral} onChange={(e) => setFuneral(e.target.value)} className={`${field} w-36`} placeholder="e.g. 4750" aria-label="Funeral cost" />
                      <button className="rounded-lg bg-emerald-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-emerald-700">Save</button>
                    </form>
                  )}
                  {q === "bills" && (
                    <form
                      className="grid gap-2 sm:grid-cols-5"
                      onSubmit={(e) => {
                        e.preventDefault();
                        setAnswer("bills", { councilTax: num(bills.councilTax), utilities: num(bills.utilities), careFees: num(bills.careFees), other: num(bills.other) });
                      }}
                    >
                      {(
                        [
                          ["councilTax", "Council tax"],
                          ["utilities", "Energy / water"],
                          ["careFees", "Care fees"],
                          ["other", "Other debts"],
                        ] as const
                      ).map(([k, label]) => (
                        <label key={k} className="text-xs text-slate-600">
                          {label}
                          <input type="number" min={0} step="0.01" value={bills[k]} onChange={(e) => setBills({ ...bills, [k]: e.target.value })} className={`${field} mt-0.5`} placeholder="£0" />
                        </label>
                      ))}
                      <button className="self-end rounded-lg bg-emerald-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-emerald-700">Save</button>
                    </form>
                  )}
                  {q === "otherGifts" && (
                    <div className="space-y-3">
                      <button onClick={() => setAnswer("otherGifts", "none")} className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50">
                        No other gifts
                      </button>
                      <form
                        className="grid gap-2 rounded-lg bg-slate-50 p-3 sm:grid-cols-[1fr_auto_auto_1fr_auto]"
                        onSubmit={(e) => {
                          e.preventDefault();
                          setGiftErr("");
                          if (!gift.recipient.trim() || !gift.date || !(Number(gift.value) > 0)) return setGiftErr("Enter recipient, date and amount.");
                          if (gift.date > estate.dateOfDeath) return setGiftErr("Gift date must be before the date of death.");
                          addGift({ recipient: gift.recipient.trim(), date: gift.date, value: Number(gift.value), reference: gift.reference.trim(), exemption: gift.exemption });
                          setAnswer("otherGifts", "added");
                          setGift({ recipient: "", date: "", value: "", reference: "", exemption: "none" });
                        }}
                      >
                        <input value={gift.recipient} onChange={(e) => setGift({ ...gift, recipient: e.target.value })} className={field} placeholder="Recipient" aria-label="Gift recipient" />
                        <input type="date" value={gift.date} max={estate.dateOfDeath} onChange={(e) => setGift({ ...gift, date: e.target.value })} className={field} aria-label="Gift date" />
                        <input type="number" min={0} value={gift.value} onChange={(e) => setGift({ ...gift, value: e.target.value })} className={`${field} w-28`} placeholder="£ amount" aria-label="Gift amount" />
                        <input value={gift.reference} onChange={(e) => setGift({ ...gift, reference: e.target.value })} className={field} placeholder="What for? (optional)" />
                        <button className="rounded-lg bg-emerald-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-emerald-700">Add gift</button>
                        <select value={gift.exemption} onChange={(e) => setGift({ ...gift, exemption: e.target.value as GiftExemption })} className={`${field} sm:col-span-5`} aria-label="Gift exemption">
                          {(Object.keys(GIFT_EXEMPTION_LABEL) as GiftExemption[]).map((k) => (
                            <option key={k} value={k}>{GIFT_EXEMPTION_LABEL[k]}</option>
                          ))}
                        </select>
                        {giftErr && <p className="text-xs text-rose-600 sm:col-span-5">{giftErr}</p>}
                      </form>
                    </div>
                  )}
                  {q === "will" && (
                    <div className="grid gap-2 sm:grid-cols-2">
                      {(Object.keys(WILL_LABEL) as WillAnswer[]).map((w) => (
                        <button key={w} onClick={() => setAnswer("will", w)} className="rounded-lg border border-slate-300 px-3 py-2 text-left text-sm text-slate-700 hover:border-emerald-500 hover:bg-emerald-50">
                          {WILL_LABEL[w]}
                        </button>
                      ))}
                    </div>
                  )}
                  {q === "lateSpouse" && (
                    <div className="grid gap-2 sm:grid-cols-3">
                      {(Object.keys(LATE_SPOUSE_LABEL) as LateSpouseAnswer[]).map((v) => (
                        <button key={v} onClick={() => setAnswer("lateSpouse", v)} className="rounded-lg border border-slate-300 px-3 py-2 text-left text-sm text-slate-700 hover:border-emerald-500 hover:bg-emerald-50">
                          {LATE_SPOUSE_LABEL[v]}
                        </button>
                      ))}
                    </div>
                  )}
                  {q === "valuation" && (
                    <div className="grid gap-2 sm:grid-cols-3">
                      {(Object.keys(VALUATION_LABEL) as ValuationAnswer[]).map((v) => (
                        <button key={v} onClick={() => setAnswer("valuation", v)} className="rounded-lg border border-slate-300 px-3 py-2 text-left text-sm text-slate-700 hover:border-emerald-500 hover:bg-emerald-50">
                          {VALUATION_LABEL[v]}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
