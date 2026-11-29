/**
 * Deterministic UK Inheritance Tax engine (England & Wales, 2026/27 thresholds).
 * Pure functions only — no I/O, no randomness, no LLM.
 */

export const IHT = {
  NIL_RATE_BAND: 325_000,
  RESIDENCE_NIL_RATE_BAND: 175_000,
  RNRB_TAPER_THRESHOLD: 2_000_000,
  RATE: 0.4,
  ANNUAL_EXEMPTION: 3_000,
  SPECIFIED_GIFTS_LIMIT: 250_000,
  PENSION_INCLUSION_DATE: "2027-04-06",
  SMALL_GIFT_LIMIT: 250,
  WEDDING_PARENT: 5_000,
  WEDDING_GRANDPARENT: 2_500,
  WEDDING_OTHER: 1_000,
  CHARITY_RATE: 0.36,
  CHARITY_QUALIFYING_SHARE: 0.1,
  EXEMPT_EXCEPTED_LIMIT: 3_000_000,
} as const;

export type GiftExemption = "none" | "small" | "wedding-parent" | "wedding-grandparent" | "wedding-other" | "normal-expenditure";

export const GIFT_EXEMPTION_LABEL: Record<GiftExemption, string> = {
  none: "No special exemption",
  small: "Small gift (£250 or less to this person in the tax year)",
  "wedding-parent": "Wedding gift from a parent (up to £5,000)",
  "wedding-grandparent": "Wedding gift from a grandparent (up to £2,500)",
  "wedding-other": "Wedding gift from anyone else (up to £1,000)",
  "normal-expenditure": "Regular gift out of surplus income",
};

export type AssetCategory =
  | "property"
  | "bank"
  | "savings"
  | "life_policy"
  | "pension"
  | "other";

export interface TaxAsset {
  id: string;
  label: string;
  category: AssetCategory;
  /** null = value not yet confirmed */
  value: number | null;
}

export interface TaxGift {
  id: string;
  recipient: string;
  /** ISO date YYYY-MM-DD */
  date: string;
  value: number;
  exemption?: GiftExemption;
}

export interface TaxInput {
  /** ISO date YYYY-MM-DD */
  dateOfDeath: string;
  assets: TaxAsset[];
  liabilities: number;
  residence: { value: number; passesToDirectDescendants: boolean };
  /** Unused nil-rate band transferred from a predeceased spouse/civil partner (0–325,000). */
  transferredNrb: number;
  /** Unused residence nil-rate band transferred from a predeceased spouse (0–175,000). */
  transferredRnrb?: number;
  /** Value of the estate left to a UK-domiciled spouse/civil partner (exempt). Use Infinity for "everything". */
  toSpouse?: number;
  /** Value of the estate left to charity (exempt; 10%+ of the baseline cuts the rate to 36%). */
  toCharity?: number;
  gifts: TaxGift[];
}

export interface GiftResult {
  id: string;
  recipient: string;
  date: string;
  value: number;
  taxYear: string;
  yearsBeforeDeath: number;
  withinSevenYears: boolean;
  annualExemptionCurrentYear: number;
  annualExemptionCarriedForward: number;
  otherExemption: number;
  otherExemptionLabel: string | null;
  chargeableValue: number;
  nrbUsed: number;
  excessOverNrb: number;
  taperPercentPayable: number;
  tax: number;
}

export interface ExcludedAsset {
  id: string;
  label: string;
  reason: string;
}

export interface TaxResult {
  nrb: { base: number; transferred: number; total: number; usedByGifts: number; availableToEstate: number };
  rnrb: { eligible: boolean; cap: number; taperReduction: number; available: number; own: number; transferred: number };
  exemptions: { spouse: number; charity: number };
  charity: { baseline: number; qualifiesForReducedRate: boolean; rate: number };
  estate: {
    includedAssets: TaxAsset[];
    pendingAssets: TaxAsset[];
    excludedAssets: ExcludedAsset[];
    grossEstate: number;
    liabilities: number;
    netEstate: number;
  };
  gifts: GiftResult[];
  totalChargeableGifts: number;
  taxableEstate: number;
  estateTax: number;
  giftTax: number;
  totalTax: number;
  headroom: number;
  excepted: {
    isExcepted: boolean;
    threshold: number;
    grossForTest: number;
    form: string;
    reasons: string[];
  };
  pensionRule: { deathBeforeInclusionDate: boolean; note: string };
}

