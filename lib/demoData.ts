import type { Extraction } from "./extract";
import type { GiftExemption } from "./taxEngine";
import type { AssetCategory } from "./taxEngine";

export const ESTATE_EMAIL = "margaret.hale@estates.legacyai.co.uk";
export const DECEASED = {
  name: "Margaret Hale",
  dateOfDeath: "2026-09-14",
  address: "14 Larkfield Close, Solihull, B91 3QT",
  executor: "Daniel Hale",
};

export type SourceRef = { docId: string; snippetId?: string };

export interface DocLine {
  id?: string;
  text: string;
  amount?: string;
  date?: string;
}

export interface DocSection {
  title?: string;
  kind: "table" | "text" | "kv";
  lines: DocLine[];
  kv?: [string, string][];
}

export interface DemoDocContent {
  issuer: string;
  issuerTagline: string;
  accent: string;
  title: string;
  meta: [string, string][];
  sections: DocSection[];
  footer: string;
}

export interface EstateDocument {
  id: string;
  fileName: string;
  kind: "pdf" | "image";
  size: string;
  origin: "demo" | "upload";
  description: string;
  content?: DemoDocContent;
  objectUrl?: string;
  readStatus?: "reading" | "done" | "failed";
  readMethod?: "pdf-text" | "ocr";
  textLines?: string[];
  extraction?: Extraction;
}

export const DEMO_DOCUMENTS: EstateDocument[] = [
  {
    id: "barclays",
    fileName: "Barclays_Statement_Sept2026.pdf",
    kind: "pdf",
    size: "184 KB",
    origin: "demo",
    description: "Current account statement — closing balance, direct debits, historic transfers",
    content: {
      issuer: "Barclays",
      issuerTagline: "Barclays Bank UK PLC",
      accent: "#00aeef",
      title: "Current Account Statement",
      meta: [
        ["Account holder", "Mrs Margaret Hale (deceased 14 Sept 2026)"],
        ["Sort code / Account", "20-45-77 / ****3318"],
        ["Statement period", "15 Aug 2026 – 14 Sep 2026"],
      ],
      sections: [
        {
          title: "Recent transactions",
          kind: "table",
          lines: [
            { date: "01 Sep 2026", text: "DD AVIVA LIFE LTD — Ref AV-8849201", amount: "-£42.00", id: "dd-aviva" },
            { date: "01 Sep 2026", text: "DD SCOTTISH WIDOWS PENSION", amount: "-£180.00", id: "dd-sw" },
            { date: "03 Sep 2026", text: "DWP STATE PENSION", amount: "+£921.60" },
            { date: "08 Sep 2026", text: "SEVERN TRENT WATER", amount: "-£38.15" },
            { date: "14 Sep 2026", text: "CLOSING BALANCE", amount: "£18,450.00", id: "closing" },
          ],
        },
        {
          title: "Standing instructions",
          kind: "text",
          lines: [
            { id: "dd-aviva-recurring", text: "Direct Debit: Aviva Life Ltd — £42.00 monthly (since Jun 2011)" },
            { id: "dd-sw-recurring", text: "Direct Debit: Scottish Widows Pension — £180.00 monthly (since Feb 2004)" },
          ],
        },
        {
          title: "Archived transaction (retrieved for executor review)",
          kind: "table",
          lines: [
            { date: "12 Mar 2023", text: "FASTER PAYMENT TO D HALE — Ref: \"House deposit help\"", amount: "-£5,000.00", id: "gift" },
          ],
        },
      ],
      footer: "Barclays Bank UK PLC. Authorised by the Prudential Regulation Authority.",
    },
  },
  {
    id: "aviva",
    fileName: "Aviva_Policy_Letter.jpg",
    kind: "image",
    size: "1.2 MB",
    origin: "demo",
    description: "Photo of life cover policy letter",
    content: {
      issuer: "Aviva",
      issuerTagline: "Aviva Life & Pensions UK Ltd",
      accent: "#ffd900",
      title: "Your Life Cover — Annual Policy Statement",
      meta: [
        ["Policyholder", "Mrs Margaret Hale"],
        ["Policy number", "AV-8849201"],
        ["Product", "Over 50s Life Cover"],
      ],
      sections: [
        {
          kind: "text",
          lines: [
            { text: "Dear Mrs Hale," },
            { id: "policy", text: "Thank you for continuing to protect your loved ones with Aviva. Your life cover policy AV-8849201 remains in force." },
            { id: "premium", text: "Your monthly premium of £42.00 will continue to be collected by Direct Debit." },
            { id: "value", text: "Sum assured: value pending confirmation — please contact us for a current valuation." },
            { text: "This policy has not been written in trust." },
          ],
        },
      ],
      footer: "Aviva Life & Pensions UK Limited. Registered in England No. 3253947.",
    },
  },
  {
    id: "midlands",
    fileName: "Midlands_Engineering_Payslip.pdf",
    kind: "pdf",
    size: "96 KB",
    origin: "demo",
    description: "Historic payslip from former employer",
    content: {
      issuer: "Midlands Engineering",
      issuerTagline: "Midlands Engineering Ltd — Payroll",
      accent: "#334155",
      title: "Payslip",
      meta: [
        ["Employee", "M. Hale"],
        ["Employee no.", "ME-00417"],
        ["Pay date", "28 Mar 2009"],
      ],
      sections: [
        {
          kind: "kv",
          lines: [],
          kv: [
            ["Basic pay", "£2,140.00"],
            ["PAYE tax", "-£318.40"],
            ["National Insurance", "-£172.06"],
            ["Employee pension contribution (5%)", "-£107.00"],
            ["Net pay", "£1,542.54"],
          ],
        },
        {
          kind: "text",
          lines: [{ id: "pension", text: "Employee pension contribution deducted: £107.00 — Midlands Engineering Staff Pension Scheme" }],
        },
      ],
      footer: "Midlands Engineering Ltd, Unit 4 Tyseley Industrial Estate, Birmingham.",
    },
  },
  {
    id: "nsi",
    fileName: "NSI_Premium_Bonds.pdf",
    kind: "pdf",
    size: "72 KB",
    origin: "demo",
    description: "Premium Bonds holding statement",
    content: {
      issuer: "NS&I",
      issuerTagline: "National Savings and Investments",
      accent: "#6d2077",
      title: "Premium Bonds — Holding Statement",
      meta: [
        ["Holder", "Mrs Margaret Hale"],
        ["Holder's number", "44910283"],
        ["Statement date", "31 Aug 2026"],
      ],
      sections: [
        {
          kind: "text",
          lines: [{ id: "balance", text: "Total Premium Bonds held: £22,000.00" }],
        },
      ],
      footer: "NS&I is backed by HM Treasury.",
    },
  },
];

