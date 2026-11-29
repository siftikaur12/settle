"use client";

import { useEffect, useRef } from "react";
import type { DemoDocContent } from "@/lib/demoData";

export function DocumentView({ content, highlight, isImage }: { content: DemoDocContent; highlight?: string; isImage?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!highlight) return;
    const el = ref.current?.querySelector(`[data-snippet="${highlight}"]`);
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [highlight]);

  const hl = (id?: string) =>
    id && id === highlight ? "bg-amber-100 ring-2 ring-amber-400 rounded-md animate-[pulse_1.5s_ease-in-out_2]" : "";

  return (
    <div ref={ref} className={isImage ? "rotate-[-0.6deg] rounded-sm bg-[#fbf8f1] p-1 shadow-xl" : ""}>
      <div className={`relative bg-white px-8 py-7 font-serif text-[13px] leading-relaxed text-slate-800 shadow-md ${isImage ? "contrast-[0.95] sepia-[0.15]" : ""}`}>
        <div className="mb-5 flex items-end justify-between border-b-4 pb-3" style={{ borderColor: content.accent }}>
          <div>
            <div className="font-sans text-2xl font-bold tracking-tight" style={{ color: content.accent === "#ffd900" ? "#1e3a8a" : content.accent }}>
              {content.issuer}
            </div>
            <div className="font-sans text-[11px] uppercase tracking-wider text-slate-500">{content.issuerTagline}</div>
          </div>
          <div className="text-right font-sans text-sm font-semibold text-slate-700">{content.title}</div>
        </div>
        <dl className="mb-5 grid grid-cols-[auto_1fr] gap-x-6 gap-y-1 font-sans text-xs">
          {content.meta.map(([k, v]) => (
            <div key={k} className="contents">
              <dt className="text-slate-500">{k}</dt>
              <dd className="font-medium text-slate-800">{v}</dd>
            </div>
          ))}
        </dl>
        {content.sections.map((s, i) => (
          <div key={i} className="mb-5">
            {s.title && <div className="mb-2 font-sans text-xs font-semibold uppercase tracking-wide text-slate-500">{s.title}</div>}
            {s.kind === "table" && (
              <table className="w-full font-mono text-xs">
                <tbody>
                  {s.lines.map((l, j) => (
                    <tr key={j} data-snippet={l.id} className={`border-b border-slate-100 ${hl(l.id)}`}>
                      <td className="whitespace-nowrap py-1.5 pr-3 text-slate-500">{l.date}</td>
                      <td className="py-1.5 pr-3">{l.text}</td>
                      <td className="whitespace-nowrap py-1.5 text-right font-semibold">{l.amount}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            {s.kind === "text" &&
              s.lines.map((l, j) => (
                <p key={j} data-snippet={l.id} className={`mb-2 px-1 ${hl(l.id)}`}>
                  {l.text}
                </p>
              ))}
            {s.kind === "kv" && (
              <table className="w-full font-mono text-xs">
                <tbody>
                  {s.kv?.map(([k, v]) => (
                    <tr key={k} className="border-b border-slate-100">
                      <td className="py-1.5">{k}</td>
                      <td className="py-1.5 text-right font-semibold">{v}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        ))}
        <div className="mt-6 border-t border-slate-200 pt-2 font-sans text-[10px] text-slate-400">{content.footer}</div>
      </div>
    </div>
  );
}
