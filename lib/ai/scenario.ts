import { calculateIHT, type AssetCategory, type GiftExemption, type TaxInput, type TaxResult } from "../taxEngine";

export interface ScenarioArgs {
  residenceValue?: number;
  passesToDirectDescendants?: boolean;
  setAssetValues?: { id: string; value: number | null }[];
  addAssets?: { label: string; category: AssetCategory; value: number }[];
  removeAssetIds?: string[];
  liabilities?: number;
  transferredNrb?: number;
  transferredRnrb?: number;
  toSpouse?: number;
  toCharity?: number;
  addGifts?: { recipient: string; date: string; value: number; exemption?: GiftExemption }[];
  dateOfDeath?: string;
}

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : undefined);

/** Applies an AI-requested what-if to the current inputs and runs the deterministic engine. */
export function runScenario(base: TaxInput, a: ScenarioArgs): { input: TaxInput; result: TaxResult } {
  let assets = base.assets.map((x) => ({ ...x }));
  for (const s of a.setAssetValues ?? []) assets = assets.map((x) => (x.id === s.id ? { ...x, value: s.value === null ? null : (num(s.value) ?? x.value) } : x));
  if (a.removeAssetIds?.length) assets = assets.filter((x) => !a.removeAssetIds!.includes(x.id));
  (a.addAssets ?? []).forEach((x, i) => num(x.value) !== undefined && assets.push({ id: `what-if-${i}`, label: String(x.label), category: x.category ?? "other", value: x.value }));
  const residenceValue = num(a.residenceValue) ?? base.residence.value;
  if (num(a.residenceValue) !== undefined) assets = assets.map((x) => (x.category === "property" ? { ...x, value: residenceValue } : x));
  const input: TaxInput = {
    ...base,
    dateOfDeath: typeof a.dateOfDeath === "string" && /^\d{4}-\d{2}-\d{2}$/.test(a.dateOfDeath) ? a.dateOfDeath : base.dateOfDeath,
    assets,
    liabilities: num(a.liabilities) ?? base.liabilities,
    residence: { value: residenceValue, passesToDirectDescendants: a.passesToDirectDescendants ?? base.residence.passesToDirectDescendants },
    transferredNrb: num(a.transferredNrb) ?? base.transferredNrb,
    transferredRnrb: num(a.transferredRnrb) ?? base.transferredRnrb,
    toSpouse: num(a.toSpouse) ?? base.toSpouse,
    toCharity: num(a.toCharity) ?? base.toCharity,
    gifts: [...base.gifts, ...(a.addGifts ?? []).filter((g) => num(g.value) && /^\d{4}-\d{2}-\d{2}$/.test(g.date)).map((g, i) => ({ id: `what-if-gift-${i}`, ...g }))],
  };
  return { input, result: calculateIHT(input) };
}

export function summarise(r: TaxResult) {
  return {
    totalTax: r.totalTax,
    estateTax: r.estateTax,
    giftTax: r.giftTax,
    grossEstate: r.estate.grossEstate,
    netEstate: r.estate.netEstate,
    taxableEstate: r.taxableEstate,
    headroom: r.headroom,
    nilRateBandAvailable: r.nrb.availableToEstate,
    residenceNilRateBand: r.rnrb.available,
    exemptions: r.exemptions,
    rate: r.charity.rate,
    excepted: r.excepted.isExcepted,
    pendingAssets: r.estate.pendingAssets.map((a) => a.label),
    excludedAssets: r.estate.excludedAssets.map((a) => `${a.label} (${a.reason})`),
    gifts: r.gifts.map((g) => ({ recipient: g.recipient, date: g.date, value: g.value, chargeable: g.chargeableValue, tax: g.tax })),
  };
}