const roundPounds = (n: number) => Math.round(n * 100) / 100;

function parseISO(d: string): { y: number; m: number; day: number } {
  const [y, m, day] = d.split("-").map(Number);
  if (!y || !m || !day) throw new Error(`Invalid ISO date: ${d}`);
  return { y, m, day };
}

/** Whole years elapsed from `from` to `to` (anniversary-based). */
export function wholeYearsBetween(from: string, to: string): number {
  const a = parseISO(from);
  const b = parseISO(to);
  let years = b.y - a.y;
  if (b.m < a.m || (b.m === a.m && b.day < a.day)) years -= 1;
  return years;
}

/** UK tax year start (6 April). Returns the starting calendar year, e.g. 2022 for 2022/23. */
export function taxYearOf(date: string): number {
  const { y, m, day } = parseISO(date);
  return m > 4 || (m === 4 && day >= 6) ? y : y - 1;
}

export const taxYearLabel = (start: number) => `${start}/${String((start + 1) % 100).padStart(2, "0")}`;

/** Fraction of the death-rate tax payable on a failed PET after taper relief. */
export function taperPercentPayable(wholeYears: number): number {
  if (wholeYears < 3) return 100;
  if (wholeYears < 4) return 80;
  if (wholeYears < 5) return 60;
  if (wholeYears < 6) return 40;
  if (wholeYears < 7) return 20;
  return 0;
}

/** RNRB tapered by £1 for every £2 the net estate exceeds £2m. */
export function residenceNilRateBand(
  netEstate: number,
  residenceValue: number,
  passesToDirectDescendants: boolean,
  transferred = 0,
): { eligible: boolean; cap: number; taperReduction: number; available: number; own: number; transferred: number } {
  const t = Math.min(Math.max(transferred, 0), IHT.RESIDENCE_NIL_RATE_BAND);
  if (!passesToDirectDescendants || residenceValue <= 0) {
    return { eligible: false, cap: 0, taperReduction: 0, available: 0, own: IHT.RESIDENCE_NIL_RATE_BAND, transferred: t };
  }
  const maxBand = IHT.RESIDENCE_NIL_RATE_BAND + t;
  const taperReduction = Math.max(0, Math.floor((netEstate - IHT.RNRB_TAPER_THRESHOLD) / 2));
  const band = Math.max(0, maxBand - taperReduction);
  const cap = Math.min(maxBand, residenceValue);
  return { eligible: true, cap, taperReduction, available: Math.min(band, residenceValue), own: IHT.RESIDENCE_NIL_RATE_BAND, transferred: t };
}

function otherGiftExemption(g: TaxGift): { amount: number; label: string | null } {
  switch (g.exemption) {
    case "small":
      return g.value <= IHT.SMALL_GIFT_LIMIT ? { amount: g.value, label: "Small gifts exemption" } : { amount: 0, label: null };
    case "normal-expenditure":
      return { amount: g.value, label: "Normal expenditure out of income" };
    case "wedding-parent":
      return { amount: Math.min(g.value, IHT.WEDDING_PARENT), label: "Wedding gift (parent)" };
    case "wedding-grandparent":
      return { amount: Math.min(g.value, IHT.WEDDING_GRANDPARENT), label: "Wedding gift (grandparent)" };
    case "wedding-other":
      return { amount: Math.min(g.value, IHT.WEDDING_OTHER), label: "Wedding gift" };
    default:
      return { amount: 0, label: null };
  }
}

