"use client";

import { useEffect, useRef, useState } from "react";
import { Bot, Calculator, LoaderCircle, MessageCircle, Send, X } from "lucide-react";
import { useSettle } from "./store";
import { money } from "@/lib/format";
import { aiClient } from "./aiClient";
import { quickScenario } from "@/lib/ai/quickScenario";
import { AiEnable } from "./AiEnable";

interface Msg {
  role: "user" | "assistant";
  content: string;
  runs?: { why: string; result: { totalTax: number; headroom: number; taxableEstate: number } }[];
  via?: "engine";
}

const SUGGESTIONS = ["What if the house is actually worth £450,000?", "Why is the £5,000 gift not taxed?", "How much tax if her husband's allowances transfer?", "What should I do next?"];

export function AskSettle() {
  const { ai, estate, assets, liabilities, gifts, answers, tax, taxInput, caseOpen } = useSettle();
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [msgs, busy]);

  const send = async (q: string) => {
    if (!q.trim() || busy) return;
    const next: Msg[] = [...msgs, { role: "user", content: q.trim() }];
    setMsgs(next);
    setText("");
    setBusy(true);
    try {
      const quick = quickScenario(q, taxInput);
      if (quick) {
        setMsgs((m) => [...m, { role: "assistant", content: quick.answer, runs: quick.toolRuns, via: "engine" }]);
        return;
      }
      if (!ai.enabled) {
        setMsgs((m) => [...m, { role: "assistant", content: "I can answer what-ifs about amounts instantly (e.g. \"what if the house is worth £450k?\"). For free-form questions, enable on-device AI above; it runs in your browser with no API key." }]);
        return;
      }
      const d = await aiClient
        .chat(ai.mode, {
          messages: next.map(({ role, content }) => ({ role, content })),
          context: {
            taxInput,
            estate: {
              name: estate.name,
              dateOfDeath: estate.dateOfDeath,
              executor: estate.executor,
              beneficiaries: answers.will ? estate.beneficiaries.map((b) => `${b.name} ${b.share}`) : "will not yet confirmed",
              assets: assets.map((a) => ({ id: a.id, institution: a.institution, label: a.label, category: a.category, value: a.value, status: a.status })),
              liabilities: liabilities.map((l) => ({ label: l.label, amount: l.amount })),
              gifts: gifts.map((g) => ({ recipient: g.recipient, date: g.date, value: g.value, exemption: g.exemption })),
              executorAnswers: answers,
              currentResult: { totalTax: tax.totalTax, headroom: tax.headroom, excepted: tax.excepted.isExcepted },
            },
          },
        })
        .catch((e) => ({ error: String(e), answer: undefined, toolRuns: undefined }));
      setMsgs((m) => [...m, { role: "assistant", content: d.answer ?? d.error ?? "Something went wrong.", runs: d.toolRuns }]);
    } catch {
      setMsgs((m) => [...m, { role: "assistant", content: "Couldn't reach the AI service." }]);
    } finally {
      setBusy(false);
    }
  };

  if (!caseOpen) return null;

  return (
    <div className="no-print fixed bottom-24 left-6 z-50">
      {open ? (
        <div className="flex h-[min(560px,80vh)] w-[min(400px,calc(100vw-3rem))] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
          <div className="flex items-center justify-between bg-slate-900 px-4 py-3 text-white">
            <div className="flex items-center gap-2">
              <Bot className="h-4 w-4 text-emerald-400" />
              <div>
                <div className="text-sm font-semibold">Ask Legacy AI</div>
                <div className="text-[11px] text-slate-400">{ai.enabled ? `${ai.model} · every figure from the tax engine` : "Tax-engine what-ifs · enable AI for free-form questions"}</div>
              </div>
            </div>
            <button onClick={() => setOpen(false)} className="rounded p-1 text-slate-400 hover:bg-white/10 hover:text-white" aria-label="Close chat">
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="flex-1 space-y-3 overflow-y-auto p-4 text-sm">
            {msgs.length === 0 && (
              <div className="space-y-2">
                <p className="text-slate-500">Ask about this estate in plain English. Legacy AI runs the deterministic tax engine for every number.</p>
                {SUGGESTIONS.map((s) => (
                    <button key={s} onClick={() => send(s)} className="block w-full rounded-lg border border-slate-200 px-3 py-2 text-left text-slate-700 hover:border-emerald-400 hover:bg-emerald-50">
                      {s}
                    </button>
                  ))}
                {!ai.enabled && <AiEnable />}
              </div>
            )}
            {msgs.map((m, i) => (
              <div key={i} className={m.role === "user" ? "flex justify-end" : ""}>
                <div className={`max-w-[90%] whitespace-pre-wrap rounded-2xl px-3 py-2 ${m.role === "user" ? "bg-emerald-600 text-white" : "bg-slate-100 text-slate-800"}`}>
                  {m.runs?.map((r, j) => (
                    <div key={j} className="mb-1.5 flex items-start gap-1.5 rounded-md bg-white px-2 py-1 text-[11px] text-slate-600 ring-1 ring-slate-200">
                      <Calculator className="mt-px h-3 w-3 shrink-0 text-emerald-600" />
                      <span>
                        Tax engine: {r.why} → IHT {money(r.result.totalTax)}
                        {r.result.totalTax === 0 ? ` · headroom ${money(r.result.headroom)}` : ""}
                      </span>
                    </div>
                  ))}
                  {m.content}
                </div>
              </div>
            ))}
            {busy && (
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> {ai.mode === "local" ? "On-device model thinking (up to a minute without WebGPU)…" : "Thinking and running the tax engine…"}
              </div>
            )}
            <div ref={endRef} />
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              send(text);
            }}
            className="flex gap-2 border-t border-slate-100 p-3"
          >
            <input value={text} onChange={(e) => setText(e.target.value)} placeholder="e.g. What if the house is worth £450,000?" className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-emerald-500 disabled:bg-slate-50" />
            <button disabled={busy || !text.trim()} className="rounded-lg bg-emerald-600 px-3 text-white hover:bg-emerald-700 disabled:bg-slate-300" aria-label="Send">
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      ) : (
        <button onClick={() => setOpen(true)} className="flex items-center gap-2 rounded-full bg-slate-900 px-4 py-3 text-sm font-semibold text-white shadow-xl hover:bg-slate-800">
          <MessageCircle className="h-4 w-4 text-emerald-400" /> Ask Legacy AI
        </button>
      )}
    </div>
  );
}