export type AssetStatus = "confirmed" | "pending" | "verified";

export interface EstateAsset {
  id: string;
  label: string;
  institution: string;
  category: AssetCategory;
  value: number | null;
  status: AssetStatus;
  note: string;
  source: SourceRef | "executor";
}

export const DEMO_ASSETS: EstateAsset[] = [
  { id: "property", label: "Main residence", institution: "14 Larkfield Close", category: "property", value: 410_000, status: "confirmed", note: "Executor-entered valuation", source: "executor" },
  { id: "nsi", label: "Premium Bonds #44910283", institution: "NS&I", category: "savings", value: 22_000, status: "confirmed", note: "Holding statement", source: { docId: "nsi", snippetId: "balance" } },
  { id: "barclays", label: "Current account ****3318", institution: "Barclays", category: "bank", value: 18_450, status: "confirmed", note: "Date-of-death balance (to be confirmed by bank)", source: { docId: "barclays", snippetId: "closing" } },
  { id: "aviva", label: "Life policy AV-8849201", institution: "Aviva", category: "life_policy", value: null, status: "pending", note: "£42/mo DD matched to policy letter", source: { docId: "aviva", snippetId: "value" } },
  { id: "sw", label: "Unidentified product — pension or life policy", institution: "Scottish Widows", category: "other", value: null, status: "pending", note: "£180/mo DD, no paperwork — details of all policies requested", source: { docId: "barclays", snippetId: "dd-sw" } },
  { id: "midlands", label: "Workplace pension", institution: "Midlands Engineering", category: "pension", value: null, status: "pending", note: "Payslip deduction — trace via Pension Tracing Service", source: { docId: "midlands", snippetId: "pension" } },
];

export interface EstateGift {
  id: string;
  recipient: string;
  date: string;
  value: number;
  reference: string;
  exemption?: GiftExemption;
  source: SourceRef | "executor";
}

export const DEMO_GIFT: EstateGift = {
  id: "gift-dhale",
  recipient: "D Hale",
  date: "2023-03-12",
  value: 5_000,
  reference: "House deposit help",
  source: { docId: "barclays", snippetId: "gift" },
};

