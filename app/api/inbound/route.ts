import { NextResponse } from "next/server";
import { addInbound, listInbound } from "@/lib/inboundStore";

export const dynamic = "force-dynamic";

const str = (v: unknown) => (typeof v === "string" ? v : "");

/** Inbound email webhook. Accepts Postmark inbound JSON, or a simple {from,to,subject,text} payload. */
export async function POST(req: Request) {
  const key = process.env.INBOUND_WEBHOOK_KEY;
  if (key && new URL(req.url).searchParams.get("key") !== key) return NextResponse.json({ error: "unauthorised" }, { status: 401 });
  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!b) return NextResponse.json({ error: "invalid JSON" }, { status: 400 });
  const to = str(b.To) || str(b.to) || str(b.OriginalRecipient);
  const hash = str(b.MailboxHash) || to.match(/\+([^@]+)@/)?.[1] || "";
  const text = (str(b.StrippedTextReply) || str(b.TextBody) || str(b.text) || str(b.HtmlBody).replace(/<[^>]+>/g, " ")).slice(0, 8000);
  const msg = {
    id: str(b.MessageID) || `in-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    from: str(b.From) || str(b.from) || "unknown sender",
    to,
    subject: str(b.Subject) || str(b.subject) || "(no subject)",
    text,
    receivedAt: new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit", timeZone: "Europe/London" }),
    estate: hash.toLowerCase() || "*",
  };
  addInbound(msg);
  return NextResponse.json({ ok: true, id: msg.id, estate: msg.estate });
}

export async function GET(req: Request) {
  const estate = (new URL(req.url).searchParams.get("estate") ?? "").toLowerCase();
  return NextResponse.json({ messages: estate ? listInbound(estate) : [] });
}
