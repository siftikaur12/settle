import type { ReactNode } from "react";
import { FileSearch } from "lucide-react";

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-2xl border border-slate-200 bg-white shadow-sm ${className}`}>{children}</div>;
}

export function CardHeader({ icon, title, subtitle, right }: { icon?: ReactNode; title: string; subtitle?: string; right?: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-5 py-4">
      <div className="flex items-start gap-3">
        {icon && <div className="mt-0.5 rounded-lg bg-emerald-50 p-2 text-emerald-700">{icon}</div>}
        <div>
          <h3 className="font-semibold text-slate-900">{title}</h3>
          {subtitle && <p className="text-sm text-slate-500">{subtitle}</p>}
        </div>
      </div>
      {right}
    </div>
  );
}

const PILL: Record<string, string> = {
  confirmed: "bg-slate-100 text-slate-700 ring-slate-200",
  pending: "bg-amber-50 text-amber-800 ring-amber-200",
  verified: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  ready: "bg-slate-100 text-slate-700 ring-slate-200",
  awaiting: "bg-sky-50 text-sky-800 ring-sky-200",
  excluded: "bg-violet-50 text-violet-700 ring-violet-200",
};

export function Pill({ tone, children }: { tone: keyof typeof PILL | string; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${PILL[tone] ?? PILL.confirmed}`}>
      {children}
    </span>
  );
}

export function SourceBadge({ onClick, label = "Source" }: { onClick: () => void; label?: string }) {
  return (
    <button
      onClick={onClick}
      className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 font-mono text-[11px] font-medium text-emerald-700 transition hover:border-emerald-400 hover:bg-emerald-100"
    >
      <FileSearch className="h-3 w-3" />[{label}]
    </button>
  );
}