export type LogKind = "read" | "match" | "flag" | "gift" | "info" | "ask" | "done";

export interface LogEntry {
  kind: LogKind;
  text: string;
  detail?: string;
  sources?: SourceRef[];
  reveals?: string | string[];
}

export const AGENT_LOG: LogEntry[] = [
  { kind: "info", text: `Estate workspace created. Inbound agent email assigned: ${ESTATE_EMAIL}` },
  { kind: "read", text: "Parsing Barclays_Statement_Sept2026.pdf", detail: "Deceased: Margaret Hale · DoD 14 Sep 2026 · closing balance £18,450.00", sources: [{ docId: "barclays", snippetId: "closing" }], reveals: "barclays" },
  { kind: "read", text: "Extracting recurring payments", detail: "2 direct debits found: £42.00/mo Aviva Life Ltd · £180.00/mo Scottish Widows Pension", sources: [{ docId: "barclays", snippetId: "dd-aviva-recurring" }, { docId: "barclays", snippetId: "dd-sw-recurring" }] },
  { kind: "read", text: "Parsing Aviva_Policy_Letter.jpg (OCR)", detail: "Policy #AV-8849201 · Over 50s Life Cover · value pending · not written in trust", sources: [{ docId: "aviva", snippetId: "policy" }] },
  { kind: "match", text: "Cross-match: £42/mo Barclays DD ↔ Aviva premium £42.00", detail: "Same payee, same amount, policy ref in DD narrative → Active Life Policy (value pending)", sources: [{ docId: "barclays", snippetId: "dd-aviva" }, { docId: "aviva", snippetId: "premium" }], reveals: "aviva" },
  { kind: "flag", text: "No document matches £180/mo payment to Scottish Widows", detail: "Scottish Widows sells both pensions and life cover, so this could be either → requesting details of all policies held (a life policy not in trust would be in the estate)", sources: [{ docId: "barclays", snippetId: "dd-sw" }], reveals: "sw" },
  { kind: "read", text: "Parsing Midlands_Engineering_Payslip.pdf", detail: "Employee pension contribution £107.00 deducted (2009)", sources: [{ docId: "midlands", snippetId: "pension" }] },
  { kind: "flag", text: "Workplace pension not recorded anywhere else", detail: "Flagged Workplace Pension → task added: Pension Tracing Service search", sources: [{ docId: "midlands", snippetId: "pension" }], reveals: "midlands" },
  { kind: "read", text: "Parsing NSI_Premium_Bonds.pdf", detail: "Holding #44910283 · balance £22,000.00", sources: [{ docId: "nsi", snippetId: "balance" }], reveals: "nsi" },
  { kind: "gift", text: "Scanning archived transactions for lifetime gifts (7-year lookback)", detail: "12 Mar 2023: £5,000.00 to D Hale, ref \"House deposit help\" → Potentially Exempt Transfer, 3 years 6 months before death (3 full years for taper)", sources: [{ docId: "barclays", snippetId: "gift" }], reveals: "gift-dhale" },
  { kind: "info", text: "Adding executor-entered main residence £410,000 (passes to direct descendants)", reveals: "property" },
  { kind: "info", text: "No mortgage or loan repayments found in the Barclays statement" },
];

export interface LetterSpec {
  id: string;
  institution: string;
  department: string;
  addressLines: string[];
  reference: string;
  subject: string;
  assetId?: string;
  body: string[];
  date: string;
}

