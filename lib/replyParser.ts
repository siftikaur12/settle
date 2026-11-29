import type { AssetCategory } from "./taxEngine";
import { amountsIn } from "./extract";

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

export interface ParsedReply {
  candidateId: string | null;
  institution: string | null;
  amount: number | null;
  productType: Extract<AssetCategory, "life_policy" | "pension"> | null;
  inTrust: boolean | null;
  reference: string | null;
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

export function parseReply(email: Pick<InboundEmail, "from" | "subject" | "text">, candidates: ReplyCandidate[]): ParsedReply {
  const c = matchCandidate(email, candidates);
  const lines = email.text.split(/\n+/);
  const phrases = [/sum assured|payout|amount payable|death benefit/i, /fund value|plan value|value at (the )?date of death|date-of-death (balance|value)/i, /(closing )?balance|value|confirmed at|total/i];
  let amount: number | null = null;
  for (const p of phrases) {
    const hit = lines.find((l) => p.test(l) && amountsIn(l).length);
    if (hit) {
      const nums = amountsIn(hit);
      amount = Math.max(...nums);
      break;
    }
  }
  if (amount === null) {
    const all = amountsIn(email.text);
    if (all.length) amount = Math.max(...all);
  }
  const t = email.text;
  const productType = /\bnot a pension\b/i.test(t) || /life (assurance|policy|cover|insurance)|whole of life|sum assured|policy payout/i.test(t) ? "life_policy" : /\bpension\b|drawdown|annuity/i.test(t) ? "pension" : null;
  const inTrust = /not (been )?(written|held|placed) in trust/i.test(t) ? false : /(written|held|placed) in (a )?trust/i.test(t) ? true : null;
  const reference = t.match(/\b(?:policy|plan|account)\s+(?:number\s+|no\.?\s*)?([A-Z]{1,4}-?[A-Z0-9]*\d{4,}[A-Z0-9-]*)/)?.[1] ?? null;
  return { candidateId: c?.id ?? null, institution: c?.institution ?? null, amount, productType, inTrust, reference };
}
