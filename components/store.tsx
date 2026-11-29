"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  AGENT_LOG,
  AVIVA_REPLY,
  DEMO_ASSETS,
  DEMO_DOCUMENTS,
  DEMO_GIFT,
  buildLetters,
  type AssetStatus,
  type EstateAsset,
  type EstateDocument,
  type EstateGift,
  type LetterSpec,
  type LogEntry,
} from "@/lib/demoData";
import {
  buildCustomLetters,
  estateInfo,
  inputsFromProfile,
  type EstateInfo,
  type EstateInputs,
  type EstateProfile,
  type MaritalStatus,
} from "@/lib/estate";
import type { Workspace } from "@/lib/session";
import { calculateIHT, IHT, wholeYearsBetween, type AssetCategory, type TaxResult } from "@/lib/taxEngine";
import { gbp, ukDate } from "@/lib/format";

export type Tab = "documents" | "investigation" | "balance" | "tax" | "actions";
export type Phase = "idle" | "running" | "done";
export type LetterStatus = "ready" | "awaiting" | "verified";
export type { EstateInputs, MaritalStatus };

export interface InboxEmail {
  id: string;
  from: string;
  to: string;
  subject: string;
  body: string[];
  receivedAt: string;
  stage: "arriving" | "parsing" | "processed";
  institution: string;
  summary: string;
  delta: number;
}

export type DrawerTarget = { docId: string; snippetId?: string } | { executor: true; assetId?: string } | null;

export interface NewAsset {
  institution: string;
  label: string;
  category: AssetCategory;
  value: number | null;
  docId?: string;
}

export interface NewGift {
  recipient: string;
  date: string;
  value: number;
  reference: string;
}

interface Activity {
  time: string;
  text: string;
}

interface Toast {
  id: number;
  text: string;
}