export function buildLetters(today: string): LetterSpec[] {
  const intro = `I am writing as executor of the estate of the late Mrs Margaret Hale of ${DECEASED.address}, who died on 14 September 2026.`;
  const enclose = "I enclose a certified copy of the death certificate. Please update your records, stop any further payments or collections, and send all correspondence to the estate's dedicated address above.";
  return [
    {
      id: "barclays",
      institution: "Barclays",
      department: "Bereavement Service",
      addressLines: ["Barclays Bank UK PLC", "Leicester", "LE87 2BB"],
      reference: "Sort code 20-45-77, account ****3318",
      subject: "Notification of death and request for account closure",
      assetId: "barclays",
      body: [
        intro,
        enclose,
        "The statement closing balance is £18,450.00. As Mrs Hale's sole-account balances with Barclays appear to total less than £50,000, we understand a Grant of Probate is not required; please close the account and release the funds to the executor on receipt of the enclosed identification.",
        "Please confirm the date-of-death balance, any interest accrued, and cancel the direct debits to Aviva Life Ltd and Scottish Widows.",
      ],
    },
    {
      id: "aviva",
      institution: "Aviva",
      department: "Life Claims — Bereavement Team",
      addressLines: ["Aviva Life & Pensions UK Ltd", "Norwich", "NR1 3NS"],
      reference: "Policy AV-8849201",
      subject: "Notification of death and claim under life policy",
      assetId: "aviva",
      body: [
        intro,
        enclose,
        "Please confirm the sum assured payable under policy AV-8849201, whether the policy is held in trust, and the claim documents you require. Please cancel further premium collections of £42.00 per month.",
      ],
    },
    {
      id: "sw",
      institution: "Scottish Widows",
      department: "Bereavement Support",
      addressLines: ["Scottish Widows Ltd", "Edinburgh", "EH3 1HF"],
      reference: "Payer: Mrs M Hale — £180.00 monthly direct debit",
      subject: "Notification of death — request for details of all policies and plans",
      assetId: "sw",
      body: [
        intro,
        enclose,
        "Mrs Hale paid £180.00 per month to Scottish Widows by direct debit. We hold no paperwork for this, so please identify every policy or plan in her name — pension, life assurance or investment — and for each confirm the type of product, the value or sum payable at the date of death, whether it was written in trust, and any nomination or expression of wish on file.",
      ],
    },
    {
      id: "midlands",
      institution: "Midlands Engineering / Pension Tracing Service",
      department: "Pension Scheme Administrator (copied to Pension Tracing Service)",
      addressLines: ["Midlands Engineering Ltd", "Unit 4 Tyseley Industrial Estate", "Birmingham"],
      reference: "Former employee M. Hale, no. ME-00417",
      subject: "Notification of death — workplace pension enquiry",
      assetId: "midlands",
      body: [
        intro,
        enclose,
        "A 2009 payslip shows employee pension contributions to the Midlands Engineering Staff Pension Scheme. Please provide the scheme administrator's details, the member's benefits, and any death benefits payable. A parallel search has been lodged with the Pension Tracing Service.",
      ],
    },
    {
      id: "nsi",
      institution: "NS&I",
      department: "Bereavement Team",
      addressLines: ["National Savings and Investments", "Glasgow", "G58 1SB"],
      reference: "Holder's number 44910283",
      subject: "Notification of death — Premium Bonds",
      assetId: "nsi",
      body: [
        intro,
        enclose,
        "Please confirm the value of Premium Bonds held at the date of death (records show £22,000.00), any unclaimed prizes, and the process for repayment to the estate.",
      ],
    },
  ].map((l) => ({ ...l, date: today }));
}

export const BARCLAYS_PROBATE_THRESHOLD = {
  amount: 50_000,
  rule: "Barclays asks for a grant of probate if the person had more than £50,000 across their sole accounts with Barclays (joint accounts don't need probate).",
  source: "barclays.co.uk/bereavement",
  checked: "November 2026",
};

export const SW_REPLY = {
  from: "bereavement@scottishwidows.co.uk",
  to: ESTATE_EMAIL,
  subject: "RE: Mrs Margaret Hale (deceased) — policies held with Scottish Widows",
  body: [
    "Dear Mr Hale,",
    "We are sorry to hear of Mrs Hale's death. We have searched our records and found one plan in her name.",
    "Whole of Life Assurance policy SW-L2210487, monthly premium £180.00. This is a life assurance policy, not a pension. The sum assured payable on death is £40,000.00.",
    "The policy was not written in trust, so the proceeds will be paid to the estate on receipt of the grant of probate.",
    "Yours sincerely,\nScottish Widows Bereavement Team",
  ],
};

export const AVIVA_REPLY = {
  from: "claims@aviva.co.uk",
  to: ESTATE_EMAIL,
  subject: "RE: Policy AV-8849201 — Mrs Margaret Hale (deceased)",
  body: [
    "Dear Mr Hale,",
    "Thank you for notifying us of Mrs Hale's death. Please accept our condolences.",
    "We confirm that policy AV-8849201 was in force at the date of death and the policy payout is confirmed at £31,400.00. The policy was not written in trust, so the proceeds are payable to the estate.",
    "Kind regards,\nAviva Life Claims",
  ],
  amount: 31_400,
};
