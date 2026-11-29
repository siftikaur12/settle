"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  AGENT_LOG,
  AVIVA_REPLY,
  DEMO_ASSETS,
  DEMO_DOCUMENTS,
  DEMO_GIFT,
  DECEASED,
  type EstateAsset,
  type EstateDocument,
  type LogEntry,
} from "@/lib/demoData";
import { calculateIHT, type TaxResult } from "@/lib/taxEngine";
import { gbp } from "@/lib/format";

export type Tab = "documents" | "investigation" | "balance" | "tax" | "actions";
export type Phase = "idle" | "running" | "done";
export type LetterStatus = "ready" | "awaiting" | "verified";
export type MaritalStatus = "widowed" | "married" | "single" | "divorced";

export interface EstateInputs {
  residenceValue: number;
  passesToDescendants: boolean;
  maritalStatus: MaritalStatus;
  transferredNrb: number;
}

export interface InboxEmail {
  id: string;
  from: string;
  to: string;
  subject: string;
  body: string[];
  receivedAt: string;
  stage: "arriving" | "parsing" | "processed";
}

export type DrawerTarget = { docId: string; snippetId?: string } | { executor: true } | null;

interface Activity {
  time: string;
  text: string;
}

interface Toast {
  id: number;
  text: string;
}

const INITIAL_INPUTS: EstateInputs = {
  residenceValue: 410_000,
  passesToDescendants: true,
  maritalStatus: "widowed",
  transferredNrb: 0,
};

const LETTER_IDS = ["barclays", "aviva", "sw", "midlands", "nsi"];
const nowTime = () => new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit" });

