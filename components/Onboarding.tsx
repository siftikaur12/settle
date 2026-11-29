"use client";

import { useEffect, useState } from "react";
import { DIGITAL_PARTNER_NAME } from "@/lib/features";
import { ArrowLeft, ArrowRight, Bot, Calculator, FileText, Scale, Send, Users, X, CircleCheck, FileSearch } from "lucide-react";

const SLIDES = [
  {
    icon: <Scale className="h-7 w-7" />,
    eyebrow: "Welcome to Legacy AI",
    title: "Your AI executor for UK probate & inheritance tax",
    body: "Legacy AI reads an estate's paperwork, finds every asset, works out the inheritance tax position and drafts the letters you need to send. It takes you through five steps.",
    points: ["No spreadsheets or jargon", "Every figure cites its source document", "Tax computed by a deterministic, unit-tested rules engine"],
  },
  {
    icon: <FileText className="h-7 w-7" />,
    eyebrow: "Step 0 · Documents",
    title: "Upload the paperwork you have",
    body: "Drag in bank statements, policy letters, payslips or bond statements as PDFs or photos, and add any assets you already know about. Guests can load the Margaret Hale demo case in one click.",
    points: ["PDFs and images supported", "Preview any file in a side panel", "Enter property value and family details"],
  },
  {
    icon: <Bot className="h-7 w-7" />,
    eyebrow: "Steps 1 & 2 · Agent log & discovery",
    title: "Watch the agent investigate",
    body: "A live log shows the agent reading each document and connecting clues across them. For example, a monthly direct debit can reveal a life policy or a pension that nobody declared.",
    points: ["Cross-document matching", "Lifetime gifts flagged against the 7-year rule", "A dedicated email inbox for the estate"],
  },
  {
    icon: <FileSearch className="h-7 w-7" />,
    eyebrow: "Step 3 · Balance sheet",
    title: "A cited estate balance sheet",
    body: "Assets, liabilities and lifetime gifts in one table. Click any [Source] badge to open the exact highlighted line in the original document.",
    points: ["Confirmed vs pending values", "Pensions treated by date of death", "Gifts shown with chargeable value"],
  },
  {
    icon: <Calculator className="h-7 w-7" />,
    eyebrow: "Step 4 · IHT engine",
    title: "Inheritance tax, explained line by line",
    body: "Nil-rate band, residence nil-rate band, transferred spouse allowance, annual gift exemptions and taper relief are applied by pure TypeScript rules, with no AI guesswork in the arithmetic.",
    points: ["Excepted-estate / IHT400 check", "April 2027 pension rule alert", "Recalculates instantly when anything changes"],
  },
  {
    icon: <Send className="h-7 w-7" />,
    eyebrow: "Step 5 · Action centre",
    title: "Send the letters, track the replies",
    body: "Legacy AI drafts a formal letter to every institution, with replies directed to the estate's inbox. When a reply confirms a value, the balance sheet and tax position update automatically.",
    points: ["Copy or download each letter", "Institution tracker: Ready → Awaiting → Confirmed", "Smart next actions, like closing small accounts early"],
  },
  {
    icon: <Users className="h-7 w-7" />,
    eyebrow: "Keep the family informed",
    title: "A read-only beneficiary view",
    body: "Switch to Beneficiary view to see what the family sees: progress milestones, estate value, tax due and recent updates. Account numbers and letters stay hidden.",
    points: ["Tabs unlock as each step completes", "Click 'How it works' in the header to reopen this guide", "Not legal or tax advice: draft figures for you to check", `Planned: digital account discovery via ${DIGITAL_PARTNER_NAME}`],
  },
];

export function Onboarding({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [i, setI] = useState(0);
  const last = i === SLIDES.length - 1;

  useEffect(() => {
    if (!open) return;
    setI(0);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") setI((x) => Math.min(SLIDES.length - 1, x + 1));
      if (e.key === "ArrowLeft") setI((x) => Math.max(0, x - 1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  const s = SLIDES[i];

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="How Legacy AI works">
      <div className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-2xl overflow-hidden rounded-3xl bg-white shadow-2xl animate-[fadeUp_0.3s_ease-out]">
        <button onClick={onClose} className="absolute right-4 top-4 z-10 rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700" aria-label="Close">
          <X className="h-5 w-5" />
        </button>
        <div className="overflow-hidden">
          <div className="flex transition-transform duration-500 ease-out" style={{ transform: `translateX(-${i * 100}%)` }}>
            {SLIDES.map((sl, idx) => (
              <div key={idx} className="w-full shrink-0" aria-hidden={idx !== i}>
                <div className="bg-gradient-to-br from-emerald-700 to-slate-900 px-8 pb-8 pt-10 text-white">
                  <div className="mb-4 inline-flex rounded-2xl bg-white/15 p-3">{sl.icon}</div>
                  <div className="text-xs font-semibold uppercase tracking-wider text-emerald-200">{sl.eyebrow}</div>
                  <h2 className="mt-1 text-2xl font-bold leading-tight">{sl.title}</h2>
                </div>
                <div className="px-8 py-6">
                  <p className="text-slate-600">{sl.body}</p>
                  <ul className="mt-4 space-y-2">
                    {sl.points.map((p) => (
                      <li key={p} className="flex items-start gap-2 text-sm text-slate-700">
                        <CircleCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /> {p}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="flex items-center justify-between border-t border-slate-100 px-8 py-4">
          <div className="flex gap-1.5">
            {SLIDES.map((_, idx) => (
              <button
                key={idx}
                onClick={() => setI(idx)}
                aria-label={`Go to slide ${idx + 1}`}
                className={`h-2 rounded-full transition-all ${idx === i ? "w-6 bg-emerald-600" : "w-2 bg-slate-300 hover:bg-slate-400"}`}
              />
            ))}
          </div>
          <div className="flex items-center gap-2">
            {!last && (
              <button onClick={onClose} className="px-3 py-2 text-sm font-medium text-slate-500 hover:text-slate-800">
                Skip
              </button>
            )}
            {i > 0 && (
              <button onClick={() => setI(i - 1)} className="flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
                <ArrowLeft className="h-4 w-4" /> Back
              </button>
            )}
            <button
              onClick={() => (last ? onClose() : setI(i + 1))}
              className="flex items-center gap-1 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              {last ? "Get started" : "Next"} {!last && <ArrowRight className="h-4 w-4" />}
            </button>
          </div>
        </div>
        <span className="sr-only">{s.title}</span>
      </div>
    </div>
  );
}
