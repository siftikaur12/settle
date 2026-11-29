import type { AssetCategory } from "./taxEngine";
import { DECEASED, ESTATE_EMAIL, type EstateAsset, type EstateGift, type LetterSpec } from "./demoData";
import { gbp, ukDate } from "./format";

export type MaritalStatus = "widowed" | "married" | "single" | "divorced";

export interface EstateInputs {
  residenceValue: number;
  passesToDescendants: boolean;
  maritalStatus: MaritalStatus;
  transferredNrb: number;
  transferredRnrb: number;
  spouseAll: boolean;
  toSpouse: number;
  toCharity: number;
  liabilities: number;
}

export function inputsFromProfile(p: EstateProfile): EstateInputs {
  return {
    residenceValue: p.residenceValue,
    passesToDescendants: p.passesToDescendants,
    maritalStatus: p.deceased.maritalStatus,
    transferredNrb: p.transferredNrb,
    transferredRnrb: p.transferredRnrb ?? 0,
    spouseAll: p.spouseAll ?? p.deceased.maritalStatus === "married",
    toSpouse: 0,
    toCharity: p.toCharity ?? 0,
    liabilities: 0,
  };
}

export interface Beneficiary {
  id: string;
  name: string;
  relationship: string;
  share: string;
  email: string;
}

export interface EstateProfile {
  mode: "demo" | "custom";
  updatedAt: number;
  deceased: { name: string; dateOfDeath: string; address: string; maritalStatus: MaritalStatus };
  executor: { name: string; email: string; relationship: string };
  beneficiaries: Beneficiary[];
  residenceValue: number;
  passesToDescendants: boolean;
  transferredNrb: number;
  transferredRnrb?: number;
  spouseAll?: boolean;
  toCharity?: number;
}

export interface EstateInfo {
  isDemo: boolean;
  name: string;
  firstName: string;
  dateOfDeath: string;
  address: string;
  executor: string;
  executorEmail: string;
  email: string;
  beneficiaries: Beneficiary[];
}

export const DEMO_PROFILE: EstateProfile = {
  mode: "demo",
  updatedAt: 0,
  deceased: { name: DECEASED.name, dateOfDeath: DECEASED.dateOfDeath, address: DECEASED.address, maritalStatus: "widowed" },
  executor: { name: DECEASED.executor, email: "daniel.hale@example.com", relationship: "Son" },
  beneficiaries: [
    { id: "b1", name: "Daniel Hale", relationship: "Son", share: "50%", email: "daniel.hale@example.com" },
    { id: "b2", name: "Claire Hale", relationship: "Daughter", share: "50%", email: "claire.hale@example.com" },
  ],
  residenceValue: 410_000,
  passesToDescendants: true,
  transferredNrb: 0,
};

export function estateEmailFor(name: string) {
  const slug = name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z\s-]/g, "")
    .trim()
    .split(/[\s-]+/)
    .filter(Boolean)
    .join(".");
  return `${slug || "estate"}@estates.legacyai.co.uk`;
}

export function estateInfo(p: EstateProfile): EstateInfo {
  const isDemo = p.mode === "demo";
  return {
    isDemo,
    name: p.deceased.name,
    firstName: p.deceased.name.split(" ")[0] ?? p.deceased.name,
    dateOfDeath: p.deceased.dateOfDeath,
    address: p.deceased.address,
    executor: p.executor.name,
    executorEmail: p.executor.email,
    email: isDemo ? ESTATE_EMAIL : estateEmailFor(p.deceased.name),
    beneficiaries: p.beneficiaries,
  };
}

const CATEGORY_REQUEST: Record<AssetCategory, { subject: string; ask: string }> = {
  bank: {
    subject: "Notification of death — account closure",
    ask: "Please confirm the balance at the date of death, any interest accrued, freeze the account, cancel any standing orders or direct debits, and advise whether funds can be released without a Grant of Probate.",
  },
  savings: {
    subject: "Notification of death — savings and investments",
    ask: "Please confirm the value held at the date of death, any interest or prizes due, and the process for repayment to the estate.",
  },
  life_policy: {
    subject: "Notification of death — claim under life policy",
    ask: "Please confirm the sum payable, whether the policy is held in trust, and the claim documents you require. Please stop any further premium collections.",
  },
  pension: {
    subject: "Notification of death — pension benefits",
    ask: "Please confirm the fund value at the date of death, any death benefits or lump sums payable, and any expression of wish or nomination on file.",
  },
  property: { subject: "Notification of death", ask: "Please update your records." },
  other: {
    subject: "Notification of death — request for valuation",
    ask: "Please confirm the value of any holding at the date of death and the process for releasing it to the estate.",
  },
};

export function buildCustomLetters(estate: EstateInfo, assets: EstateAsset[], today: string): LetterSpec[] {
  const intro = `I am writing as executor of the estate of the late ${estate.name}${estate.address ? ` of ${estate.address}` : ""}, who died on ${ukDate(estate.dateOfDeath)}.`;
  const enclose = "I enclose a certified copy of the death certificate. Please update your records, stop any further payments or collections, and send all correspondence to the estate's dedicated address above.";
  return assets
    .filter((a) => a.category !== "property")
    .map((a) => {
      const req = CATEGORY_REQUEST[a.category];
      const known = a.value !== null ? ` Our records indicate a value of approximately ${gbp(a.value, 2)}.` : "";
      return {
        id: a.id,
        institution: a.institution,
        department: "Bereavement Team",
        addressLines: [a.institution, a.category === "bank" || a.category === "savings" ? "Postal address from its bereavement page, or notify via the Death Notification Service (deathnotificationservice.co.uk)" : "Postal address from the institution's bereavement page"],
        reference: a.label,
        subject: req.subject,
        assetId: a.id,
        body: [intro, enclose, req.ask + known],
        date: today,
      };
    });
}

export function letterText(l: LetterSpec, estate: EstateInfo) {
  return [
    `From: ${estate.executor}, Executor — Estate of the late ${estate.name}`,
    `Reply-To: ${estate.email}`,
    "",
    l.department,
    ...l.addressLines,
    "",
    l.date,
    "",
    `Our ref: Estate of ${estate.name} (deceased) · Your ref: ${l.reference}`,
    "",
    `Re: ${l.subject}`,
    "",
    "Dear Sir or Madam,",
    "",
    ...l.body.flatMap((p) => [p, ""]),
    `Please reply to ${estate.email}.`,
    "",
    "Yours faithfully,",
    "",
    estate.executor,
    `Executor of the Estate of ${estate.name}`,
    "",
    "Enc: Certified copy of death certificate",
  ].join("\n");
}

export type { EstateGift };
