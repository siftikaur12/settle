"use client";

import { useState } from "react";
import { ArrowRight, BookOpen, Calculator, FileSearch, LogIn, Scale, Send, Sparkles, UserPlus } from "lucide-react";
import { getAccount, hashPassword, normaliseEmail, saveAccount, type Account } from "@/lib/session";

const input = "mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100";

export function AuthScreen({ onGuest, onAuthed, onHowItWorks }: { onGuest: () => void; onAuthed: (acc: Account) => void; onHowItWorks: () => void }) {
  const [mode, setMode] = useState<"signin" | "signup">("signup");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const em = normaliseEmail(email);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) return setError("Enter a valid email address.");
    if (password.length < 6) return setError("Password must be at least 6 characters.");
    setBusy(true);
    try {
      const hash = await hashPassword(em, password);
      const existing = getAccount(em);
      if (mode === "signup") {
        if (!name.trim()) return setError("Enter your name.");
        if (existing) return setError("An account with this email already exists — sign in instead.");
        const acc: Account = { email: em, name: name.trim(), passwordHash: hash, createdAt: Date.now() };
        saveAccount(acc);
        onAuthed(acc);
      } else {
        if (!existing || existing.passwordHash !== hash) return setError("Email or password is incorrect.");
        onAuthed(existing);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#f3f1e2] via-[#f7f6ee] to-sky-100">
      <div className="mx-auto grid min-h-screen max-w-6xl items-center gap-12 px-6 py-12 lg:grid-cols-[1.1fr_1fr]">
        <div>
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-700 text-white shadow-sm">
              <Scale className="h-6 w-6" />
            </div>
            <div className="text-2xl font-bold tracking-tight text-slate-900">Legacy AI</div>
          </div>
          <h1 className="mt-8 text-4xl font-bold leading-tight tracking-tight text-slate-900 sm:text-5xl">
            The AI executor for UK probate &amp; inheritance tax.
          </h1>
          <p className="mt-4 max-w-xl text-lg text-slate-600">
            Upload the paperwork. Legacy AI finds hidden assets, builds a cited balance sheet, calculates inheritance tax with a deterministic rules engine, and drafts every letter you need.
          </p>
          <ul className="mt-8 grid max-w-xl gap-3 sm:grid-cols-2">
            {[
              [<FileSearch key="a" className="h-4 w-4" />, "Finds undeclared pensions & policies"],
              [<Calculator key="b" className="h-4 w-4" />, "Transparent, unit-tested IHT engine"],
              [<Send key="c" className="h-4 w-4" />, "Letters with a dedicated estate inbox"],
              [<Sparkles key="d" className="h-4 w-4" />, "Live updates when institutions reply"],
            ].map(([icon, text]) => (
              <li key={text as string} className="flex items-center gap-2.5 text-sm text-slate-700">
                <span className="rounded-lg bg-emerald-50 p-1.5 text-emerald-700">{icon}</span>
                {text}
              </li>
            ))}
          </ul>
          <button onClick={onHowItWorks} className="mt-8 inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50">
            <BookOpen className="h-4 w-4" /> How it works
          </button>
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-7 shadow-xl shadow-slate-200/60">
          <button
            onClick={onGuest}
            className="group flex w-full items-center gap-4 rounded-2xl bg-gradient-to-br from-emerald-600 to-emerald-800 p-5 text-left text-white shadow-lg shadow-emerald-900/20 transition hover:shadow-xl"
          >
            <div className="rounded-xl bg-white/15 p-2.5">
              <Sparkles className="h-6 w-6" />
            </div>
            <div className="flex-1">
              <div className="text-lg font-semibold">Continue as guest</div>
              <div className="text-sm text-emerald-100">Explore the Margaret Hale demo case. No sign-up needed.</div>
            </div>
            <ArrowRight className="h-5 w-5 transition group-hover:translate-x-1" />
          </button>

          <div className="my-6 flex items-center gap-3 text-xs font-medium uppercase tracking-wider text-slate-400">
            <span className="h-px flex-1 bg-slate-200" /> or use your own estate <span className="h-px flex-1 bg-slate-200" />
          </div>

          <div className="mb-5 grid grid-cols-2 rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-sm">
            {(["signup", "signin"] as const).map((m) => (
              <button
                key={m}
                onClick={() => {
                  setMode(m);
                  setError("");
                }}
                className={`rounded-md py-2 font-medium transition ${mode === m ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"}`}
              >
                {m === "signup" ? "Create account" : "Sign in"}
              </button>
            ))}
          </div>

          <form onSubmit={submit} className="space-y-3 text-sm">
            {mode === "signup" && (
              <label className="block">
                <span className="font-medium text-slate-700">Your full name</span>
                <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" className={input} placeholder="e.g. Sarah Thompson" />
              </label>
            )}
            <label className="block">
              <span className="font-medium text-slate-700">Email</span>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" className={input} placeholder="you@example.com" />
            </label>
            <label className="block">
              <span className="font-medium text-slate-700">Password</span>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={mode === "signup" ? "new-password" : "current-password"}
                className={input}
                placeholder="At least 6 characters"
              />
            </label>
            {error && <p className="text-rose-600">{error}</p>}
            <button
              type="submit"
              disabled={busy}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {mode === "signup" ? <UserPlus className="h-4 w-4" /> : <LogIn className="h-4 w-4" />}
              {mode === "signup" ? "Create account & set up estate" : "Sign in"}
            </button>
          </form>
          <p className="mt-4 text-center text-xs text-slate-400">
            Demo build: accounts and estate details are stored only in this browser. Demo only, not legal or tax advice.
          </p>
        </div>
      </div>
    </div>
  );
}
