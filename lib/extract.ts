import type { AssetCategory } from "./taxEngine";

export type InstitutionType = "bank" | "savings" | "insurer" | "pension" | "registrar" | "investment" | "utility" | "council" | "funeral" | "care";

interface Institution {
  name: string;
  re: RegExp;
  type: InstitutionType;
}

const INSTITUTIONS: Institution[] = [
  ["Barclays", /\bbarclays\b/i, "bank"],
  ["HSBC", /\bhsbc\b/i, "bank"],
  ["First Direct", /\bfirst direct\b/i, "bank"],
  ["Lloyds", /\blloyds\b/i, "bank"],
  ["Halifax", /\bhalifax\b/i, "bank"],
  ["NatWest", /\bnat ?west\b/i, "bank"],
  ["RBS", /\broyal bank of scotland\b|\brbs\b/i, "bank"],
  ["Santander", /\bsantander\b/i, "bank"],
  ["Nationwide", /\bnationwide\b/i, "bank"],
  ["TSB", /\btsb\b/i, "bank"],
  ["Monzo", /\bmonzo\b/i, "bank"],
  ["Starling", /\bstarling\b/i, "bank"],
  ["Metro Bank", /\bmetro bank\b/i, "bank"],
  ["Co-operative Bank", /\bco-?operative bank\b/i, "bank"],
  ["Virgin Money", /\bvirgin money\b/i, "bank"],
  ["NS&I", /\bns&i\b|\bnational savings\b|\bpremium bonds\b/i, "savings"],
  ["Scottish Widows", /\bscottish widows\b/i, "insurer"],
  ["Aviva", /\baviva\b/i, "insurer"],
  ["Legal & General", /\blegal (&|and) general\b/i, "insurer"],
  ["Royal London", /\broyal london\b/i, "insurer"],
  ["Prudential", /\bprudential\b/i, "insurer"],
  ["Zurich", /\bzurich\b/i, "insurer"],
  ["LV=", /\blv=|\bliverpool victoria\b/i, "insurer"],
  ["Phoenix Life", /\bphoenix life\b/i, "insurer"],
  ["Standard Life", /\bstandard life\b/i, "pension"],
  ["Aegon", /\baegon\b/i, "pension"],
  ["NEST", /\bnest pensions?\b/i, "pension"],
  ["Computershare", /\bcomputershare\b/i, "registrar"],
  ["Equiniti", /\bequiniti\b/i, "registrar"],
  ["Link Group", /\blink (group|asset services|market services)\b/i, "registrar"],
  ["Vanguard", /\bvanguard\b/i, "investment"],
  ["Hargreaves Lansdown", /\bhargreaves lansdown\b/i, "investment"],
  ["AJ Bell", /\baj bell\b/i, "investment"],
  ["Fidelity", /\bfidelity\b/i, "investment"],
  ["interactive investor", /\binteractive investor\b/i, "investment"],
  ["British Gas", /\bbritish gas\b/i, "utility"],
  ["Octopus Energy", /\boctopus energy\b/i, "utility"],
  ["EDF", /\bedf( energy)?\b/i, "utility"],
  ["E.ON", /\be\.?on( next)?\b/i, "utility"],
  ["OVO", /\bovo\b/i, "utility"],
  ["Severn Trent", /\bsevern trent\b/i, "utility"],
  ["Thames Water", /\bthames water\b/i, "utility"],
  ["BT", /\bbt group\b|\bbritish telecom/i, "utility"],
  ["Co-op Funeralcare", /\bfuneralcare\b/i, "funeral"],
].map(([name, re, type]) => ({ name, re, type }) as Institution);

export type LiabilityType = "funeral" | "utility" | "council_tax" | "care" | "other";

export interface Finding {
  kind: "asset" | "liability" | "lead";
  category?: AssetCategory;
  liabilityType?: LiabilityType;
  institution: string;
  label: string;
  value: number | null;
  line: number;
  detail: string;
}

