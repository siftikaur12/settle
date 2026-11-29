import { describe, expect, it } from "vitest";
import { parseReply } from "./replyParser";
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
