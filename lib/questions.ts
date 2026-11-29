export type WillAnswer = "will-descendants" | "will-others" | "intestate-children" | "intestate-no-children";
export type ValuationAnswer = "rics" | "agent" | "estimate";

export interface Bills {
  councilTax: number;
  utilities: number;
  careFees: number;
  other: number;
}

export type LateSpouseAnswer = "all" | "partial" | "none";

export const LATE_SPOUSE_LABEL: Record<LateSpouseAnswer, string> = {
  all: "Yes — everything went to the deceased (or the spouse died before the allowances were used)",
  partial: "Partly — some went to children or others",
  none: "No / don't know",
};

import type { AdviceFlag } from "./advice";

export interface ExecutorAnswers {
  flags?: AdviceFlag[];
  lateSpouse?: LateSpouseAnswer;
  funeral?: number;
  bills?: Bills;
  otherGifts?: "none" | "added";
  will?: WillAnswer;
  valuation?: ValuationAnswer;
}

export type QuestionId = "funeral" | "bills" | "otherGifts" | "will" | "lateSpouse" | "valuation";

export const QUESTION_ORDER: QuestionId[] = ["funeral", "bills", "otherGifts", "will", "lateSpouse", "valuation"];

export const WILL_LABEL: Record<WillAnswer, string> = {
  "will-descendants": "There's a will — the home goes to children / grandchildren",
  "will-others": "There's a will — the home goes to someone else",
  "intestate-children": "No will — there are children (they inherit under intestacy rules)",
  "intestate-no-children": "No will — no children or grandchildren",
};

export const VALUATION_LABEL: Record<ValuationAnswer, string> = {
  rics: "Formal valuation by a RICS surveyor",
  agent: "Estate agent market appraisal(s)",
  estimate: "Online estimate or my own estimate",
};

export const passesToDescendantsFor = (w: WillAnswer) => w === "will-descendants" || w === "intestate-children";
export const hasWill = (w?: WillAnswer) => w === "will-descendants" || w === "will-others";

export const isAnswered = (a: ExecutorAnswers, q: QuestionId) => a[q] !== undefined;
export const openQuestions = (a: ExecutorAnswers) => QUESTION_ORDER.filter((q) => !isAnswered(a, q));

export const billsTotal = (b?: Bills) => (b ? b.councilTax + b.utilities + b.careFees + b.other : 0);

export const DEMO_ANSWERS: Required<Pick<ExecutorAnswers, "funeral" | "bills">> = {
  funeral: 4_750,
  bills: { councilTax: 312.4, utilities: 0, careFees: 0, other: 0 },
};
