"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { CircleAlert, ExternalLink, Scale, Smartphone, X, ShieldCheck, Eye, Users, Lock, Bell } from "lucide-react";
import { useSettle } from "./store";
import { Card } from "./ui";
import { ADVICE_FLAG_LABEL, adviceReasons, type AdviceFlag } from "@/lib/advice";
import { DIGITAL_PARTNER_NAME, INSTINCT_ENABLED } from "@/lib/features";

export const DRAFT_NOTE = "Draft figures for the executor to check. Not legal or tax advice.";

export function DraftNote({ className = "" }: { className?: string }) {
  return <p className={`text-xs text-slate-500 ${className}`}>{DRAFT_NOTE}</p>;
}

export function AdviceBanner() {
  const { tax, answers, assets, toggleAdviceFlag, view } = useSettle();
  const reasons = adviceReasons({ tax, answers, assets });
  const [open, setOpen] = useState(false);
  return (
    <div className="rounded-2xl border border-amber-300 bg-amber-50 px-5 py-4 text-sm text-amber-950">
      <div className="flex gap-3">
        <CircleAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
        <div className="flex-1">
          {reasons.length ? (
            <>
              <strong>We recommend speaking to a probate solicitor before you submit, because:</strong>
              <ul className="mt-2 list-disc space-y-1 pl-5">
                {reasons.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            </>
          ) : (
            <strong>Nothing so far suggests you need a solicitor, but you can always ask one to check your figures.</strong>
          )}
          {view === "executor" && (
            <button onClick={() => setOpen((o) => !o)} className="no-print mt-3 text-xs font-semibold text-amber-800 underline underline-offset-2">
              {open ? "Hide checklist" : "Does anything else apply? (optional checklist)"}
            </button>
          )}
          {open && view === "executor" && (
            <div className="no-print mt-3 grid gap-2 sm:grid-cols-2">
              {(Object.keys(ADVICE_FLAG_LABEL) as AdviceFlag[]).map((f) => (
                <label key={f} className="flex cursor-pointer items-start gap-2 rounded-lg bg-white/70 px-3 py-2 text-slate-700">
                  <input type="checkbox" className="mt-0.5 accent-[#4075AD]" checked={answers.flags?.includes(f) ?? false} onChange={() => toggleAdviceFlag(f)} />
                  {ADVICE_FLAG_LABEL[f]}
                </label>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

const ADVICE_LINKS = [
  ["Find a probate solicitor", "https://solicitors.lawsociety.org.uk/"],
  ["Find a probate specialist", "https://www.step.org/public/step-directory"],
  ["Official guidance", "https://www.gov.uk/applying-for-probate"],
] as const;

export function ProfessionalAdviceCard() {
  return (
    <Card className="p-6">
      <div className="flex items-start gap-4">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-emerald-700">
          <Scale className="h-5 w-5" />
        </div>
        <div className="flex-1">
          <h3 className="text-lg font-semibold text-emerald-800">Before you submit: check with a professional</h3>
          <p className="mt-1 text-sm text-slate-600">
            Legacy AI has prepared draft figures and letters. Before you sign anything for the court or HMRC, check them, or ask a solicitor to. A fixed-fee review is usually far cheaper than full probate.
          </p>
          <div className="no-print mt-4 flex flex-wrap gap-2">
            {ADVICE_LINKS.map(([label, href]) => (
              <a key={href} href={href} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-white px-4 py-2 text-sm font-semibold text-emerald-700 transition hover:bg-emerald-50">
                {label} <ExternalLink className="h-3.5 w-3.5" />
              </a>
            ))}
            <button disabled className="cursor-not-allowed rounded-lg bg-slate-100 px-4 py-2 text-sm font-medium text-slate-400">
              Book a fixed-fee review with a Legacy AI partner firm (coming soon)
            </button>
          </div>
        </div>
      </div>
    </Card>
  );
}

const SAFEGUARDS = [
  [<ShieldCheck key="a" className="h-4 w-4" />, "Only with legal authority.", "The executor must confirm they're the executor or administrator, and have the account holder's prior consent or the platform's own bereavement process."],
  [<Eye key="b" className="h-4 w-4" />, "Read-only.", "We'll only look for signs of financial accounts and subscriptions, never read private messages, and never post or change anything."],
  [<Users key="c" className="h-4 w-4" />, "The family stays in control.", "Every account found is listed for the executor to confirm before it's added to the estate."],
  [<Lock key="d" className="h-4 w-4" />, "Built with each platform's own process for deceased users.", "We'll work with each platform's official process, never by logging in as the person who died."],
] as const;

export function DigitalAccountsCard() {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [saved, setSaved] = useState(false);
  return (
    <>
      <Card className="p-5">
        <div className="flex items-start gap-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-emerald-700">
            <Smartphone className="h-5 w-5" />
          </div>
          <div className="flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-semibold text-emerald-800">Find digital accounts (coming soon)</h3>
              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-amber-800">Coming soon</span>
            </div>
            <p className="mt-1 text-sm text-slate-600">
              Many assets now live online: subscriptions, online banks, PayPal, crypto, social media. We&apos;re planning an integration with {DIGITAL_PARTNER_NAME}, a personal assistant that connects to apps and accounts, to help executors find accounts the paperwork doesn&apos;t show.
            </p>
            <button
              onClick={() => setOpen(true)}
              data-enabled={INSTINCT_ENABLED}
              className="mt-3 rounded-lg bg-slate-100 px-4 py-2 text-sm font-medium text-slate-500 transition hover:bg-slate-200"
            >
              Connect {DIGITAL_PARTNER_NAME} (coming soon)
            </button>
          </div>
        </div>
      </Card>
      {open && createPortal(
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4" style={{ background: "rgba(28,71,116,0.45)" }} onClick={() => setOpen(false)}>
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl animate-[fadeUp_0.3s_ease-out]" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between">
              <h3 className="text-lg font-semibold text-emerald-800">How this will work, safely</h3>
              <button onClick={() => setOpen(false)} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100" aria-label="Close">
                <X className="h-5 w-5" />
              </button>
            </div>
            <ul className="mt-4 space-y-3 text-sm text-slate-600">
              {SAFEGUARDS.map(([icon, title, body]) => (
                <li key={title} className="flex gap-3">
                  <span className="mt-0.5 text-emerald-600">{icon}</span>
                  <span>
                    <b className="text-slate-800">{title}</b> {body}
                  </span>
                </li>
              ))}
            </ul>
            <div className="mt-5 border-t border-slate-100 pt-4">
              {saved ? (
                <p className="text-sm font-medium text-emerald-700">Thanks, we&apos;ll let you know.</p>
              ) : (
                <form
                  className="flex gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (email.includes("@")) setSaved(true);
                  }}
                >
                  <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" className="flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm" />
                  <button className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800">
                    <Bell className="h-4 w-4" /> Notify me
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
