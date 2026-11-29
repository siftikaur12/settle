import { describe, expect, it } from "vitest";
import { parseReply, wordsToNumber } from "./replyParser";
import { AVIVA_REPLY, SW_REPLY } from "./demoData";

const candidates = [
  { id: "barclays", institution: "Barclays" },
  { id: "aviva", institution: "Aviva" },
  { id: "sw", institution: "Scottish Widows" },
  { id: "midlands", institution: "Midlands Engineering / Pension Tracing Service" },
  { id: "nsi", institution: "NS&I" },
];

describe("parseReply", () => {
  it("reads the Aviva payout", () => {
    const p = parseReply({ from: AVIVA_REPLY.from, subject: AVIVA_REPLY.subject, text: AVIVA_REPLY.body.join("\n\n") }, candidates);
    expect(p).toMatchObject({ candidateId: "aviva", amount: 31_400, inTrust: false, productType: "life_policy" });
  });

  it("identifies the Scottish Widows product as a life policy not in trust", () => {
    const p = parseReply({ from: SW_REPLY.from, subject: SW_REPLY.subject, text: SW_REPLY.body.join("\n\n") }, candidates);
    expect(p).toMatchObject({ candidateId: "sw", amount: 40_000, productType: "life_policy", inTrust: false, reference: "SW-L2210487" });
  });

  it("matches a free-form email from a phone", () => {
    const p = parseReply({ from: "judge@gmail.com", subject: "midlands pension", text: "Midlands Engineering confirm the pension fund value is £12,500" }, candidates);
    expect(p).toMatchObject({ candidateId: "midlands", amount: 12_500, productType: "pension" });
  });

  it("returns no match for an unrelated email", () => {
    expect(parseReply({ from: "a@b.com", subject: "hello", text: "lunch?" }, candidates)).toMatchObject({ candidateId: null, amount: null });
  });
});

describe("parseReply · tricky replies", () => {
  const known = [
    { id: "nsi", institution: "NS&I" },
    { id: "aviva", institution: "Aviva" },
  ];
  it("reads a value written in words and ignores the prize", () => {
    const p = parseReply(
      { from: "bereavement@nsandi.com", subject: "", text: "Hi Daniel, so sorry for your loss. Having checked our records, your mum's Premium Bonds came to twenty-two thousand four hundred pounds at the date of death, which includes a £100 prize from October. We'll need the grant of probate before we can repay. Kind regards, NS&I Bereavement" },
      known,
    );
    expect(p).toMatchObject({ candidateId: "nsi", amount: 22400, probateRequired: true, confidence: "high" });
    expect(p.otherAmounts).toEqual([{ amount: 100, meaning: "prize" }]);
    expect(p.evidenceQuote).toContain("twenty-two thousand four hundred pounds");
    expect(p.actionsRequested).toContain("Send grant of probate");
  });
  it("reads the Aviva payout as in the estate", () => {
    const p = parseReply({ from: "", subject: "", text: "We confirm policy AV-8849201 was in force and the payout is £31,400.00. Not written in trust, so payable to the estate." }, known);
    expect(p).toMatchObject({ amount: 31400, inTrust: false, reference: "AV-8849201", evidenceQuote: "We confirm policy AV-8849201 was in force and the payout is £31,400.00" });
  });
  it("returns no value when the institution is still checking", () => {
    const p = parseReply({ from: "", subject: "", text: "Thank you for your letter. We are still checking our records and will write again within 10 working days." }, known);
    expect(p).toMatchObject({ amount: null, confidence: "low" });
  });
});

describe("wordsToNumber", () => {
  it("converts", () => {
    expect(wordsToNumber("twenty-two thousand four hundred")).toBe(22400);
    expect(wordsToNumber("one million two hundred and fifty thousand")).toBe(1250000);
    expect(wordsToNumber("a hundred")).toBe(100);
  });
});
