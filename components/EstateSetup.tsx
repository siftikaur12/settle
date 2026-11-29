"use client";

import { useState } from "react";
import { ArrowRight, House, Plus, Scale, Trash2, User, UserRound, Users } from "lucide-react";
import type { Beneficiary, EstateProfile, MaritalStatus } from "@/lib/estate";
import { estateEmailFor } from "@/lib/estate";
import { gbp } from "@/lib/format";

const input = "mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100";
const newBeneficiary = (): Beneficiary => ({ id: `b-${Math.random().toString(36).slice(2, 8)}`, name: "", relationship: "", share: "", email: "" });

export function EstateSetup({
  initial,
  accountName,
  accountEmail,
  onSave,
  onCancel,
}: {
  initial?: EstateProfile;
  accountName: string;
  accountEmail: string;
  onSave: (p: EstateProfile) => void;
  onCancel?: () => void;
}) {
  const [deceased, setDeceased] = useState(initial?.deceased ?? { name: "", dateOfDeath: "", address: "", maritalStatus: "widowed" as MaritalStatus });
  const [executor, setExecutor] = useState(initial?.executor ?? { name: accountName, email: accountEmail, relationship: "" });
  const [beneficiaries, setBeneficiaries] = useState<Beneficiary[]>(initial?.beneficiaries.length ? initial.beneficiaries : [newBeneficiary()]);
  const [ownsHome, setOwnsHome] = useState((initial?.residenceValue ?? 0) > 0);
  const [residenceValue, setResidenceValue] = useState(initial?.residenceValue ?? 0);
  const [passesToDescendants, setPassesToDescendants] = useState(initial?.passesToDescendants ?? true);
  const [transferredNrb, setTransferredNrb] = useState(initial?.transferredNrb ?? 0);
  const [transferredRnrb, setTransferredRnrb] = useState(initial?.transferredRnrb ?? 0);
  const [spouseAll, setSpouseAll] = useState(initial?.spouseAll ?? true);
  const [error, setError] = useState("");

  const today = new Date().toISOString().slice(0, 10);
  const setBen = (id: string, patch: Partial<Beneficiary>) => setBeneficiaries((bs) => bs.map((b) => (b.id === id ? { ...b, ...patch } : b)));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!deceased.name.trim()) return setError("Enter the full name of the person who died.");
    if (!deceased.dateOfDeath) return setError("Enter the date of death.");
    if (deceased.dateOfDeath > today) return setError("Date of death can't be in the future.");
    if (!executor.name.trim()) return setError("Enter the executor's name.");
    const bens = beneficiaries.filter((b) => b.name.trim()).map((b) => ({ ...b, name: b.name.trim(), relationship: b.relationship.trim(), share: b.share.trim(), email: b.email.trim() }));
    if (bens.length === 0) return setError("Add at least one beneficiary.");
    if (ownsHome && residenceValue <= 0) return setError("Enter the home's value, or untick 'owned a home'.");
    onSave({
      mode: "custom",
      updatedAt: Date.now(),
      deceased: { ...deceased, name: deceased.name.trim(), address: deceased.address.trim() },
      executor: { ...executor, name: executor.name.trim(), email: executor.email.trim(), relationship: executor.relationship.trim() },
      beneficiaries: bens,
      residenceValue: ownsHome ? residenceValue : 0,
      passesToDescendants: ownsHome && passesToDescendants,
      transferredNrb: deceased.maritalStatus === "widowed" ? transferredNrb : 0,
      transferredRnrb: deceased.maritalStatus === "widowed" ? transferredRnrb : 0,
      spouseAll: deceased.maritalStatus === "married" ? spouseAll : false,
    });
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#f3f1e2] via-[#f7f6ee] to-sky-100">
      <div className="mx-auto max-w-3xl px-6 py-10">
        <div className="mb-8 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-700 text-white shadow-sm">
            <Scale className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xl font-bold tracking-tight text-slate-900">{initial ? "Edit estate details" : "Set up the estate"}</div>
            <div className="text-sm text-slate-500">Tell Legacy AI about the person who died and who inherits. You can change this later.</div>
          </div>
        </div>

        <form onSubmit={submit} className="space-y-6">
          <Section icon={<UserRound className="h-4 w-4" />} title="The person who died">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="sm:col-span-2">
                <span className="text-sm font-medium text-slate-700">Full name</span>
                <input value={deceased.name} onChange={(e) => setDeceased({ ...deceased, name: e.target.value })} className={input} placeholder="e.g. Robert James Thompson" />
                {deceased.name.trim() && <span className="mt-1 block text-xs text-slate-500">Estate inbox: <span className="font-mono text-emerald-700">{estateEmailFor(deceased.name)}</span></span>}
              </label>
              <label>
                <span className="text-sm font-medium text-slate-700">Date of death</span>
                <input type="date" max={today} value={deceased.dateOfDeath} onChange={(e) => setDeceased({ ...deceased, dateOfDeath: e.target.value })} className={input} />
              </label>
              <label>
                <span className="text-sm font-medium text-slate-700">Marital status at death</span>
                <select value={deceased.maritalStatus} onChange={(e) => setDeceased({ ...deceased, maritalStatus: e.target.value as MaritalStatus })} className={input}>
                  <option value="widowed">Widowed</option>
                  <option value="married">Married / civil partnership</option>
                  <option value="divorced">Divorced</option>
                  <option value="single">Single</option>
                </select>
              </label>
              <label className="sm:col-span-2">
                <span className="text-sm font-medium text-slate-700">Last address</span>
                <input value={deceased.address} onChange={(e) => setDeceased({ ...deceased, address: e.target.value })} className={input} placeholder="e.g. 22 Elm Road, Oxford, OX2 6AB" />
              </label>
              {deceased.maritalStatus === "widowed" && (
                <div className="sm:col-span-2">
                  <span className="text-sm font-medium text-slate-700">Unused nil-rate band from late spouse/civil partner</span>
                  <div className="mt-1 grid grid-cols-3 gap-2 text-sm">
                    {[0, 162_500, 325_000].map((v) => (
                      <button
                        type="button"
                        key={v}
                        onClick={() => setTransferredNrb(v)}
                        className={`rounded-lg border px-3 py-2 font-medium transition ${transferredNrb === v ? "border-emerald-600 bg-emerald-50 text-emerald-800" : "border-slate-300 text-slate-600 hover:border-slate-400"}`}
                      >
                        {gbp(v)}
                        <div className="text-[11px] font-normal text-slate-500">{v === 0 ? "None / unknown" : v === 325_000 ? "Full 100%" : "50%"}</div>
                      </button>
                    ))}
                  </div>
                  <span className="mt-3 block text-sm font-medium text-slate-700">Unused residence nil-rate band from late spouse</span>
                  <div className="mt-1 grid grid-cols-3 gap-2 text-sm">
                    {[0, 87_500, 175_000].map((v) => (
                      <button
                        type="button"
                        key={v}
                        onClick={() => setTransferredRnrb(v)}
                        className={`rounded-lg border px-3 py-2 font-medium transition ${transferredRnrb === v ? "border-emerald-600 bg-emerald-50 text-emerald-800" : "border-slate-300 text-slate-600 hover:border-slate-400"}`}
                      >
                        {gbp(v)}
                        <div className="text-[11px] font-normal text-slate-500">{v === 0 ? "None / unknown" : v === 175_000 ? "Full 100%" : "50%"}</div>
                      </button>
                    ))}
                  </div>
                  <p className="mt-1 text-xs text-slate-500">Usually 100% if the late spouse left everything to the deceased. Legacy AI will also ask about this.</p>
                </div>
              )}
              {deceased.maritalStatus === "married" && (
                <label className="flex items-center gap-2 text-sm text-slate-700 sm:col-span-2">
                  <input type="checkbox" checked={spouseAll} onChange={(e) => setSpouseAll(e.target.checked)} className="h-4 w-4 accent-emerald-600" />
                  Everything is left to the surviving spouse / civil partner (exempt from IHT)
                </label>
              )}
            </div>
          </Section>

          <Section icon={<House className="h-4 w-4" />} title="Home">
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input type="checkbox" checked={ownsHome} onChange={(e) => setOwnsHome(e.target.checked)} className="h-4 w-4 accent-emerald-600" />
              They owned their main home
            </label>
            {ownsHome && (
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <label>
                  <span className="text-sm font-medium text-slate-700">Estimated value</span>
                  <div className="mt-1 flex items-center rounded-lg border border-slate-300 bg-white focus-within:border-emerald-500 focus-within:ring-2 focus-within:ring-emerald-100">
                    <span className="pl-3 text-sm text-slate-500">£</span>
                    <input type="number" min={0} step={5000} value={residenceValue || ""} onChange={(e) => setResidenceValue(Math.max(0, Number(e.target.value) || 0))} className="w-full bg-transparent px-2 py-2 text-sm outline-none" />
                  </div>
                </label>
                <label className="flex items-center gap-2 self-end pb-2 text-sm text-slate-700">
                  <input type="checkbox" checked={passesToDescendants} onChange={(e) => setPassesToDescendants(e.target.checked)} className="h-4 w-4 accent-emerald-600" />
                  Passes to children / grandchildren
                </label>
              </div>
            )}
          </Section>

          <Section icon={<User className="h-4 w-4" />} title="Executor (you)">
            <div className="grid gap-4 sm:grid-cols-3">
              <label>
                <span className="text-sm font-medium text-slate-700">Name</span>
                <input value={executor.name} onChange={(e) => setExecutor({ ...executor, name: e.target.value })} className={input} />
              </label>
              <label>
                <span className="text-sm font-medium text-slate-700">Email</span>
                <input type="email" value={executor.email} onChange={(e) => setExecutor({ ...executor, email: e.target.value })} className={input} />
              </label>
              <label>
                <span className="text-sm font-medium text-slate-700">Relationship</span>
                <input value={executor.relationship} onChange={(e) => setExecutor({ ...executor, relationship: e.target.value })} className={input} placeholder="e.g. Daughter" />
              </label>
            </div>
          </Section>

          <Section icon={<Users className="h-4 w-4" />} title="Beneficiaries">
            <div className="space-y-3">
              {beneficiaries.map((b, i) => (
                <div key={b.id} className="grid items-end gap-2 rounded-xl border border-slate-200 bg-slate-50/60 p-3 sm:grid-cols-[1.4fr_1fr_0.6fr_1.4fr_auto]">
                  <label>
                    <span className="text-xs font-medium text-slate-600">Name</span>
                    <input value={b.name} onChange={(e) => setBen(b.id, { name: e.target.value })} className={input} placeholder={`Beneficiary ${i + 1}`} />
                  </label>
                  <label>
                    <span className="text-xs font-medium text-slate-600">Relationship</span>
                    <input value={b.relationship} onChange={(e) => setBen(b.id, { relationship: e.target.value })} className={input} placeholder="e.g. Son" />
                  </label>
                  <label>
                    <span className="text-xs font-medium text-slate-600">Share</span>
                    <input value={b.share} onChange={(e) => setBen(b.id, { share: e.target.value })} className={input} placeholder="50%" />
                  </label>
                  <label>
                    <span className="text-xs font-medium text-slate-600">Email (optional)</span>
                    <input type="email" value={b.email} onChange={(e) => setBen(b.id, { email: e.target.value })} className={input} />
                  </label>
                  <button
                    type="button"
                    onClick={() => setBeneficiaries((bs) => (bs.length > 1 ? bs.filter((x) => x.id !== b.id) : bs))}
                    disabled={beneficiaries.length === 1}
                    className="mb-1 rounded-md p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-30"
                    title="Remove beneficiary"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
              <button type="button" onClick={() => setBeneficiaries((bs) => [...bs, newBeneficiary()])} className="flex items-center gap-1.5 text-sm font-medium text-emerald-700 hover:text-emerald-800">
                <Plus className="h-4 w-4" /> Add beneficiary
              </button>
            </div>
          </Section>

          {error && <p className="rounded-lg bg-rose-50 px-4 py-2 text-sm text-rose-700">{error}</p>}
          <div className="flex items-center justify-end gap-3">
            {onCancel && (
              <button type="button" onClick={onCancel} className="rounded-lg px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-100">
                Cancel
              </button>
            )}
            <button type="submit" className="flex items-center gap-2 rounded-xl bg-emerald-600 px-6 py-3 font-semibold text-white shadow hover:bg-emerald-700">
              {initial ? "Save changes" : "Create estate workspace"} <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function Section({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="mb-4 flex items-center gap-2 font-semibold text-slate-900">
        <span className="rounded-lg bg-emerald-50 p-1.5 text-emerald-700">{icon}</span>
        {title}
      </h2>
      {children}
    </section>
  );
}
