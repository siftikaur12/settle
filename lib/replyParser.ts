import type { AssetCategory } from "./taxEngine";

export interface ReplyCandidate {
  id: string;
  institution: string;
}

export interface InboundEmail {
  id: string;
  from: string;
  to: string;
  subject: string;
  text: string;
  receivedAt: string;
}


const keyFor = (name: string) =>
  name
    .split(" / ")[0]
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9 ]/g, "")
    .trim();

export function matchCandidate(email: Pick<InboundEmail, "from" | "subject" | "text">, candidates: ReplyCandidate[]) {
  const hay = `${email.from}\n${email.subject}\n${email.text}`.toLowerCase().replace(/&/g, "and");
  const fromDomain = email.from.toLowerCase().split("@")[1] ?? "";
  let best: { c: ReplyCandidate; score: number } | null = null;
  for (const c of candidates) {
    const key = keyFor(c.institution);
    if (!key) continue;
    const compact = key.replace(/\s/g, "");
    let score = 0;
    if (fromDomain.includes(compact)) score += 3;
    if (hay.includes(key)) score += 2;
    else if (key.split(" ")[0].length > 3 && hay.includes(key.split(" ")[0])) score += 1;
    if (score > 0 && (!best || score > best.score)) best = { c, score };
  }
  return best?.c ?? null;
}

export type Confidence = "high" | "medium" | "low";

export interface ReplyAmount {
  amount: number;
  text: string;
  index: number;
}

const UNITS: Record<string, number> = {
  zero: 0, one: 1, a: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19,
  twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90,
};
const SCALES: Record<string, number> = { thousand: 1_000, million: 1_000_000 };
const NUM_WORD = `(?:${[...Object.keys(UNITS), "hundred", ...Object.keys(SCALES)].join("|")})`;
const WORD_MONEY = new RegExp(`\\b(${NUM_WORD}(?:(?:[\\s-]+|\\s+and\\s+)${NUM_WORD})*)\\s+(?:pounds|pound|gbp)\\b`, "gi");
const DIGIT_MONEY = /£\s?(\d[\d,]*(?:\.\d{1,2})?)\s*(k|m|million)?\b|\b(\d[\d,]*(?:\.\d{1,2})?)\s*(?:pounds|gbp)\b/gi;

/** "twenty-two thousand four hundred" → 22400. */
export function wordsToNumber(words: string): number | null {
  let total = 0, current = 0, seen = false;
  for (const w of words.toLowerCase().split(/[\s-]+/)) {
    if (!w || w === "and") continue;
    if (w in UNITS) current += UNITS[w];
    else if (w === "hundred") current = (current || 1) * 100;
    else if (w in SCALES) {
      total += (current || 1) * SCALES[w];
      current = 0;
    } else return null;
    seen = true;
  }
  return seen ? total + current : null;
}

/** Every money amount in the text, written in digits (£1,234.56 / 1234 pounds) or words (twenty pounds). */
export function replyAmounts(text: string): ReplyAmount[] {
  const out: ReplyAmount[] = [];
  for (const m of text.matchAll(DIGIT_MONEY)) {
    const n = Number((m[1] ?? m[3]).replace(/,/g, ""));
    const unit = m[2]?.toLowerCase();
    out.push({ amount: unit === "k" ? n * 1_000 : unit ? n * 1_000_000 : n, text: m[0].trim(), index: m.index ?? 0 });
  }
  for (const m of text.matchAll(WORD_MONEY)) {
    const n = wordsToNumber(m[1]);
    if (n !== null && n > 0) out.push({ amount: n, text: m[0].trim(), index: m.index ?? 0 });
  }
  return out.sort((a, b) => a.index - b.index);
}

const VALUE_CUE = /came to|comes to|total(?:led|s)?|balance|valued?\b|value of|worth|payout|pay(?:able|ment of)|sum assured|death benefit|fund value|amount (?:payable|due)|date of death|confirm(?:ed)? (?:at|as)|stands? at|amounts? to/i;
const IGNORE_CUE = /prize|interest|premium(?!\s+bonds?)|\bfee|charge|per month|monthly|a month|\/mo\b|dividend|tax (?:deducted|credit)|excess|refund/i;

function contextOf(text: string, a: ReplyAmount) {
  const before = text.slice(Math.max(0, a.index - 60), a.index);
  const after = text.slice(a.index + a.text.length, a.index + a.text.length + 40);
  const cut = (s: string, fromEnd: boolean) => {
    const parts = s.split(/[.!?;\n]|,\s(?:which|including|plus|and)\b/);
    return fromEnd ? parts[parts.length - 1] : parts[0];
  };
  return { before: cut(before, true), after: cut(after, false) };
}