const nowTime = () => new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
const todayLong = () => new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
const uid = (p: string) => `${p}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

function buildCustomLog(estate: EstateInfo, docs: EstateDocument[], assets: EstateAsset[], gifts: EstateGift[], liabilities: number): LogEntry[] {
  const log: LogEntry[] = [{ kind: "info", text: `Estate workspace created for ${estate.name}. Inbound agent email assigned: ${estate.email}` }];
  docs.forEach((d) =>
    log.push({
      kind: "read",
      text: `Received ${d.fileName}`,
      detail: assets.some((a) => a.source !== "executor" && a.source.docId === d.id)
        ? "Linked by the executor as evidence for an asset below"
        : "Stored and previewable. Automatic extraction for this institution is not yet available, so it's queued for executor review",
      sources: [{ docId: d.id }],
    }),
  );
  const pensionsIncluded = estate.dateOfDeath >= IHT.PENSION_INCLUSION_DATE;
  assets.forEach((a) => {
    const src = a.source !== "executor" ? [a.source] : undefined;
    if (a.category === "pension") {
      log.push({
        kind: "flag",
        text: `Pension recorded: ${a.institution} — ${a.label}`,
        detail: `${pensionsIncluded ? "Death on/after 6 April 2027 → unused pension funds count towards the estate" : "Death before 6 April 2027 → unused pension funds sit outside the estate"}${a.value === null ? " · value pending → letter drafted" : ""}`,
        sources: src,
        reveals: a.id,
      });
    } else {
      log.push({
        kind: a.category === "property" ? "info" : "read",
        text: `${a.category === "property" ? "Adding executor-entered main residence" : "Recorded asset"}: ${a.institution} — ${a.label}`,
        detail: a.value === null ? "Value pending → valuation letter drafted to the institution" : `Value ${gbp(a.value)}`,
        sources: src,
        reveals: a.id,
      });
    }
  });
  gifts.forEach((g) => {
    const yrs = wholeYearsBetween(g.date, estate.dateOfDeath);
    log.push({
      kind: "gift",
      text: `Lifetime gift: ${gbp(g.value)} to ${g.recipient} on ${ukDate(g.date)}`,
      detail: yrs >= 7 ? `${yrs} years before death → outside the 7-year window, fully exempt` : `${yrs} full years before death → Potentially Exempt Transfer within the 7-year window`,
      reveals: g.id,
    });
  });
  log.push({ kind: "info", text: liabilities > 0 ? `Liabilities recorded: ${gbp(liabilities)}` : "No liabilities recorded" });
  const pending = assets.filter((a) => a.value === null).length;
  log.push({
    kind: "done",
    text: `Investigation complete — ${assets.length} asset${assets.length === 1 ? "" : "s"}, ${gifts.length} gift${gifts.length === 1 ? "" : "s"}. ${pending} value${pending === 1 ? "" : "s"} pending institution replies.`,
  });
  return log;
}

interface StoreProps {
  profile: EstateProfile;
  workspace?: Workspace;
  onWorkspaceChange?: (w: Workspace) => void;
}

function useSettleState({ profile, workspace, onWorkspaceChange }: StoreProps) {
  const estate = useMemo(() => estateInfo(profile), [profile]);
  const isDemo = estate.isDemo;
  const profileInputs = useMemo(() => inputsFromProfile(profile), [profile]);

  const [docs, setDocs] = useState<EstateDocument[]>([]);
  const [inputs, setInputs] = useState<EstateInputs>(workspace?.inputs ?? profileInputs);
  const [phase, setPhase] = useState<Phase>("idle");
  const [logIndex, setLogIndex] = useState(0);
  const [tab, setTab] = useState<Tab>("documents");
  const [baseAssets, setBaseAssets] = useState<EstateAsset[]>(DEMO_ASSETS);
  const [manualAssets, setManualAssets] = useState<EstateAsset[]>(workspace?.assets ?? []);
  const [manualGifts, setManualGifts] = useState<EstateGift[]>(workspace?.gifts ?? []);
  const [letterOverrides, setLetterOverrides] = useState<Record<string, LetterStatus>>({});
  const [inbox, setInbox] = useState<InboxEmail[]>([]);
  const [view, setView] = useState<"executor" | "beneficiary">("executor");
  const [drawer, setDrawer] = useState<DrawerTarget>(null);
  const [activity, setActivity] = useState<Activity[]>(() =>
    isDemo ? [] : [{ time: nowTime(), text: `Estate workspace opened for ${estate.name}` }],
  );
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [flashAsset, setFlashAsset] = useState<string | null>(null);
  const [engineRuns, setEngineRuns] = useState<{ count: number; at: string }>({ count: 0, at: "" });
  const [compareChatbot, setCompareChatbot] = useState(false);
  const toastId = useRef(0);

  const demoLoaded = isDemo && docs.some((d) => d.origin === "demo");

  useEffect(() => {
    if (!isDemo) onWorkspaceChange?.({ assets: manualAssets, gifts: manualGifts, inputs });
  }, [isDemo, manualAssets, manualGifts, inputs, onWorkspaceChange]);

  const assets = useMemo<EstateAsset[]>(() => {
    if (isDemo) return demoLoaded ? baseAssets.map((a) => (a.id === "property" ? { ...a, value: inputs.residenceValue } : a)) : [];
    const property: EstateAsset[] =
      inputs.residenceValue > 0
        ? [{ id: "property", label: "Main residence", institution: estate.address || "Main residence", category: "property", value: inputs.residenceValue, status: "confirmed", note: "Executor-entered valuation", source: "executor" }]
        : [];
    return [...property, ...manualAssets];
  }, [isDemo, demoLoaded, baseAssets, inputs.residenceValue, estate.address, manualAssets]);

  const gifts = useMemo(() => (isDemo ? (demoLoaded ? [DEMO_GIFT] : []) : manualGifts), [isDemo, demoLoaded, manualGifts]);

  const log: LogEntry[] = useMemo(() => {
    if (!isDemo) return buildCustomLog(estate, docs, assets, gifts, inputs.liabilities);
    const uploads: LogEntry[] = docs
      .filter((d) => d.origin === "upload")
      .map((d) => ({
        kind: "read",
        text: `Received upload ${d.fileName}`,
        detail: "No recognised institution template — added to executor manual review queue",
        sources: [{ docId: d.id }],
      }));
    return [...(demoLoaded ? AGENT_LOG.slice(0, 1) : []), ...uploads, ...(demoLoaded ? AGENT_LOG.slice(1) : [])];
  }, [isDemo, estate, docs, assets, gifts, inputs.liabilities, demoLoaded]);

  const revealed = useMemo(() => {
    const s = new Set<string>();
    log.slice(0, logIndex).forEach((e) => e.reveals && s.add(e.reveals));
    return s;
  }, [log, logIndex]);

  const tax: TaxResult = useMemo(
    () =>
      calculateIHT({
        dateOfDeath: estate.dateOfDeath,
        assets: assets.map(({ id, label, category, value }) => ({ id, label, category, value })),
        liabilities: inputs.liabilities,
        residence: { value: inputs.residenceValue, passesToDirectDescendants: inputs.passesToDescendants },
        transferredNrb: inputs.maritalStatus === "widowed" ? inputs.transferredNrb : 0,
        gifts: gifts.map(({ id, recipient, date, value }) => ({ id, recipient, date, value })),
      }),
    [assets, gifts, inputs, estate.dateOfDeath],
  );

  useEffect(() => {
    setEngineRuns((r) => ({ count: r.count + 1, at: nowTime() }));
  }, [tax]);

  const letters: LetterSpec[] = useMemo(
    () => (isDemo ? (demoLoaded ? buildLetters(todayLong()) : []) : buildCustomLetters(estate, assets, todayLong())),
    [isDemo, demoLoaded, estate, assets],
  );
  const letterStatus = useMemo<Record<string, LetterStatus>>(
    () => Object.fromEntries(letters.map((l) => [l.id, letterOverrides[l.id] ?? "ready"])),
    [letters, letterOverrides],
  );

  const pushToast = useCallback((text: string) => {
    const id = ++toastId.current;
    setToasts((t) => [...t, { id, text }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 6000);
  }, []);

  const addActivity = useCallback((text: string) => {
    setActivity((a) => [{ time: nowTime(), text }, ...a]);
  }, []);

  const loadDemo = useCallback(() => {
    setDocs((d) => [...DEMO_DOCUMENTS, ...d.filter((x) => x.origin === "upload")]);
    setBaseAssets(DEMO_ASSETS);
    setInputs(profileInputs);
    addActivity("Margaret Hale case opened — 4 documents uploaded");
  }, [addActivity, profileInputs]);

  const addUploads = useCallback((files: File[]) => {
    const accepted = files.filter((f) => f.type === "application/pdf" || f.type.startsWith("image/"));
    setDocs((d) => [
      ...d,
      ...accepted.map((f) => ({
        id: uid("upload"),
        fileName: f.name,
        kind: (f.type === "application/pdf" ? "pdf" : "image") as "pdf" | "image",
        size: f.size > 1_000_000 ? `${(f.size / 1_000_000).toFixed(1)} MB` : `${Math.max(1, Math.round(f.size / 1000))} KB`,
        origin: "upload" as const,
        description: "Uploaded by executor",
        objectUrl: URL.createObjectURL(f),
      })),
    ]);
    if (accepted.length) addActivity(`${accepted.length} document${accepted.length === 1 ? "" : "s"} uploaded`);
    return accepted.length;
  }, [addActivity]);

  const removeDoc = useCallback((id: string) => {
    setDocs((d) => d.filter((x) => x.id !== id));
    setManualAssets((as) => as.map((a) => (a.source !== "executor" && a.source.docId === id ? { ...a, source: "executor" as const } : a)));
  }, []);

  const addAsset = useCallback(
    (n: NewAsset) => {
      const status: AssetStatus = n.value === null ? "pending" : "confirmed";
      const doc = n.docId ? docs.find((d) => d.id === n.docId) : undefined;
      setManualAssets((as) => [
        ...as,
        {
          id: uid("asset"),
          institution: n.institution,
          label: n.label,
          category: n.category,
          value: n.value,
          status,
          note: doc ? `Evidence: ${doc.fileName}` : "Executor-entered",
          source: doc ? { docId: doc.id } : "executor",
        },
      ]);
      addActivity(`Asset added: ${n.institution} — ${n.label}`);
    },
    [docs, addActivity],
  );
  const removeAsset = useCallback((id: string) => setManualAssets((as) => as.filter((a) => a.id !== id)), []);

  const addGift = useCallback(
    (g: NewGift) => {
      setManualGifts((gs) => [...gs, { id: uid("gift"), ...g, source: "executor" }]);
      addActivity(`Lifetime gift recorded: ${gbp(g.value)} to ${g.recipient}`);
    },
    [addActivity],
  );
  const removeGift = useCallback((id: string) => setManualGifts((gs) => gs.filter((g) => g.id !== id)), []);

  const canInvestigate = isDemo ? docs.length > 0 : docs.length > 0 || assets.length > 0 || gifts.length > 0;

  const runInvestigation = useCallback(() => {
    setLogIndex(0);
    setPhase("running");
    setTab("investigation");
  }, []);

  const loadDemoAndRun = useCallback(() => {
    loadDemo();
    runInvestigation();
  }, [loadDemo, runInvestigation]);

  useEffect(() => {
    if (phase === "done" && logIndex !== log.length) setLogIndex(log.length);
    if (phase !== "running") return;
    if (logIndex >= log.length) {
      setPhase("done");
      addActivity("Agent investigation complete — assets, pensions and gifts identified");
      return;
    }
    const t = setTimeout(() => setLogIndex((i) => i + 1), logIndex === 0 ? 500 : 1100);
    return () => clearTimeout(t);
  }, [phase, logIndex, log.length, addActivity]);

  const skipAnimation = useCallback(() => setLogIndex(log.length), [log.length]);

  const sendAllLetters = useCallback(() => {
    const ready = letters.filter((l) => letterStatus[l.id] === "ready");
    setLetterOverrides((s) => ({ ...s, ...Object.fromEntries(ready.map((l) => [l.id, "awaiting" as LetterStatus])) }));
    addActivity(`${ready.length} notification letter${ready.length === 1 ? "" : "s"} sent by the Settle agent`);
    pushToast(`${ready.length} letter${ready.length === 1 ? "" : "s"} sent — replies will arrive at the estate inbox`);
  }, [letters, letterStatus, addActivity, pushToast]);

  const flash = useCallback((id: string) => {
    setFlashAsset(id);
    setTimeout(() => setFlashAsset(null), 4000);
  }, []);

  const simulating = useRef(false);
  const simulateAvivaReply = useCallback(() => {
    if (simulating.current || letterStatus.aviva === "verified") return;
    simulating.current = true;
    setLetterOverrides((s) => ({ ...s, aviva: "awaiting" }));
    const id = uid("mail");
    setInbox((m) => [
      {
        id,
        from: AVIVA_REPLY.from,
        to: AVIVA_REPLY.to,
        subject: AVIVA_REPLY.subject,
        body: AVIVA_REPLY.body,
        receivedAt: nowTime(),
        stage: "arriving",
        institution: "Aviva",
        summary: `Extracted: Aviva policy AV-8849201 · payout ${gbp(AVIVA_REPLY.amount, 2)} · payable to estate`,
        delta: AVIVA_REPLY.amount,
      },
      ...m,
    ]);
    setTimeout(() => setInbox((m) => m.map((e) => (e.id === id ? { ...e, stage: "parsing" } : e))), 900);
    setTimeout(() => {
      setInbox((m) => m.map((e) => (e.id === id ? { ...e, stage: "processed" } : e)));
      setBaseAssets((a) =>
        a.map((x) => (x.id === "aviva" ? { ...x, value: AVIVA_REPLY.amount, status: "verified", note: "Payout confirmed by Aviva email reply" } : x)),
      );
      setLetterOverrides((s) => ({ ...s, aviva: "verified" }));
      flash("aviva");
      addActivity(`Aviva confirmed life policy payout of ${gbp(AVIVA_REPLY.amount)}`);
      pushToast(`Balance sheet +${gbp(AVIVA_REPLY.amount)} · Tax engine re-run`);
      simulating.current = false;
    }, 2600);
  }, [letterStatus.aviva, addActivity, pushToast, flash]);

  const recordReply = useCallback(
    (assetId: string, value: number) => {
      const asset = manualAssets.find((a) => a.id === assetId);
      if (!asset) return;
      setInbox((m) => [
        {
          id: uid("mail"),
          from: `${asset.institution} (reply logged by executor)`,
          to: estate.email,
          subject: `RE: ${asset.label} — ${estate.name} (deceased)`,
          body: [`${asset.institution} confirmed a value at the date of death of ${gbp(value, 2)}.`],
          receivedAt: nowTime(),
          stage: "processed",
          institution: asset.institution,
          summary: `Extracted: ${asset.institution} · ${asset.label} · ${gbp(value, 2)}`,
          delta: value,
        },
        ...m,
      ]);
      setManualAssets((as) => as.map((a) => (a.id === assetId ? { ...a, value, status: "verified", note: "Value confirmed by institution reply" } : a)));
      setLetterOverrides((s) => ({ ...s, [assetId]: "verified" }));
      flash(assetId);
      addActivity(`${asset.institution} confirmed ${asset.label} at ${gbp(value)}`);
      pushToast(`Balance sheet updated · Tax engine re-run`);
    },
    [manualAssets, estate.email, estate.name, addActivity, pushToast, flash],
  );

  const reset = useCallback(() => {
    docs.forEach((d) => d.objectUrl && URL.revokeObjectURL(d.objectUrl));
    setDocs([]);
    setPhase("idle");
    setLogIndex(0);
    setTab("documents");
    setBaseAssets(DEMO_ASSETS);
    setLetterOverrides({});
    setInbox([]);
    setActivity([]);
    setView("executor");
    setCompareChatbot(false);
    if (isDemo) setInputs(profileInputs);
  }, [docs, isDemo, profileInputs]);

  return {
    estate, isDemo, docs, inputs, setInputs, phase, log, logIndex, revealed, tab, setTab, assets, gifts, tax, letters, letterStatus,
    inbox, view, setView, drawer, setDrawer, activity, toasts, flashAsset, engineRuns, compareChatbot, setCompareChatbot,
    demoLoaded, canInvestigate, loadDemo, loadDemoAndRun, addUploads, removeDoc, addAsset, removeAsset, addGift, removeGift,
    manualAssets, manualGifts, runInvestigation, skipAnimation, sendAllLetters, simulateAvivaReply, recordReply, reset, pushToast,
  };
}

type SettleStore = ReturnType<typeof useSettleState>;
const Ctx = createContext<SettleStore | null>(null);

export function SettleProvider({ children, ...props }: StoreProps & { children: ReactNode }) {
  const store = useSettleState(props);
  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}

export function useSettle() {
  const s = useContext(Ctx);
  if (!s) throw new Error("useSettle must be used inside SettleProvider");
  return s;
}