function useSettleState() {
  const [docs, setDocs] = useState<EstateDocument[]>([]);
  const [inputs, setInputs] = useState<EstateInputs>(INITIAL_INPUTS);
  const [phase, setPhase] = useState<Phase>("idle");
  const [logIndex, setLogIndex] = useState(0);
  const [tab, setTab] = useState<Tab>("documents");
  const [baseAssets, setBaseAssets] = useState<EstateAsset[]>(DEMO_ASSETS);
  const [letterStatus, setLetterStatus] = useState<Record<string, LetterStatus>>(
    Object.fromEntries(LETTER_IDS.map((id) => [id, "ready" as LetterStatus])),
  );
  const [inbox, setInbox] = useState<InboxEmail[]>([]);
  const [view, setView] = useState<"executor" | "beneficiary">("executor");
  const [drawer, setDrawer] = useState<DrawerTarget>(null);
  const [activity, setActivity] = useState<Activity[]>([]);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [flashAsset, setFlashAsset] = useState<string | null>(null);
  const [engineRuns, setEngineRuns] = useState<{ count: number; at: string }>({ count: 0, at: "" });
  const [compareChatbot, setCompareChatbot] = useState(false);
  const toastId = useRef(0);

  const demoLoaded = docs.some((d) => d.origin === "demo");

  const log: LogEntry[] = useMemo(() => {
    const uploads: LogEntry[] = docs
      .filter((d) => d.origin === "upload")
      .map((d) => ({
        kind: "read",
        text: `Received upload ${d.fileName}`,
        detail: "No recognised institution template — added to executor manual review queue",
        sources: [{ docId: d.id }],
      }));
    return [...(demoLoaded ? AGENT_LOG.slice(0, 1) : []), ...uploads, ...(demoLoaded ? AGENT_LOG.slice(1) : [])];
  }, [docs, demoLoaded]);

  const revealed = useMemo(() => {
    const s = new Set<string>();
    log.slice(0, logIndex).forEach((e) => e.reveals && s.add(e.reveals));
    return s;
  }, [log, logIndex]);

  const assets = useMemo(
    () =>
      demoLoaded
        ? baseAssets.map((a) => (a.id === "property" ? { ...a, value: inputs.residenceValue } : a))
        : [],
    [baseAssets, inputs.residenceValue, demoLoaded],
  );
  const gifts = useMemo(() => (demoLoaded ? [DEMO_GIFT] : []), [demoLoaded]);

  const tax: TaxResult = useMemo(
    () =>
      calculateIHT({
        dateOfDeath: DECEASED.dateOfDeath,
        assets: assets.map(({ id, label, category, value }) => ({ id, label, category, value })),
        liabilities: 0,
        residence: { value: inputs.residenceValue, passesToDirectDescendants: inputs.passesToDescendants },
        transferredNrb: inputs.maritalStatus === "widowed" ? inputs.transferredNrb : 0,
        gifts: gifts.map(({ id, recipient, date, value }) => ({ id, recipient, date, value })),
      }),
    [assets, gifts, inputs],
  );

  useEffect(() => {
    setEngineRuns((r) => ({ count: r.count + 1, at: nowTime() }));
  }, [tax]);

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
    setInputs(INITIAL_INPUTS);
    addActivity("Margaret Hale case opened — 4 documents uploaded");
  }, [addActivity]);

  const addUploads = useCallback((files: File[]) => {
    const accepted = files.filter((f) => f.type === "application/pdf" || f.type.startsWith("image/"));
    setDocs((d) => [
      ...d,
      ...accepted.map((f, i) => ({
        id: `upload-${Date.now()}-${i}`,
        fileName: f.name,
        kind: (f.type === "application/pdf" ? "pdf" : "image") as "pdf" | "image",
        size: f.size > 1_000_000 ? `${(f.size / 1_000_000).toFixed(1)} MB` : `${Math.max(1, Math.round(f.size / 1000))} KB`,
        origin: "upload" as const,
        description: "Uploaded by executor",
        objectUrl: URL.createObjectURL(f),
      })),
    ]);
    return accepted.length;
  }, []);

  const removeDoc = useCallback((id: string) => setDocs((d) => d.filter((x) => x.id !== id)), []);

  const runInvestigation = useCallback(() => {
    setLogIndex(0);
    setPhase("running");
    setTab("investigation");
  }, []);

  useEffect(() => {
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
    setLetterStatus((s) => Object.fromEntries(Object.entries(s).map(([k, v]) => [k, v === "ready" ? "awaiting" : v])));
    addActivity("5 notification letters sent by the Settle agent");
    pushToast("5 letters sent — replies will arrive at the estate inbox");
  }, [addActivity, pushToast]);

  const simulating = useRef(false);
  const simulateAvivaReply = useCallback(() => {
    if (simulating.current || letterStatus.aviva === "verified") return;
    simulating.current = true;
    setLetterStatus((s) => ({ ...s, aviva: "awaiting" }));
    const id = `mail-${Date.now()}`;
    setInbox((m) => [
      { id, from: AVIVA_REPLY.from, to: AVIVA_REPLY.to, subject: AVIVA_REPLY.subject, body: AVIVA_REPLY.body, receivedAt: nowTime(), stage: "arriving" },
      ...m,
    ]);
    setTimeout(() => setInbox((m) => m.map((e) => (e.id === id ? { ...e, stage: "parsing" } : e))), 900);
    setTimeout(() => {
      setInbox((m) => m.map((e) => (e.id === id ? { ...e, stage: "processed" } : e)));
      setBaseAssets((a) =>
        a.map((x) =>
          x.id === "aviva"
            ? { ...x, value: AVIVA_REPLY.amount, status: "verified", note: "Payout confirmed by Aviva email reply" }
            : x,
        ),
      );
      setLetterStatus((s) => ({ ...s, aviva: "verified" }));
      setFlashAsset("aviva");
      setTimeout(() => setFlashAsset(null), 4000);
      addActivity(`Aviva confirmed life policy payout of ${gbp(AVIVA_REPLY.amount)}`);
      pushToast(`Balance sheet +${gbp(AVIVA_REPLY.amount)} · Tax engine re-run`);
      simulating.current = false;
    }, 2600);
  }, [letterStatus.aviva, addActivity, pushToast]);

  const reset = useCallback(() => {
    docs.forEach((d) => d.objectUrl && URL.revokeObjectURL(d.objectUrl));
    setDocs([]);
    setInputs(INITIAL_INPUTS);
    setPhase("idle");
    setLogIndex(0);
    setTab("documents");
    setBaseAssets(DEMO_ASSETS);
    setLetterStatus(Object.fromEntries(LETTER_IDS.map((id) => [id, "ready" as LetterStatus])));
    setInbox([]);
    setActivity([]);
    setView("executor");
    setCompareChatbot(false);
  }, [docs]);

  return {
    docs, inputs, setInputs, phase, log, logIndex, revealed, tab, setTab, assets, gifts, tax, letterStatus, inbox,
    view, setView, drawer, setDrawer, activity, toasts, flashAsset, engineRuns, compareChatbot, setCompareChatbot,
    demoLoaded, loadDemo, addUploads, removeDoc, runInvestigation, skipAnimation, sendAllLetters, simulateAvivaReply,
    reset, pushToast,
  };
}

type SettleStore = ReturnType<typeof useSettleState>;
const Ctx = createContext<SettleStore | null>(null);

export function SettleProvider({ children }: { children: ReactNode }) {
  const store = useSettleState();
  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}

export function useSettle() {
  const s = useContext(Ctx);
  if (!s) throw new Error("useSettle must be used inside SettleProvider");
  return s;
}