function meaningOf(ctx: { before: string; after: string }) {
  const m = `${ctx.before} ${ctx.after}`.match(IGNORE_CUE);
  return m ? m[0].toLowerCase().replace(/^premium$/, "premium") : "other amount";
}

function sentenceAround(text: string, index: number) {
  const isEnd = (k: number) => /[.!?\n]/.test(text[k]) && !(text[k] === "." && /\d/.test(text[k - 1] ?? "") && /\d/.test(text[k + 1] ?? ""));
  let start = index;
  while (start > 0 && !isEnd(start - 1)) start--;
  let end = index;
  while (end < text.length && !isEnd(end)) end++;
  return text.slice(start, end).trim();
}

export interface ParsedReply {
  candidateId: string | null;
  institution: string | null;
  amount: number | null;
  productType: Extract<AssetCategory, "life_policy" | "pension"> | null;
  inTrust: boolean | null;
  reference: string | null;
  valueText: string | null;
  evidenceQuote: string | null;
  otherAmounts: { amount: number; meaning: string }[];
  probateRequired: boolean | null;
  actionsRequested: string[];
  confidence: Confidence;
}

export function parseReply(email: Pick<InboundEmail, "from" | "subject" | "text">, candidates: ReplyCandidate[]): ParsedReply {
  const c = matchCandidate(email, candidates);
  const t = email.text;
  const scored = replyAmounts(t).map((a) => {
    const ctx = contextOf(t, a);
    const near = `${ctx.before} ${ctx.after}`;
    const ignore = IGNORE_CUE.test(near);
    const cue = VALUE_CUE.test(near);
    return { a, ctx, ignore, cue, score: (cue ? 2 : 0) - (ignore ? 3 : 0) };
  });
  const usable = scored.filter((x) => !x.ignore);
  const best = usable.sort((x, y) => y.score - x.score || y.a.amount - x.a.amount)[0];
  const others = scored.filter((x) => x !== best).map((x) => ({ amount: x.a.amount, meaning: meaningOf(x.ctx) }));
  const stillChecking = /still (?:checking|looking|investigating|reviewing)|will (?:write|reply|respond|be in touch|contact you) (?:again|shortly|within|once)|unable to (?:locate|find|confirm)|no record/i.test(t);

  const productType = /\bnot a pension\b/i.test(t) || /life (assurance|policy|cover|insurance)|whole of life|sum assured|policy payout/i.test(t) ? "life_policy" : /\bpension\b|drawdown|annuity/i.test(t) ? "pension" : null;
  const inTrust = /not (been )?(written|held|placed) in (a )?trust/i.test(t) ? false : /(written|held|placed) in (a )?trust/i.test(t) ? true : null;
  const reference = t.match(/\b(?:policy|plan|account)\s+(?:number\s+|no\.?\s*)?([A-Z]{1,4}-?[A-Z0-9]*\d{4,}[A-Z0-9-]*)/)?.[1] ?? null;
  const probateRequired = /(?:need|require|requires|needed|required|before)[^.]{0,60}(?:grant of probate|probate|letters of administration)|(?:grant of probate|probate)[^.]{0,30}(?:is|will be) (?:needed|required)/i.test(t)
    ? true
    : /(?:no need for|without|not (?:need|require)[^.]{0,20})(?: a)? (?:grant of )?probate/i.test(t)
      ? false
      : null;
  const actions: string[] = [];
  if (probateRequired) actions.push("Send grant of probate");
  if (/death certificate/i.test(t)) actions.push("Send death certificate");
  if (/claim form|form enclosed|complete (?:the|our) form/i.test(t)) actions.push("Complete their claim form");
  if (/proof of (?:identity|id)|identification/i.test(t)) actions.push("Provide proof of identity");
  if (stillChecking) actions.push("Wait for their follow-up reply");

  const amount = stillChecking && !best?.cue ? null : best ? best.a.amount : null;
  const confidence: Confidence = amount === null ? "low" : best.cue && c ? "high" : best.cue || c ? "medium" : "low";
  return {
    candidateId: c?.id ?? null,
    institution: c?.institution ?? null,
    amount,
    productType,
    inTrust,
    reference,
    valueText: amount !== null ? best.a.text : null,
    evidenceQuote: amount !== null ? sentenceAround(t, best.a.index) : null,
    otherAmounts: amount !== null ? others : scored.map((x) => ({ amount: x.a.amount, meaning: meaningOf(x.ctx) })),
    probateRequired,
    actionsRequested: actions,
    confidence,
  };
}
