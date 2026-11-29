"use client";

import { useState } from "react";
import { BadgeCheck, ChevronDown, Clock, Copy, Download, Inbox, LoaderCircle, Mail, Send, Zap, CircleCheck } from "lucide-react";
import { useSettle, type LetterStatus } from "../store";
import { Card, CardHeader, Pill } from "../ui";
import { BARCLAYS_PROBATE_THRESHOLD, type LetterSpec } from "@/lib/demoData";
import { letterText } from "@/lib/estate";
import { gbp, money } from "@/lib/format";

export const STATUS_LABEL: Record<LetterStatus, string> = { ready: "Ready to send", awaiting: "Awaiting Reply", verified: "Verified" };

export function ActionCentre() {
  const { letterStatus, letters, sendAllLetters, simulateReply, recordReply, inbox, assets, tax, engineRuns, estate, isDemo } = useSettle();
  const [replyFor, setReplyFor] = useState<string | null>(null);
  const [replyValue, setReplyValue] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const barclays = isDemo ? assets.find((a) => a.id === "barclays") : undefined;
  const anyReady = Object.values(letterStatus).some((s) => s === "ready");
  const avivaBusy = inbox.some((e) => e.stage !== "processed");

  const copy = async (l: LetterSpec) => {
    await navigator.clipboard?.writeText(letterText(l, estate));
    setCopied(l.id);
    setTimeout(() => setCopied(null), 1500);
  };
  const download = (l: LetterSpec) => {
    const url = URL.createObjectURL(new Blob([letterText(l, estate)], { type: "text/plain" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: `Settle_${l.id}_notification.txt` });
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {estate.realInbox && (
        <div className="flex items-start gap-3 rounded-2xl border border-sky-300 bg-sky-50 px-5 py-4 text-sm shadow-sm">
          <Mail className="mt-0.5 h-5 w-5 shrink-0 text-sky-700" />
          <div>
            <div className="text-xs font-semibold uppercase tracking-wide text-sky-800">Live inbox connected</div>
            <div className="text-slate-800">
              Email <span className="font-mono font-semibold">{estate.email}</span> from any phone. Name the institution and the amount, and Settle will read it, update the balance sheet and re-run the tax engine within seconds.
            </div>
          </div>
        </div>
      )}
      {barclays?.value != null && barclays.value <= BARCLAYS_PROBATE_THRESHOLD.amount && (
        <div className="flex items-start gap-3 rounded-2xl border border-emerald-300 bg-gradient-to-r from-emerald-50 to-white px-5 py-4 shadow-sm">
          <Zap className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
          <div className="text-sm">
            <div className="text-xs font-semibold uppercase tracking-wide text-emerald-700">Smart next action</div>
            <div className="font-medium text-slate-900">
              Barclays balance ({gbp(barclays.value)}) is under Barclays&apos; {gbp(BARCLAYS_PROBATE_THRESHOLD.amount)} limit, so the account can be closed now without waiting for the Grant of Probate.
            </div>
            <div className="mt-0.5 text-xs text-slate-500">
              {BARCLAYS_PROBATE_THRESHOLD.rule} Source: {BARCLAYS_PROBATE_THRESHOLD.source} (checked {BARCLAYS_PROBATE_THRESHOLD.checked}). Banks change these limits, so confirm before relying on it.
            </div>
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <Card>
          <CardHeader
            icon={<Mail className="h-4 w-4" />}
            title="Notification & valuation letters"
            subtitle={`${letters.length} letter${letters.length === 1 ? "" : "s"} · Reply-To: ${estate.email}`}
            right={
              <button
                disabled={!anyReady}
                onClick={sendAllLetters}
                className="flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:bg-slate-200 disabled:text-slate-500"
              >
                <Send className="h-4 w-4" /> {anyReady ? `Send all ${letters.filter((l) => letterStatus[l.id] === "ready").length}` : "Sent"}
              </button>
            }
          />
          <ul className="divide-y divide-slate-100">
            {letters.length === 0 && <li className="px-5 py-10 text-center text-sm text-slate-400">No letters to draft yet. Add bank accounts, policies or pensions on the Documents tab.</li>}
            {letters.map((l) => {
              const status = letterStatus[l.id];
              const asset = assets.find((a) => a.id === l.assetId);
              return (
                <li key={l.id}>
                  <div className="flex flex-wrap items-center gap-3 px-5 py-3">
                    <button onClick={() => setOpen(open === l.id ? null : l.id)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                      <ChevronDown className={`h-4 w-4 shrink-0 text-slate-400 transition ${open === l.id ? "rotate-180" : ""}`} />
                      <div className="min-w-0">
                        <div className="font-medium text-slate-900">{l.institution}</div>
                        <div className="truncate text-xs text-slate-500">{l.subject}</div>
                      </div>
                    </button>
                    {asset && asset.value !== null && status === "verified" && <span className="text-sm font-semibold text-emerald-700">{gbp(asset.value)}</span>}
                    <Pill tone={status}>
                      {status === "verified" ? <BadgeCheck className="h-3 w-3" /> : status === "awaiting" ? <Clock className="h-3 w-3" /> : null}
                      {STATUS_LABEL[status]}
                    </Pill>
                  </div>
                  {!(isDemo && (l.id === "aviva" || l.id === "sw")) && status !== "verified" && asset && (
                    <div className="px-5 pb-3 pl-12">
                      {replyFor === l.id ? (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            const v = Number(replyValue);
                            if (!Number.isFinite(v) || v < 0 || replyValue === "") return;
                            recordReply(l.id, v);
                            setReplyFor(null);
                            setReplyValue("");
                          }}
                          className="flex flex-wrap items-center gap-2"
                        >
                          <span className="text-sm text-slate-600">Value confirmed by {l.institution}:</span>
                          <div className="flex items-center rounded-lg border border-slate-300 bg-white focus-within:border-emerald-500">
                            <span className="pl-2 text-sm text-slate-500">£</span>
                            <input autoFocus type="number" min={0} step="0.01" value={replyValue} onChange={(e) => setReplyValue(e.target.value)} className="w-32 bg-transparent px-2 py-1.5 text-sm outline-none" />
                          </div>
                          <button type="submit" className="rounded-lg bg-emerald-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-emerald-700">Save reply</button>
                          <button type="button" onClick={() => setReplyFor(null)} className="text-sm text-slate-500 hover:text-slate-800">Cancel</button>
                        </form>
                      ) : (
                        <button
                          onClick={() => {
                            setReplyFor(l.id);
                            setReplyValue(asset.value !== null ? String(asset.value) : "");
                          }}
                          className="flex items-center gap-2 rounded-lg border-2 border-dashed border-emerald-400 bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-100"
                        >
                          <Inbox className="h-4 w-4" /> Log reply from {l.institution}
                        </button>
                      )}
                    </div>
                  )}
                  {isDemo && (l.id === "aviva" || l.id === "sw") && status !== "verified" && (
                    <div className="px-5 pb-3 pl-12">
                      <button
                        onClick={() => simulateReply(l.id as "aviva" | "sw")}
                        disabled={avivaBusy}
                        className="flex items-center gap-2 rounded-lg border-2 border-dashed border-emerald-400 bg-emerald-50 px-3 py-2 text-left text-sm font-semibold text-emerald-800 transition hover:bg-emerald-100 disabled:opacity-60"
                      >
                        {avivaBusy ? <LoaderCircle className="h-4 w-4 shrink-0 animate-spin" /> : <Inbox className="h-4 w-4 shrink-0" />}
                        {l.id === "aviva" ? "Simulate Aviva Email Reply: Policy payout confirmed at £31,400" : "Simulate Scottish Widows Reply: it's a £40,000 life policy, not in trust"}
                      </button>
                    </div>
                  )}
                  {open === l.id && (
                    <div className="border-t border-slate-100 bg-slate-50 px-5 py-4">
                      <pre className="max-h-96 overflow-y-auto whitespace-pre-wrap rounded-lg border border-slate-200 bg-white p-5 font-serif text-[13px] leading-relaxed text-slate-800">
                        {letterText(l, estate)}
                      </pre>
                      <div className="mt-3 flex gap-2">
                        <button onClick={() => copy(l)} className="flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50">
                          {copied === l.id ? <CircleCheck className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />} {copied === l.id ? "Copied" : "Copy"}
                        </button>
                        <button onClick={() => download(l)} className="flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50">
                          <Download className="h-3.5 w-3.5" /> Download
                        </button>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader icon={<Inbox className="h-4 w-4" />} title="Estate inbox" subtitle={estate.email} />
            {inbox.length === 0 ? (
              <div className="px-5 py-10 text-center text-sm text-slate-400">No replies yet. Institutions reply here; the agent reads and reconciles them automatically.</div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {inbox.map((e) => (
                  <li key={e.id} className="px-5 py-4 animate-[fadeUp_0.4s_ease-out]">
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span className="flex items-center gap-1.5 font-mono">{e.real && <span className="rounded bg-sky-100 px-1.5 py-0.5 font-sans text-[10px] font-semibold text-sky-800">REAL EMAIL</span>}{e.from}</span>
                      <span>{e.receivedAt}</span>
                    </div>
                    <div className="mt-1 text-sm font-semibold text-slate-900">{e.subject}</div>
                    <div className="mt-2 space-y-1.5 rounded-lg bg-slate-50 p-3 text-xs text-slate-700">
                      {e.body.map((p, i) => (
                        <p key={i} className="whitespace-pre-line">{p}</p>
                      ))}
                    </div>
                    <ol className="mt-3 space-y-1.5 text-xs">
                      <AgentStep done={e.stage !== "arriving"} active={e.stage === "arriving"}>Email received at estate address</AgentStep>
                      <AgentStep done={e.stage === "processed"} active={e.stage === "parsing"}>{e.summary}</AgentStep>
                      {e.matched ? (
                        <>
                          <AgentStep done={e.stage === "processed"} active={false}>Balance sheet updated (+{gbp(e.delta)}) · {e.institution} marked Verified</AgentStep>
                          <AgentStep done={e.stage === "processed"} active={false}>
                            Tax engine re-run #{engineRuns.count}: IHT due {money(tax.totalTax)}{tax.totalTax ? "" : ` · headroom ${gbp(tax.headroom)}`}
                          </AgentStep>
                        </>
                      ) : (
                        <AgentStep done={false} active={false}>Not applied: executor review needed</AgentStep>
                      )}
                    </ol>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <CardHeader icon={<Clock className="h-4 w-4" />} title="Institution tracker" />
            <ul className="divide-y divide-slate-100 text-sm">
              {letters.length === 0 && <li className="px-5 py-6 text-center text-slate-400">No institutions yet — add assets on the Documents tab.</li>}
              {letters.map((l) => (
                <li key={l.id} className="flex items-center justify-between px-5 py-2.5">
                  <span className="text-slate-700">{l.institution.split(" / ")[0]}</span>
                  <Pill tone={letterStatus[l.id]}>{STATUS_LABEL[letterStatus[l.id]]}</Pill>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}

function AgentStep({ done, active, children }: { done: boolean; active: boolean; children: React.ReactNode }) {
  return (
    <li className={`flex items-start gap-2 ${done ? "text-emerald-700" : active ? "text-slate-700" : "text-slate-400"}`}>
      {done ? <CircleCheck className="mt-px h-3.5 w-3.5 shrink-0" /> : active ? <LoaderCircle className="mt-px h-3.5 w-3.5 shrink-0 animate-spin" /> : <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full border border-current" />}
      {children}
    </li>
  );
}
