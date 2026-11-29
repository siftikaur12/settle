import { describe, expect, it } from "vitest";
import {
  calculateIHT,
  residenceNilRateBand,
  taperPercentPayable,
  taxYearOf,
  wholeYearsBetween,
  type TaxInput,
} from "./taxEngine";

const margaret = (overrides: Partial<TaxInput> = {}): TaxInput => ({
  dateOfDeath: "2026-09-14",
  assets: [
    { id: "property", label: "Main residence", category: "property", value: 410_000 },
    { id: "nsi", label: "NS&I Premium Bonds", category: "savings", value: 22_000 },
    { id: "barclays", label: "Barclays current account", category: "bank", value: 18_450 },
    { id: "aviva", label: "Aviva life policy", category: "life_policy", value: null },
    { id: "sw", label: "Scottish Widows pension", category: "pension", value: null },
    { id: "midlands", label: "Midlands Engineering pension", category: "pension", value: null },
  ],
  liabilities: 0,
  residence: { value: 410_000, passesToDirectDescendants: true },
  transferredNrb: 0,
  gifts: [{ id: "gift", recipient: "D Hale", date: "2023-03-12", value: 5_000 }],
  ...overrides,
});

describe("date helpers", () => {
  it("computes whole years on anniversaries", () => {
    expect(wholeYearsBetween("2023-03-12", "2026-09-14")).toBe(3);
    expect(wholeYearsBetween("2019-09-14", "2026-09-14")).toBe(7);
    expect(wholeYearsBetween("2019-09-15", "2026-09-14")).toBe(6);
  });
  it("splits UK tax years on 6 April", () => {
    expect(taxYearOf("2023-04-05")).toBe(2022);
    expect(taxYearOf("2023-04-06")).toBe(2023);
    expect(taxYearOf("2023-03-12")).toBe(2022);
  });
});

describe("taper relief", () => {
  it("applies 7-year taper bands", () => {
    expect([0, 2, 3, 4, 5, 6, 7, 9].map(taperPercentPayable)).toEqual([100, 100, 80, 60, 40, 20, 0, 0]);
  });
});

describe("residence nil-rate band", () => {
  it("is capped at the residence value and £175k", () => {
    expect(residenceNilRateBand(450_000, 410_000, true).available).toBe(175_000);
    expect(residenceNilRateBand(450_000, 120_000, true).available).toBe(120_000);
  });
  it("is unavailable if not passing to direct descendants", () => {
    expect(residenceNilRateBand(450_000, 410_000, false).available).toBe(0);
  });
  it("tapers £1 for every £2 over £2m", () => {
    expect(residenceNilRateBand(2_100_000, 500_000, true).available).toBe(125_000);
    expect(residenceNilRateBand(2_350_000, 500_000, true).available).toBe(0);
  });
});

describe("Margaret Hale demo case", () => {
  const r = calculateIHT(margaret());

  it("reduces the £5,000 gift to £0 via annual exemption + carry-forward", () => {
    const g = r.gifts[0];
    expect(g.withinSevenYears).toBe(true);
    expect(g.taxYear).toBe("2022/23");
    expect(g.annualExemptionCurrentYear).toBe(3_000);
    expect(g.annualExemptionCarriedForward).toBe(2_000);
    expect(g.chargeableValue).toBe(0);
    expect(r.nrb.availableToEstate).toBe(325_000);
  });

  it("owes £0 IHT with NRB + RNRB", () => {
    expect(r.estate.grossEstate).toBe(450_450);
    expect(r.rnrb.available).toBe(175_000);
    expect(r.taxableEstate).toBe(0);
    expect(r.totalTax).toBe(0);
    expect(r.headroom).toBe(49_550);
  });

  it("excludes pensions (death before April 2027) and tracks pending values", () => {
    expect(r.estate.excludedAssets.map((a) => a.id)).toEqual(["sw", "midlands"]);
    expect(r.estate.pendingAssets.map((a) => a.id)).toEqual(["aviva"]);
  });

  it("is not an excepted estate without a transferred NRB", () => {
    expect(r.excepted.isExcepted).toBe(false);
    expect(r.excepted.threshold).toBe(325_000);
  });

  it("becomes excepted with a full £325k transferred spouse NRB", () => {
    const t = calculateIHT(margaret({ transferredNrb: 325_000 }));
    expect(t.nrb.total).toBe(650_000);
    expect(t.excepted.isExcepted).toBe(true);
    expect(t.excepted.threshold).toBe(650_000);
  });

  it("re-runs after the Aviva £31,400 payout is verified", () => {
    const base = margaret();
    const t = calculateIHT({
      ...base,
      assets: base.assets.map((a) => (a.id === "aviva" ? { ...a, value: 31_400 } : a)),
    });
    expect(t.estate.grossEstate).toBe(481_850);
    expect(t.totalTax).toBe(0);
    expect(t.headroom).toBe(18_150);
    expect(t.estate.pendingAssets).toHaveLength(0);
  });
});

