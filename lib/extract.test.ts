import { describe, expect, it } from "vitest";
import { amountsIn, extractFromText } from "./extract";

const ctx = { deceasedName: "Margaret Hale" };

describe("extractFromText", () => {
  it("parses amounts", () => {
    expect(amountsIn("Total amount due: £1,148.62 and £5")).toEqual([1148.62, 5]);
  });

  it("finds a shareholding on a dividend statement and ignores the registrar as the company", () => {
    const x = extractFromText(
      [
        "Computershare Investor Services PLC",
        "Albion Utilities plc — Final Dividend 2026",
        "Mrs Margaret Hale",
        "Shareholder Reference Number: C0012345678",
        "Shares held at record date: 1,250 ordinary shares",
        "Net dividend paid: £76.25",
      ],
      ctx,
    );
    expect(x.institution).toBe("Computershare");
    expect(x.nameMatch).toBe(true);
    expect(x.findings).toHaveLength(1);
    const f = x.findings[0];
    expect(f.kind).toBe("asset");
    expect(f.category).toBe("savings");
    expect(f.label).toBe("Shareholding: 1,250 ordinary shares in Albion Utilities plc");
    expect(f.value).toBeNull();
    expect(f.line).toBe(4);
  });

  it("treats a utility final bill as a liability with the cited line", () => {
    const x = extractFromText(["British Gas", "Final Bill", "Account number: 850422917731", "Mrs M Hale", "Gas: £63.10", "Electricity: £85.52", "Total amount due: £148.62"], ctx);
    expect(x.findings[0]).toMatchObject({ kind: "liability", liabilityType: "utility", value: 148.62, line: 6, institution: "British Gas" });
    expect(x.references).toContain("Account 850422917731");
  });

  it("reads a bank statement balance and raises direct-debit leads", () => {
    const x = extractFromText(["HSBC UK", "Sort code 40-11-22", "01 Sep DD ROYAL LONDON £25.00", "Closing balance £3,210.55"], { deceasedName: "John Smith" });
    expect(x.findings[0]).toMatchObject({ kind: "asset", category: "bank", value: 3210.55 });
    expect(x.findings[1]).toMatchObject({ kind: "lead", institution: "Royal London", value: null });
    expect(x.nameMatch).toBe(false);
  });

  it("values a life policy in trust at zero", () => {
    const x = extractFromText(["Aviva", "Policy number AV-1234567", "Sum assured £50,000.00", "This policy is written in trust."], ctx);
    expect(x.findings[0]).toMatchObject({ category: "life_policy", value: 0 });
  });

  it("returns no findings for unrelated text", () => {
    expect(extractFromText(["Shopping list", "eggs", "milk"], ctx).findings).toHaveLength(0);
  });
});
