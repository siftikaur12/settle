import type { EstateAsset, EstateGift } from "./demoData";
import type { ExecutorAnswers } from "./questions";
import type { EstateInputs, EstateProfile } from "./estate";

export interface Workspace {
  assets: EstateAsset[];
  gifts: EstateGift[];
  inputs?: EstateInputs;
  answers?: ExecutorAnswers;
  overrides?: Record<string, Partial<EstateAsset>>;
  letterStatus?: Record<string, "ready" | "awaiting" | "verified">;
}

export interface Account {
  email: string;
  name: string;
  passwordHash: string;
  createdAt: number;
  profile?: EstateProfile;
  workspace?: Workspace;
}

export type Session = { kind: "guest" } | { kind: "account"; email: string };

const ACCOUNTS = "settle.accounts.v1";
const SESSION = "settle.session.v1";
const ONBOARDED = "settle.onboarded.v1";

const read = <T>(key: string, fallback: T): T => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
};
const write = (key: string, value: unknown) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage full or unavailable — demo continues in memory */
  }
};

export const normaliseEmail = (e: string) => e.trim().toLowerCase();

export function getAccounts(): Record<string, Account> {
  return read<Record<string, Account>>(ACCOUNTS, {});
}
export function getAccount(email: string): Account | undefined {
  return getAccounts()[normaliseEmail(email)];
}
export function saveAccount(acc: Account) {
  write(ACCOUNTS, { ...getAccounts(), [normaliseEmail(acc.email)]: acc });
}
export function updateAccount(email: string, patch: Partial<Account>) {
  const acc = getAccount(email);
  if (acc) saveAccount({ ...acc, ...patch });
}

export function getSession(): Session | null {
  return read<Session | null>(SESSION, null);
}
export function setSession(s: Session | null) {
  if (s) write(SESSION, s);
  else localStorage.removeItem(SESSION);
}

export function hasOnboarded() {
  return read<boolean>(ONBOARDED, false);
}
export function markOnboarded() {
  write(ONBOARDED, true);
}

export async function hashPassword(email: string, password: string): Promise<string> {
  const data = new TextEncoder().encode(`settle:${normaliseEmail(email)}:${password}`);
  if (globalThis.crypto?.subtle) {
    const buf = await crypto.subtle.digest("SHA-256", data);
    return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
  }
  let h = 0;
  for (const b of data) h = (Math.imul(31, h) + b) | 0;
  return `fallback-${h >>> 0}`;
}
