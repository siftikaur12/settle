import type { TaxResult } from "./taxEngine";
import type { EstateAsset } from "./demoData";
import { hasWill, type ExecutorAnswers } from "./questions";

export type AdviceFlag = "willIssue" | "dispute" | "abroad" | "business" | "trusts" | "propertySale" | "unsure";

export const ADVICE_FLAG_LABEL: Record<AdviceFlag, string> = {
  willIssue: "The will is unclear, handwritten or being disputed",
  dispute: "A family member disagrees, or someone may say they were left out",
  abroad: "There is property or money abroad",
  business: "A business, farm or farmland, or shares in a private company",
  trusts: "A trust is involved, or a policy or pension may be in trust",
  propertySale: "The house is being sold, or there is a dispute about it",
  unsure: "I'm unsure about acting as executor, or unable to",
};

const FLAG_REASON: Record<AdviceFlag, string> = {
  willIssue: "The will is unclear, handwritten or disputed. A solicitor can check it is valid before you rely on it.",
  dispute: "Someone may challenge the estate. Claims can be made against an estate, and executors can be personally liable if they distribute too early.",
  abroad: "There are assets abroad. Other countries have their own succession and tax rules.",
  business: "There are business, farm or private-company assets. Business and agricultural reliefs need specialist valuation and advice.",
  trusts: "A trust is involved. Trust assets can change the tax position and need their own paperwork.",
  propertySale: "The house is being sold or disputed. Sale timing and any dispute can affect the estate's value and who can sign.",
  unsure: "You're unsure about acting. You can step back (renounce) or appoint a professional to act for you.",
};

export function adviceReasons({ tax, answers, assets }: { tax: TaxResult; answers: ExecutorAnswers; assets: EstateAsset[] }): string[] {
  const out: string[] = [];
  if (tax.totalTax > 0) out.push(`Inheritance tax is due. Getting the figures wrong can mean interest and penalties from HMRC.`);
  if (!tax.excepted.isExcepted) out.push("The estate needs a full IHT400 return, which is long and has many supporting schedules.");
  if (answers.will && !hasWill(answers.will)) out.push("There is no will. Intestacy rules decide who inherits and who can apply, which is easy to get wrong.");
  if (tax.estate.grossEstate > 0 && tax.estate.liabilities > tax.estate.grossEstate) out.push("The estate may not cover its debts. Insolvent estates must pay creditors in a strict legal order.");
  if (tax.totalChargeableGifts > 0) out.push(`There are ${new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP", maximumFractionDigits: 0 }).format(tax.totalChargeableGifts)} of gifts in the last 7 years beyond the exemptions already applied. These use up allowances and can be taxed.`);
  if (!answers.flags?.includes("trusts") && assets.some((a) => a.category === "life_policy" && a.value === null)) out.push("A life policy's trust status isn't confirmed yet. If it isn't written in trust, the payout counts towards the estate.");
  for (const f of answers.flags ?? []) out.push(FLAG_REASON[f]);
  return out;
}
