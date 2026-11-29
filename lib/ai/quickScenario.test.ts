import { describe, expect, it } from "vitest";
import { quickScenario } from "./quickScenario";
import type { TaxInput } from "../taxEngine";

const base: TaxInput = {
  dateOfDeath: "2026-09-14",
  assets: [
    { id: "home", label: "Home", category: "property", value: 410_000 },
    { id: "bank", label: "Bank", category: "bank", value: 40_450 },
  ],
  liabilities: 0,
  residence: { value: 410_000, passesToDirectDescendants: true },
  transferredNrb: 0,
  transferredRnrb: 0,
  gifts: [],
};

describe("quickScenario", () => {
  it("house value what-if", () => {
    const r = quickScenario("What if the house is worth £600k?", base)!;
    expect(r.toolRuns[0].args).toEqual({ residenceValue: 600_000 });
    expect(r.toolRuns[0].result.totalTax).toBe(Math.round((640_450 - 500_000) * 0.4));
    expect(r.answer).toContain("£56,180");
  });
  it("spouse allowances", () => {
    expect(quickScenario("How much tax if her husband's allowances transfer?", base)!.toolRuns[0].result.totalTax).toBe(0);
  });
  it("returns null for open questions", () => {
    expect(quickScenario("What should I do next?", base)).toBeNull();
  });
});