export interface Extraction {
  institution: string | null;
  institutionType: InstitutionType | null;
  docType: string;
  nameMatch: boolean | null;
  references: string[];
  findings: Finding[];
  lineCount: number;
  engine?: "rules" | "ai";
  model?: string;
}

const MONEY = /£\s?(\d{1,3}(?:,\d{3})+|\d+)(\.\d{2})?/g;

export function amountsIn(line: string): number[] {
  return [...line.matchAll(MONEY)].map((m) => Number(m[1].replace(/,/g, "") + (m[2] ?? "")));
}

function findAmount(lines: string[], phrases: RegExp[]): { value: number; line: number } | null {
  for (const p of phrases) {
    for (let i = 0; i < lines.length; i++) {
      if (!p.test(lines[i])) continue;
      const here = amountsIn(lines[i]);
      if (here.length) return { value: here[here.length - 1], line: i };
      const next = lines[i + 1] ? amountsIn(lines[i + 1]) : [];
      if (next.length) return { value: next[0], line: i + 1 };
    }
  }
  return null;
}

const firstLine = (lines: string[], re: RegExp) => lines.findIndex((l) => re.test(l));

const REF_PATTERNS: [string, RegExp][] = [
  ["Account", /account (?:number|no\.?)\s*[:#]?\s*([*\dX-]{4,})/i],
  ["Policy", /policy (?:number|no\.?)\s*[:#]?\s*([A-Z0-9][A-Z0-9-]{3,})/i],
  ["Holder", /(?:holder'?s?|shareholder) (?:reference )?(?:number|no\.?|ref(?:erence)?)\s*[:#]?\s*([A-Z0-9]{5,})/i],
  ["SRN", /\bSRN\s*[:#]?\s*([A-Z0-9]{5,})/],
  ["Customer", /customer (?:number|no\.?|reference)\s*[:#]?\s*([A-Z0-9-]{4,})/i],
];

export function extractFromText(rawLines: string[], ctx: { deceasedName: string }): Extraction {
  const lines = rawLines.map((l) => l.replace(/\s+/g, " ").trim()).filter(Boolean);
  const text = lines.join("\n");
  const lower = text.toLowerCase();

  const inst = INSTITUTIONS.map((i) => ({ i, at: text.search(i.re) }))
    .filter((x) => x.at >= 0)
    .sort((a, b) => a.at - b.at)[0]?.i;
  const councilLine = firstLine(lines, /\b([A-Z][A-Za-z ]+ (?:Borough |City |District |County )?Council)\b/);
  const councilName = councilLine >= 0 ? lines[councilLine].match(/\b([A-Z][A-Za-z ]+ (?:Borough |City |District |County )?Council)\b/)?.[1] ?? null : null;
  const institution = inst?.name ?? (/council tax/i.test(text) ? councilName : null) ?? null;
  const name = institution ?? (lines[0]?.slice(0, 40) || "Unknown issuer");

  const surname = ctx.deceasedName.trim().split(/\s+/).pop()?.toLowerCase();
  const nameMatch = surname && surname.length > 1 ? lower.includes(surname) : null;

  const references = REF_PATTERNS.flatMap(([label, re]) => {
    const m = text.match(re);
    return m ? [`${label} ${m[1]}`] : [];
  });
  const refSuffix = references[0] ? ` · ${references[0]}` : "";

  const findings: Finding[] = [];
  const has = (re: RegExp) => re.test(text);
  let docType = "Unrecognised document";

  const isShares = has(/\bdividend\b|\bshares? held\b|\bordinary shares\b|\bshareholding\b|\bshare certificate\b/i);
  const isFuneral = has(/\bfuneral\b/i) && has(/\binvoice\b|\baccount\b|\bestimate\b|\btotal\b/i);
  const isCouncil = has(/\bcouncil tax\b/i);
  const isCare = has(/\bcare home\b|\bresidential care\b|\bnursing (home|care)\b/i) && has(/\bfees?\b|\binvoice\b/i);
  const isUtility = inst?.type === "utility" || (has(/\bfinal (bill|statement)\b/i) && has(/\b(gas|electricity|energy|water)\b/i)) || has(/\b(final|closing) (bill|account|statement)\b.*\b(energy|gas|electricity|water)\b|\b(electricity|gas|water) (bill|charges)\b/i);
  const liabilityPhrases = [/total (amount )?(now )?due/i, /amount (now )?due/i, /balance (now )?due/i, /amount owed|balance owed|you owe/i, /outstanding balance|balance outstanding/i, /total to pay|please pay/i, /\btotal\b/i];

  if (isShares) {
    docType = "Dividend / shareholding statement";
    const company = [...text.matchAll(/([A-Z][A-Za-z&.'\- ]{2,40}?\s(?:Holdings\s)?(?:plc|PLC|Plc))\b/g)]
      .map((m) => m[1].trim())
      .find((c) => !INSTITUTIONS.some((i) => i.type === "registrar" && i.re.test(c)));
    const sharesLine = firstLine(lines, /(shares? held|number of shares|holding)\b.*\d/i);
    const shares = sharesLine >= 0 ? lines[sharesLine].match(/(\d{1,3}(?:,\d{3})+|\d+)(?=\s*(?:ordinary\s)?shares?\b)|(?:shares? held|number of shares|holding)[^\d£]*(\d{1,3}(?:,\d{3})+|\d+)/i) : null;
    const count = shares ? (shares[1] ?? shares[2]) : null;
    const valued = findAmount(lines, [/market value|valuation|value of (your )?holding|holding value/i]);
    const div = findAmount(lines, [/(net )?dividend (paid|payment|amount)|amount paid/i]);
    findings.push({
      kind: "asset",
      category: "savings",
      institution: company ? `${company} (via ${name})` : name,
      label: `Shareholding${count ? `: ${count} ordinary shares` : ""}${company ? ` in ${company}` : ""}`,
      value: valued?.value ?? null,
      line: valued?.line ?? (sharesLine >= 0 ? sharesLine : 0),
      detail: `${valued ? "Holding valuation stated on document" : "No valuation on a dividend statement → date-of-death valuation requested from the registrar"}${div ? ` · last dividend ${gbpPlain(div.value)} (dividends paid after death also belong to the estate)` : ""}`,
    });
  } else if (isFuneral) {
    docType = "Funeral invoice";
    const a = findAmount(lines, liabilityPhrases);
    findings.push({ kind: "liability", liabilityType: "funeral", institution: name, label: "Funeral costs", value: a?.value ?? null, line: a?.line ?? 0, detail: "Reasonable funeral costs are deductible from the estate for IHT" });
  } else if (isCouncil) {
    docType = "Council tax bill";
    const a = findAmount(lines, liabilityPhrases);
    findings.push({ kind: "liability", liabilityType: "council_tax", institution: name, label: "Council tax owed to date of death", value: a?.value ?? null, line: a?.line ?? 0, detail: "Debt owed at death → deductible" });
  } else if (isCare) {
    docType = "Care fees invoice";
    const a = findAmount(lines, liabilityPhrases);
    findings.push({ kind: "liability", liabilityType: "care", institution: name, label: "Care fees owed", value: a?.value ?? null, line: a?.line ?? 0, detail: "Debt owed at death → deductible" });
  } else if (isUtility) {
    docType = "Utility bill";
    const credit = has(/\bin credit\b|\bcredit balance\b/i);
    const a = findAmount(lines, liabilityPhrases);
    if (credit && a) {
      findings.push({ kind: "asset", category: "other", institution: name, label: `Account in credit${refSuffix}`, value: a.value, line: a.line, detail: "Credit balance is refundable to the estate" });
    } else {
      findings.push({ kind: "liability", liabilityType: "utility", institution: name, label: `Final bill${refSuffix}`, value: a?.value ?? null, line: a?.line ?? 0, detail: "Final bill owed at death → deductible" });
    }
  } else if (has(/sum assured|life cover|life (assurance|insurance)|death benefit/i) && (inst?.type === "insurer" || has(/\bpolicy\b/i))) {
    docType = "Life policy document";
    const a = findAmount(lines, [/sum assured/i, /death benefit|amount payable|payout/i]);
    const inTrust = has(/not (been )?(written|held|placed) in trust/i) ? false : has(/(written|held|placed) in trust/i) ? true : null;
    findings.push({
      kind: "asset",
      category: "life_policy",
      institution: name,
      label: `Life policy${refSuffix.replace(" · ", " ")}`,
      value: inTrust ? 0 : (a?.value ?? null),
      line: a?.line ?? firstLine(lines, /policy/i),
      detail: inTrust === true ? "Written in trust → paid outside the estate" : inTrust === false ? "Not written in trust → payable to the estate" : "Trust status unknown → asking insurer",
    });
  } else if (has(/\bpension\b|\bannuity\b|\bdrawdown\b|\bretirement (plan|account)\b/i) && !has(/state pension/i)) {
    docType = "Pension statement";
    const a = findAmount(lines, [/fund value|plan value|pot value|transfer value|total value/i]);
    findings.push({ kind: "asset", category: "pension", institution: name, label: `Pension${refSuffix.replace(" · ", " ")}`, value: a?.value ?? null, line: a?.line ?? firstLine(lines, /pension/i), detail: a ? "Fund value stated on document" : "No fund value → request from provider" });
  } else if (inst?.type === "savings" || has(/\bpremium bonds\b|\bisa\b|\bsavings account\b|\bbond\b/i)) {
    docType = "Savings / investment statement";
    const a = findAmount(lines, [/total (premium bonds )?(value|held|holding)/i, /market value|valuation|current value/i, /closing balance|balance/i]);
    findings.push({ kind: "asset", category: "savings", institution: name, label: `Savings / investments${refSuffix}`, value: a?.value ?? null, line: a?.line ?? 0, detail: a ? "Value stated on document" : "No value found → request from provider" });
  } else if (inst?.type === "investment") {
    docType = "Investment statement";
    const a = findAmount(lines, [/total (portfolio |account )?value|market value|valuation/i]);
    findings.push({ kind: "asset", category: "savings", institution: name, label: `Investment account${refSuffix}`, value: a?.value ?? null, line: a?.line ?? 0, detail: a ? "Value stated on document" : "No value found → request from provider" });
  } else if (inst?.type === "bank" || has(/\bsort code\b|\bclosing balance\b|\bcurrent account\b/i)) {
    docType = "Bank statement";
    const a = findAmount(lines, [/closing balance|balance carried forward|balance at/i, /\bbalance\b/i]);
    findings.push({ kind: "asset", category: "bank", institution: name, label: `Bank account${refSuffix}`, value: a?.value ?? null, line: a?.line ?? 0, detail: a ? "Statement balance — date-of-death balance to be confirmed by bank" : "No balance found → request from bank" });
    lines.forEach((l, i) => {
      if (!/\b(dd|direct debit|s\/o|standing order)\b/i.test(l)) return;
      const payee = INSTITUTIONS.find((x) => (x.type === "insurer" || x.type === "pension") && x.re.test(l));
      if (!payee || payee.name === name) return;
      const amt = amountsIn(l)[0];
      findings.push({
        kind: "lead",
        category: "other",
        institution: payee.name,
        label: payee.type === "pension" ? "Possible pension (from direct debit)" : "Possible policy or pension (from direct debit)",
        value: null,
        line: i,
        detail: `${amt ? `${gbpPlain(amt)} regular payment` : "Regular payment"} to ${payee.name} → letter drafted asking for details of all policies held`,
      });
    });
  }

  return { institution, institutionType: inst?.type ?? (institution ? "council" : null), docType, nameMatch, references, findings, lineCount: lines.length, engine: "rules" };
}

function gbpPlain(n: number) {
  return `£${n.toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function normaliseLines(rawLines: string[]) {
  return rawLines.map((l) => l.replace(/\s+/g, " ").trim()).filter(Boolean);
}
