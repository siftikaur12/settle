"use client";

import { useState } from "react";
import { BadgeCheck, ChevronDown, Clock, Copy, Download, Inbox, LoaderCircle, Mail, Send, Zap, CircleCheck } from "lucide-react";
import { useSettle, type LetterStatus } from "../store";
import { Card, CardHeader, Pill } from "../ui";
import { BARCLAYS_PROBATE_THRESHOLD, type EstateAsset, type LetterSpec } from "@/lib/demoData";
import type { ParsedReply } from "@/lib/replyParser";
import { letterText } from "@/lib/estate";
import { gbp, money } from "@/lib/format";

export const STATUS_LABEL: Record<LetterStatus, string> = { ready: "Ready to send", awaiting: "Awaiting Reply", verified: "Confirmed" };

export function ActionCentre() {
  const { letterStatus, letters, sendAllLetters, simulateReply, recordReply, inbox, assets, tax, engineRuns, estate, isDemo, ai, redraftLetter, ingestEmail, confirmReply, dismissReply } = useSettle();
  const [paste, setPaste] = useState({ open: false, from: "", text: "" });
  const [reading, setReading] = useState(false);
  const [redrafting, setRedrafting] = useState<string | null>(null);
  const nsi = assets.find((a) => a.institution === "NS&I" && a.value !== null);
  const frozen = assets.filter((a) => (a.category === "bank" || a.category === "savings") && a.value !== null && !/shareholding/i.test(a.label));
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
              Email <span className="font-mono font-semibold">{estate.email}</span> from any phone. Name the institution and the amount, and Legacy AI will read it, update the balance sheet and re-run the tax engine within seconds.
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

      {nsi && nsi.value! > 5_000 && (
        <div className="flex items-start gap-3 rounded-2xl border border-slate-300 bg-white px-5 py-4 text-sm shadow-sm">
          <Zap className="mt-0.5 h-5 w-5 shrink-0 text-slate-500" />
          <div>
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-600">NS&amp;I needs the grant</div>
            <div className="font-medium text-slate-900">
              NS&amp;I Premium Bonds ({gbp(nsi.value!)}) are over NS&amp;I&apos;s £5,000 limit for paying out without probate.{barclays ? " Barclays can be closed now; NS&I will need the Grant of Probate." : ""}
            </div>
          </div>
        </div>
      )}
      {tax.totalTax > 0 && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-300 bg-gradient-to-r from-amber-50 to-white px-5 py-4 text-sm shadow-sm">
          <Zap className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <div>
            <div className="text-xs font-semibold uppercase tracking-wide text-amber-700">Smart next action: paying the tax before probate</div>
            <div className="font-medium text-slate-900">
              {money(tax.totalTax)} IHT must be paid before the grant is issued, but the estate&apos;s money is frozen until then. Use HMRC&apos;s Direct Payment Scheme: send form IHT423 to {frozen.map((a) => a.institution).join(" and ") || "the deceased's banks"} so they pay HMRC straight from {estate.firstName}&apos;s accounts.
            </div>
            <div className="mt-0.5 text-xs text-slate-500">One IHT423 per institution. Get the IHT reference first (online or form IHT422). Tax on the house can be paid in 10 annual instalments.</div>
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
                        {l.id === "aviva" ? "Simulated reply (demo): Aviva confirms £31,400 payout" : "Simulated reply (demo): Scottish Widows — £40,000 life policy, not in trust"}
                      </button>
                    </div>
                  )}
                  {open === l.id && (
                    <div className="border-t border-slate-100 bg-slate-50 px-5 py-4">
                      <pre className="max-h-96 overflow-y-auto whitespace-pre-wrap rounded-lg border border-slate-200 bg-white p-5 font-serif text-[13px] leading-relaxed text-slate-800">
                        {letterText(l, estate)}
                      </pre>
                      <div className="mt-3 flex flex-wrap gap-2">
                        {ai.enabled && (
                          <button
                            onClick={async () => {
                              setRedrafting(l.id);
                              await redraftLetter(l.id);
                              setRedrafting(null);
                            }}
                            disabled={redrafting === l.id}
                            className="flex items-center gap-1.5 rounded-md border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-800 hover:bg-emerald-100 disabled:opacity-60"
                          >
                            {redrafting === l.id ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Zap className="h-3.5 w-3.5" />} Redraft with AI
                          </button>
                        )}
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
            <CardHeader
              icon={<Inbox className="h-4 w-4" />}
              title="Estate inbox"
              subtitle={estate.email}
              right={
                <button onClick={() => setPaste({ ...paste, open: !paste.open })} className="shrink-0 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50">
                  Paste a reply
                </button>
              }
            />
            {paste.open && (
              <form
                className="space-y-2 border-b border-slate-100 px-5 py-4"
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!paste.text.trim() || reading) return;
                  const first = paste.text.split("\n")[0].slice(0, 80);
                  setReading(true);
                  try {
                    await ingestEmail({ id: `paste-${Date.now()}`, from: paste.from || "pasted reply", to: estate.email, subject: first, text: paste.text, receivedAt: new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit" }) }, true);
                  } finally {
                    setReading(false);
                  }
                  setPaste({ open: false, from: "", text: "" });
                }}
              >
                <input value={paste.from} onChange={(e) => setPaste({ ...paste, from: e.target.value })} placeholder="From (e.g. claims@aviva.co.uk)" className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm outline-none focus:border-emerald-500" />
                <textarea value={paste.text} onChange={(e) => setPaste({ ...paste, text: e.target.value })} rows={5} placeholder="Paste the institution's email or letter text…" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-emerald-500" />
                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-500">{ai.enabled ? `Read by ${ai.model}, checked against the text` : "Read by rules"} · you confirm before anything changes</span>
                  <button disabled={reading} className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-70">{reading ? <><LoaderCircle className="h-3.5 w-3.5 animate-spin" /> Reading reply…</> : "Process reply"}</button>
                </div>
              </form>
            )}
            {inbox.length === 0 ? (
              <div className="px-5 py-10 text-center text-sm text-slate-400">No replies yet. Institutions reply here; the agent reads and reconciles them automatically.</div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {inbox.map((e) => (
                  <li key={e.id} className="px-5 py-4 animate-[fadeUp_0.4s_ease-out]">
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span className="flex items-center gap-1.5 font-mono">{e.real ? <span className="rounded bg-sky-100 px-1.5 py-0.5 font-sans text-[10px] font-semibold text-sky-800">{e.id.startsWith("paste-") ? "PASTED" : "REAL EMAIL"}</span> : e.id.startsWith("sim-") ? <span className="rounded bg-slate-100 px-1.5 py-0.5 font-sans text-[10px] font-semibold text-slate-600">SIMULATED</span> : null}{e.from}</span>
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
                      {e.review && e.stage === "review" ? (
                        <ReviewCard key={e.id} parsed={e.review.parsed} viaAi={e.review.viaAi} assets={assets.filter((a) => letters.some((l) => (l.assetId ?? l.id) === a.id))} onConfirm={(assetId, v) => confirmReply(e.id, assetId, v)} onDismiss={() => dismissReply(e.id)} />
                      ) : e.matched ? (
                        <>
                          <AgentStep done={e.stage === "processed"} active={false}>
                            Balance sheet updated: {e.institution} {e.previous != null && e.previous !== e.delta ? <>{gbp(e.previous)} → </> : null}{gbp(e.delta)} (replaces the previous figure) · marked Confirmed by {e.institution}
                          </AgentStep>
                          <AgentStep done={e.stage === "processed"} active={false}>
                            Tax engine re-run #{engineRuns.count}: IHT due {money(tax.totalTax)}{tax.totalTax ? "" : ` · headroom ${gbp(tax.headroom)}`}
                          </AgentStep>
                        </>
                      ) : e.stage === "processed" || !e.review ? (
                        <AgentStep done={false} active={false}>Not applied: nothing marked as confirmed</AgentStep>
                      ) : null}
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

function ReviewCard({ parsed, viaAi, assets, onConfirm, onDismiss }: { parsed: ParsedReply; viaAi: boolean; assets: EstateAsset[]; onConfirm: (assetId: string, value: number) => void; onDismiss: () => void }) {
  const [assetId, setAssetId] = useState(parsed.candidateId ?? "");
  const [value, setValue] = useState(parsed.amount !== null ? String(parsed.amount) : "");
  const asset = assets.find((a) => a.id === assetId);
  const unsure = parsed.amount === null || parsed.confidence === "low";
  const v = Number(value);
  const ok = !!asset && value !== "" && Number.isFinite(v) && v >= 0;
  return (
    <li className="list-none">
      <div className={`mt-1 rounded-xl border-2 p-3 text-xs ${unsure ? "border-amber-300 bg-amber-50" : "border-sky-300 bg-sky-50"}`}>
        <div className="flex items-center justify-between gap-2">
          <span className={`text-[11px] font-bold uppercase tracking-wide ${unsure ? "text-amber-800" : "text-sky-900"}`}>
            {unsure ? "Couldn't confirm a value — please check" : viaAi ? "Extracted by AI · please check" : "Please check"}
          </span>
          <span className="text-slate-500">Nothing is applied until you confirm</span>
        </div>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          <label className="block">
            <span className="text-slate-500">Asset</span>
            <select value={assetId} onChange={(e) => setAssetId(e.target.value)} className="mt-0.5 w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm">
              <option value="">Choose asset…</option>
              {assets.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.institution.split(" / ")[0]} · {a.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-slate-500">Value at date of death</span>
            <div className="mt-0.5 flex items-center rounded-lg border border-slate-300 bg-white">
              <span className="pl-2 text-sm text-slate-500">£</span>
              <input type="number" min={0} step="0.01" value={value} onChange={(e) => setValue(e.target.value)} placeholder="Not stated" className="w-full bg-transparent px-2 py-1.5 text-sm outline-none" />
            </div>
          </label>
        </div>
        {asset && asset.value !== null && <p className="mt-1.5 text-slate-600">Replaces the current figure of {gbp(asset.value)} (it is not added to it).</p>}
        {parsed.evidenceQuote && <blockquote className="mt-2 border-l-2 border-sky-400 pl-2 italic text-slate-700">“{parsed.evidenceQuote}”</blockquote>}
        <ul className="mt-2 space-y-0.5 text-slate-700">
          {parsed.otherAmounts.map((o, i) => (
            <li key={i}>Ignored {gbp(o.amount, 2)} ({o.meaning}{parsed.amount !== null && o.meaning === "prize" ? ", included in the total" : ""})</li>
          ))}
          {parsed.inTrust === false && <li>Not written in trust → payable to the estate</li>}
          {parsed.inTrust === true && <li>Written in trust → outside the estate (recorded as £0)</li>}
          {parsed.probateRequired === true && <li>Grant of probate required before they will pay</li>}
          {parsed.probateRequired === false && <li>No grant of probate needed</li>}
          {parsed.actionsRequested.length > 0 && <li>Actions: {parsed.actionsRequested.join(" · ")}</li>}
        </ul>
        <div className="mt-3 flex items-center gap-2">
          <button disabled={!ok} onClick={() => ok && onConfirm(assetId, v)} className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50">
            <BadgeCheck className="h-4 w-4" /> Confirm
          </button>
          <button onClick={onDismiss} className="rounded-lg px-3 py-1.5 text-sm text-slate-600 hover:bg-white">
            Dismiss
          </button>
        </div>
      </div>
    </li>
  );
}
