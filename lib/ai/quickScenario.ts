import { calculateIHT, type TaxInput } from "../taxEngine";
import { money } from "../format";
import { runScenario, summarise, type ScenarioArgs } from "./scenario";

const amount = (s: string) => {
  const m = s.match(/£\s?(\d[\d,]*(?:\.\d+)?)\s*(k|m|million)?/i);
  if (!m) return undefined;
  const n = parseFloat(m[1].replace(/,/g, ""));
  const unit = m[2]?.toLowerCase();
  return unit === "k" ? n * 1_000 : unit === "m" || unit === "million" ? n * 1_000_000 : n;
};

/** Deterministic what-if parser for common questions: answers instantly from the tax engine, no model needed. */
export function quickScenario(question: string, base: TaxInput): { answer: string; toolRuns: { why: string; args: ScenarioArgs; result: ReturnType<typeof summarise> }[] } | null {
  const q = question.toLowerCase();
  const v = amount(question);
  let args: ScenarioArgs | null = null;
  let what = "";
  if (v !== undefined && /\b(house|home|property|residence|flat)\b/.test(q)) {
    args = { residenceValue: v };
    what = `the home is worth ${money(v)}`;
  } else if (v !== undefined && /charity|charities/.test(q)) {
    args = { toCharity: v };
    what = `${money(v)} is left to charity`;
  } else if (v !== undefined && /\bgift|gave|given\b/.test(q)) {
    const d = new Date(`${base.dateOfDeath}T12:00:00Z`);
    d.setUTCFullYear(d.getUTCFullYear() - 1);
    args = { addGifts: [{ recipient: "What-if gift", date: d.toISOString().slice(0, 10), value: v }] };
    what = `there was another ${money(v)} gift a year before death`;
  } else if (v !== undefined && /funeral|debt|bill|owed|liabilit/.test(q)) {
    args = { liabilities: base.liabilities + v };
    what = `another ${money(v)} of funeral costs or debts is deducted`;
  } else if (v !== undefined && /policy|insurance|account|savings|shares|asset|pension/.test(q)) {
    const category = /policy|insurance/.test(q) ? "life_policy" : /pension/.test(q) ? "pension" : /account/.test(q) ? "bank" : "savings";
    args = { addAssets: [{ label: "What-if asset", category, value: v }] };
    what = `another ${money(v)} ${category.replace("_", " ")} is found`;
  } else if (/husband|wife|spouse|civil partner/.test(q) && /allowance|nil.rate|nrb|band|transfer/.test(q)) {
    args = { transferredNrb: 325_000, transferredRnrb: 175_000 };
    what = "the late spouse's unused allowances transfer in full (£325,000 NRB and £175,000 RNRB, claimed on IHT402 and IHT436)";
  } else if (v === undefined && /how much (tax|iht)|tax (due|bill|owed)|owe/.test(q)) {
    args = {};
  }
  if (!args) return null;
  const now = calculateIHT(base);
  const { result } = runScenario(base, args);
  const s = summarise(result);
  const pending = s.pendingAssets.length ? ` ${s.pendingAssets.length} value(s) are still pending, so this can change.` : "";
  const answer = what
    ? `What-if: if ${what}, the tax due would be ${money(s.totalTax)} (currently ${money(now.totalTax)}). ${s.totalTax > 0 ? `Taxable estate: ${money(s.taxableEstate)}.` : `Headroom below the allowances: ${money(s.headroom)}.`}${pending} Figures from Legacy AI's deterministic tax engine.`
    : `Current tax due: ${money(s.totalTax)}. ${s.totalTax > 0 ? `Taxable estate: ${money(s.taxableEstate)}.` : `Headroom below the allowances: ${money(s.headroom)}.`}${pending} Figures from Legacy AI's deterministic tax engine.`;
  return { answer, toolRuns: [{ why: what ? `What-if: ${what}` : "Current figures", args, result: s }] };
}
