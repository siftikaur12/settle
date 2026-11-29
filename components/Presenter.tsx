"use client";

import { useCallback, useEffect, useState } from "react";
import { ChevronRight, MonitorPlay, RotateCcw, X } from "lucide-react";
import { useSettle } from "./store";
import { DEMO_ANSWERS } from "@/lib/questions";

/** Stage-demo autopilot: one button (or N / →) walks the pitch script. */
export function Presenter({ active, onToggle }: { active: boolean; onToggle: () => void }) {
  const s = useSettle();
  const [step, setStep] = useState(0);

  const steps: { label: string; run: () => void }[] = [
    { label: "Load Margaret's 4 documents & run the agent", run: () => s.loadDemoAndRun() },
    { label: "Finish the agent log", run: () => s.skipAnimation() },
    {
      label: "Answer the agent's questions",
      run: () => {
        s.setAnswer("funeral", DEMO_ANSWERS.funeral);
        s.setAnswer("bills", DEMO_ANSWERS.bills);
        s.setAnswer("otherGifts", "none");
        s.setAnswer("will", "will-descendants");
        s.setAnswer("valuation", "agent");
      },
    },
    { label: "Show the cited balance sheet", run: () => s.setTab("balance") },
    { label: "Run the IHT engine (£0 due)", run: () => s.setTab("tax") },
    {
      label: "Open the Action Centre & send the letters",
      run: () => {
        s.setTab("actions");
        setTimeout(() => s.sendAllLetters(), 300);
      },
    },
    { label: "Aviva replies: +£31,400", run: () => s.simulateReply("aviva") },
    { label: "Scottish Widows replies: £40,000 life policy", run: () => s.simulateReply("sw") },
    { label: "Back to the IHT engine — tax is now due", run: () => s.setTab("tax") },
    { label: "Open the probate pack", run: () => s.setTab("probate") },
    { label: "Show accounts, distribution & timeline", run: () => s.setTab("accounts") },
  ];

  const next = useCallback(() => {
    setStep((i) => {
      if (i >= steps.length) return i;
      steps[i].run();
      return i + 1;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT") return;
      if (e.key.toLowerCase() === "p" && e.shiftKey) onToggle();
      if (active && (e.key === "ArrowRight" || e.key.toLowerCase() === "n")) next();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, next, onToggle]);

  if (!active) return null;
  const done = step >= steps.length;

  return (
    <div className="no-print fixed bottom-24 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full bg-slate-900/95 py-1.5 pl-4 pr-1.5 text-sm text-white shadow-2xl ring-1 ring-white/10">
      <MonitorPlay className="h-4 w-4 text-emerald-400" />
      <span className="hidden text-slate-400 sm:inline">
        {Math.min(step + 1, steps.length)}/{steps.length}
      </span>
      <span className="max-w-[40vw] truncate">{done ? "Demo complete" : steps[step].label}</span>
      {done ? (
        <button
          onClick={() => {
            s.reset();
            setStep(0);
          }}
          className="flex items-center gap-1 rounded-full bg-white/10 px-3 py-1.5 font-semibold hover:bg-white/20"
        >
          <RotateCcw className="h-4 w-4" /> Restart
        </button>
      ) : (
        <button onClick={next} className="flex items-center gap-1 rounded-full bg-emerald-600 px-3 py-1.5 font-semibold hover:bg-emerald-500" title="Next step (N or →)">
          Next <ChevronRight className="h-4 w-4" />
        </button>
      )}
      <button onClick={onToggle} className="rounded-full p-1.5 text-slate-400 hover:bg-white/10 hover:text-white" title="Hide presenter (Shift+P)">
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