export function calculateIHT(input: TaxInput): TaxResult {
  const transferred = Math.min(Math.max(input.transferredNrb, 0), IHT.NIL_RATE_BAND);
  const totalNrb = IHT.NIL_RATE_BAND + transferred;
  const deathBeforeInclusion = input.dateOfDeath < IHT.PENSION_INCLUSION_DATE;

  // --- Estate assets ---
  const includedAssets: TaxAsset[] = [];
  const pendingAssets: TaxAsset[] = [];
  const excludedAssets: ExcludedAsset[] = [];
  for (const a of input.assets) {
    if (a.category === "pension" && deathBeforeInclusion) {
      excludedAssets.push({
        id: a.id,
        label: a.label,
        reason: "Unused pension funds fall outside the estate for deaths before 6 April 2027",
      });
      continue;
    }
    if (a.value === null) {
      pendingAssets.push(a);
      continue;
    }
    includedAssets.push(a);
  }
  const grossEstate = roundPounds(includedAssets.reduce((s, a) => s + (a.value ?? 0), 0));
  const liabilities = Math.max(0, input.liabilities);
  const netEstate = Math.max(0, grossEstate - liabilities);

  // --- Lifetime gifts (chronological) ---
  const sorted = [...input.gifts].sort((a, b) => a.date.localeCompare(b.date));
  const allowanceUsed = new Map<number, number>();
  const remainingAllowance = (ty: number) => IHT.ANNUAL_EXEMPTION - (allowanceUsed.get(ty) ?? 0);
  const consume = (ty: number, amount: number) => allowanceUsed.set(ty, (allowanceUsed.get(ty) ?? 0) + amount);

  let nrbRemaining = totalNrb;
  const gifts: GiftResult[] = [];
  for (const g of sorted) {
    const ty = taxYearOf(g.date);
    const years = wholeYearsBetween(g.date, input.dateOfDeath);
    const within = years < 7;
    const other = otherGiftExemption(g);
    const afterOther = g.value - other.amount;
    const fromCurrent = Math.min(afterOther, remainingAllowance(ty));
    consume(ty, fromCurrent);
    const fromPrevious = Math.min(afterOther - fromCurrent, remainingAllowance(ty - 1));
    consume(ty - 1, fromPrevious);
    const chargeableValue = afterOther - fromCurrent - fromPrevious;

    let nrbUsed = 0;
    let excess = 0;
    let tax = 0;
    const taper = taperPercentPayable(years);
    if (within && chargeableValue > 0) {
      nrbUsed = Math.min(chargeableValue, nrbRemaining);
      nrbRemaining -= nrbUsed;
      excess = chargeableValue - nrbUsed;
      tax = roundPounds(excess * IHT.RATE * (taper / 100));
    }
    gifts.push({
      id: g.id,
      recipient: g.recipient,
      date: g.date,
      value: g.value,
      taxYear: taxYearLabel(ty),
      yearsBeforeDeath: years,
      withinSevenYears: within,
      annualExemptionCurrentYear: fromCurrent,
      annualExemptionCarriedForward: fromPrevious,
      otherExemption: other.amount,
      otherExemptionLabel: other.label,
      chargeableValue: within ? chargeableValue : 0,
      nrbUsed,
      excessOverNrb: excess,
      taperPercentPayable: within ? taper : 0,
      tax,
    });
  }
  const totalChargeableGifts = gifts.reduce((s, g) => s + g.chargeableValue, 0);
  const giftTax = roundPounds(gifts.reduce((s, g) => s + g.tax, 0));

  // --- Death estate ---
  const rnrb = residenceNilRateBand(netEstate, input.residence.value, input.residence.passesToDirectDescendants, input.transferredRnrb ?? 0);
  const spouse = roundPounds(Math.min(netEstate, Math.max(0, input.toSpouse ?? 0)));
  const charity = roundPounds(Math.min(netEstate - spouse, Math.max(0, input.toCharity ?? 0)));
  const chargeableEstate = netEstate - spouse - charity;
  // Baseline for the 36% rate: estate after exemptions (other than charity) and the NRB, before the charity legacy and RNRB.
  const baseline = Math.max(0, netEstate - spouse - nrbRemaining);
  const qualifies = charity > 0 && baseline > 0 && charity >= IHT.CHARITY_QUALIFYING_SHARE * baseline;
  const rate = qualifies ? IHT.CHARITY_RATE : IHT.RATE;
  const rnrbUsable = Math.min(rnrb.available, Math.max(0, chargeableEstate));
  const taxableEstate = Math.max(0, chargeableEstate - rnrbUsable - nrbRemaining);
  const estateTax = roundPounds(taxableEstate * rate);
  const headroom = Math.max(0, rnrb.available + nrbRemaining - chargeableEstate);

  // --- Excepted (low-value) estate test ---
  const fullTransfer = transferred === IHT.NIL_RATE_BAND;
  const threshold = fullTransfer ? totalNrb : IHT.NIL_RATE_BAND;
  const grossForTest = grossEstate + totalChargeableGifts;
  const reasons: string[] = [];
  let isExcepted = true;
  const exempt = spouse + charity;
  if (exempt > 0) {
    const chargeableForTest = chargeableEstate + totalChargeableGifts;
    if (grossForTest > IHT.EXEMPT_EXCEPTED_LIMIT || chargeableForTest > threshold) {
      isExcepted = false;
      reasons.push(
        grossForTest > IHT.EXEMPT_EXCEPTED_LIMIT
          ? `Gross estate (£${grossForTest.toLocaleString("en-GB")}) exceeds the £3,000,000 limit for exempt excepted estates.`
          : `After spouse/charity exemptions, the chargeable estate plus gifts (£${chargeableForTest.toLocaleString("en-GB")}) exceeds £${threshold.toLocaleString("en-GB")}.`,
      );
    } else {
      reasons.push(`Exempt excepted estate: gross estate under £3m and only £${chargeableForTest.toLocaleString("en-GB")} chargeable after spouse/charity exemptions.`);
    }
  } else if (grossForTest > threshold) {
    isExcepted = false;
    reasons.push(
      `Gross estate plus chargeable gifts (£${grossForTest.toLocaleString("en-GB")}) exceeds the excepted estate threshold (£${threshold.toLocaleString("en-GB")}). RNRB does not count towards this test.`,
    );
  } else {
    reasons.push(
      `Gross estate plus chargeable gifts (£${grossForTest.toLocaleString("en-GB")}) is within the £${threshold.toLocaleString("en-GB")} threshold${fullTransfer ? " (100% transferred spouse NRB claimed)" : ""}.`,
    );
  }
  if (totalChargeableGifts > IHT.SPECIFIED_GIFTS_LIMIT) {
    isExcepted = false;
    reasons.push(`Chargeable gifts exceed the £${IHT.SPECIFIED_GIFTS_LIMIT.toLocaleString("en-GB")} limit.`);
  }
  if (pendingAssets.length > 0) {
    reasons.push(`${pendingAssets.length} asset value(s) still pending — result may change when confirmed.`);
  }

  return {
    nrb: {
      base: IHT.NIL_RATE_BAND,
      transferred,
      total: totalNrb,
      usedByGifts: totalNrb - nrbRemaining,
      availableToEstate: nrbRemaining,
    },
    rnrb,
    exemptions: { spouse, charity },
    charity: { baseline, qualifiesForReducedRate: qualifies, rate },
    estate: { includedAssets, pendingAssets, excludedAssets, grossEstate, liabilities, netEstate },
    gifts,
    totalChargeableGifts,
    taxableEstate,
    estateTax,
    giftTax,
    totalTax: roundPounds(estateTax + giftTax),
    headroom,
    excepted: {
      isExcepted,
      threshold,
      grossForTest,
      form: isExcepted ? "No IHT400 needed — report estate values in the probate application" : "Full IHT400 account required",
      reasons,
    },
    pensionRule: {
      deathBeforeInclusionDate: deathBeforeInclusion,
      note: deathBeforeInclusion
        ? "Death before 6 April 2027: unused pension pots and death benefits are outside the estate for IHT."
        : "Death on/after 6 April 2027: unused pension pots and death benefits are included in the estate for IHT.",
    },
  };
}

/** IHT is due by the end of the sixth month after the month of death. */
export function ihtDueDate(dateOfDeath: string): string {
  const [y, m] = dateOfDeath.split("-").map(Number);
  const target = new Date(Date.UTC(y, m - 1 + 7, 0));
  return target.toISOString().slice(0, 10);
}