describe("gift rules", () => {
  it("taxes a large failed PET with taper relief and erodes the NRB", () => {
    const r = calculateIHT(
      margaret({ gifts: [{ id: "big", recipient: "D Hale", date: "2022-03-01", value: 400_000 }] }),
    );
    const g = r.gifts[0];
    expect(g.yearsBeforeDeath).toBe(4);
    expect(g.chargeableValue).toBe(394_000);
    expect(g.nrbUsed).toBe(325_000);
    expect(g.taperPercentPayable).toBe(60);
    expect(g.tax).toBe(16_560);
    expect(r.nrb.availableToEstate).toBe(0);
    expect(r.estateTax).toBe(110_180);
    expect(r.totalTax).toBe(126_740);
  });

  it("ignores gifts made 7+ years before death", () => {
    const r = calculateIHT(
      margaret({ gifts: [{ id: "old", recipient: "D Hale", date: "2018-01-01", value: 100_000 }] }),
    );
    expect(r.gifts[0].withinSevenYears).toBe(false);
    expect(r.totalChargeableGifts).toBe(0);
  });

  it("uses current-year exemption before carry-forward, and only once", () => {
    const r = calculateIHT(
      margaret({
        gifts: [
          { id: "a", recipient: "A", date: "2022-05-01", value: 2_000 },
          { id: "b", recipient: "B", date: "2023-01-01", value: 5_000 },
        ],
      }),
    );
    expect(r.gifts[0].chargeableValue).toBe(0);
    expect(r.gifts[1].annualExemptionCurrentYear).toBe(1_000);
    expect(r.gifts[1].annualExemptionCarriedForward).toBe(3_000);
    expect(r.gifts[1].chargeableValue).toBe(1_000);
  });
});

describe("pension rule from April 2027", () => {
  it("includes pensions for deaths on/after 6 April 2027", () => {
    const r = calculateIHT(
      margaret({
        dateOfDeath: "2027-05-01",
        assets: [{ id: "p", label: "Pension", category: "pension", value: 100_000 }],
        residence: { value: 0, passesToDirectDescendants: false },
        gifts: [],
      }),
    );
    expect(r.pensionRule.deathBeforeInclusionDate).toBe(false);
    expect(r.estate.grossEstate).toBe(100_000);
  });
});

import { ihtDueDate } from "./taxEngine";
import { durationText } from "./format";

describe("dates", () => {
  it("IHT is due at the end of the sixth month after the month of death", () => {
    expect(ihtDueDate("2026-09-14")).toBe("2027-03-31");
    expect(ihtDueDate("2026-08-31")).toBe("2027-02-28");
  });
  it("describes the D Hale gift consistently with whole-year taper", () => {
    expect(durationText("2023-03-12", "2026-09-14")).toBe("3 years 6 months");
  });
});
