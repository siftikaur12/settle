import type { InboundEmail } from "./replyParser";

const g = globalThis as unknown as { __settleInbox?: (InboundEmail & { estate: string })[] };
const inbox = (g.__settleInbox ??= []);

export function addInbound(m: InboundEmail & { estate: string }) {
  inbox.push(m);
  if (inbox.length > 500) inbox.splice(0, inbox.length - 500);
}

export function listInbound(estate: string) {
  return inbox.filter((m) => m.estate === estate || m.estate === "*");
}
