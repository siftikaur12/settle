import { replyAmounts } from "../replyParser";
import type { Extraction, Finding } from "../extract";
import { amountsIn } from "../extract";
import type { AssetCategory } from "../taxEngine";

const CATEGORIES: AssetCategory[] = ["bank", "savings", "life_policy", "pension", "property", "other"];
const LIABILITIES = ["funeral", "utility", "council_tax", "care", "other"] as const;

const near = (a: number, b: number) => Math.abs(a - b) < 0.005;

/** Keeps only AI findings whose cited line exists and whose value literally appears on that line. */
export function verifyFindings(raw: unknown, lines: string[]): { findings: Finding[]; rejected: number } {
  const list = Array.isArray(raw) ? raw : [];
  let rejected = 0;
  const findings: Finding[] = [];
  for (const r of list as Record<string, unknown>[]) {
    const kind = r.kind === "liability" || r.kind === "lead" ? r.kind : r.kind === "asset" ? "asset" : null;
    const line = Number(r.line);
    if (!kind || !Number.isInteger(line) || line < 0 || line >= lines.length) {
      rejected++;
      continue;
    }
    let value = typeof r.value === "number" && Number.isFinite(r.value) ? r.value : null;
    let detail = String(r.detail ?? "").slice(0, 240);
    if (value !== null && !amountsIn(lines[line]).some((a) => near(a, value!))) {
      value = null;
      detail = `${detail}${detail ? " · " : ""}AI-proposed amount not found on the cited line → left pending`;
    }
    findings.push({
      kind,
      category: kind === "liability" ? undefined : CATEGORIES.includes(r.category as AssetCategory) ? (r.category as AssetCategory) : "other",
      liabilityType: kind === "liability" ? (LIABILITIES.includes(r.liabilityType as (typeof LIABILITIES)[number]) ? (r.liabilityType as Finding["liabilityType"]) : "other") : undefined,
      institution: String(r.institution ?? "Unknown").slice(0, 80),
      label: String(r.label ?? "Item").slice(0, 120),
      value,
      line,
      detail,
    });
  }
  return { findings, rejected };
}

export function toExtraction(raw: Record<string, unknown>, lines: string[], model: string): Extraction & { rejected: number } {
  const { findings, rejected } = verifyFindings(raw.findings, lines);
  return {
    institution: typeof raw.institution === "string" && raw.institution ? raw.institution : null,
    institutionType: null,
    docType: typeof raw.docType === "string" ? raw.docType.slice(0, 60) : "Document",
    nameMatch: typeof raw.nameMatch === "boolean" ? raw.nameMatch : null,
    references: Array.isArray(raw.references) ? raw.references.filter((x): x is string => typeof x === "string").slice(0, 4) : [],
    findings,
    lineCount: lines.length,
    engine: "ai",
    model,
    rejected,
  };
}

/** An AI-read reply amount is only accepted if it appears verbatim in the email. */
export function verifyAmount(amount: unknown, text: string): number | null {
  if (typeof amount !== "number" || !Number.isFinite(amount)) return null;
  return [...amountsIn(text), ...replyAmounts(text).map((x) => x.amount)].some((a) => near(a, amount)) ? amount : null;
}
