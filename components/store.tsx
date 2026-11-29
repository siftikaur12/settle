"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  AGENT_LOG,
  AVIVA_REPLY,
  DEMO_ASSETS,
  DEMO_DOCUMENTS,
  DEMO_GIFT,
  SW_REPLY,
  buildLetters,
  type AssetStatus,
  type EstateAsset,
  type EstateDocument,
  type EstateGift,
  type LetterSpec,
  type LogEntry,
  type SourceRef,
} from "@/lib/demoData";
import { buildCustomLetters, estateInfo, inputsFromProfile, type EstateInfo, type EstateInputs, type EstateProfile, type MaritalStatus } from "@/lib/estate";
import type { Workspace } from "@/lib/session";
import { calculateIHT, IHT, type AssetCategory, type GiftExemption, type TaxResult } from "@/lib/taxEngine";
import { durationText, gbp, ukDate } from "@/lib/format";
import { extractFromText } from "@/lib/extract";
import { parseReply, type InboundEmail, type ParsedReply } from "@/lib/replyParser";
import {
  LATE_SPOUSE_LABEL,
  QUESTION_ORDER,
  VALUATION_LABEL,
  WILL_LABEL,
  billsTotal,
  passesToDescendantsFor,
  type ExecutorAnswers,
  type QuestionId,
} from "@/lib/questions";
import { readDocument } from "./readDocument";
import { aiClient, type AiMode } from "./aiClient";
import { loadLocalModel, localStatus, onLocalStatus, type LocalStatus } from "./localAi";
import { docLines } from "@/lib/docText";
import cachedInvestigation from "@/lib/cachedInvestigation.json";

export type Tab = "documents" | "investigation" | "balance" | "tax" | "actions" | "probate" | "accounts";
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
  stage: "arriving" | "parsing" | "review" | "processed";
  institution: string;
  summary: string;
  delta: number;
  previous?: number | null;
  matched: boolean;
  real: boolean;
  evidence?: string;
  review?: { parsed: ParsedReply; viaAi: boolean };
}

function replyPatch(asset: EstateAsset, p: ParsedReply, via: string): { value: number; patch: Partial<EstateAsset> } {
  const inEstate = p.inTrust !== true;
  const patch: Partial<EstateAsset> = { note: `Confirmed by ${via} from ${p.institution ?? asset.institution}` };
  if (p.productType && asset.category !== p.productType && asset.category !== "bank" && asset.category !== "savings") {
    patch.category = p.productType;
    patch.label = `${p.productType === "life_policy" ? "Life policy" : "Pension"}${p.reference ? ` ${p.reference}` : ""}${p.inTrust === false ? " (not in trust)" : ""}`;
  }
  if (!inEstate) patch.note = `Written in trust — paid outside the estate (${p.institution ?? asset.institution})`;
  return { value: inEstate ? (p.amount ?? 0) : 0, patch };
}

export interface LiabilityItem {
  id: string;
  label: string;
  detail: string;
  amount: number | null;
  source: SourceRef | "executor";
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
  exemption?: GiftExemption;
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
const plural = (n: number, w: string, pl = `${w}s`) => `${n} ${n === 1 ? w : pl}`;

function customBaseLog(estate: EstateInfo, assets: EstateAsset[], gifts: EstateGift[]): LogEntry[] {
  const log: LogEntry[] = [{ kind: "info", text: `Estate workspace created for ${estate.name}. Inbound agent email assigned: ${estate.email}` }];
  const pensionsIncluded = estate.dateOfDeath >= IHT.PENSION_INCLUSION_DATE;
  assets
    .filter((a) => !a.id.includes("-f"))
    .forEach((a) => {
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
  gifts.forEach((g) => log.push(giftEntry(g, estate.dateOfDeath)));
  return log;
}

function giftEntry(g: EstateGift, dod: string): LogEntry {
  const d = durationText(g.date, dod);
  const full = Number(d.split(" ")[0]);
  return {
    kind: "gift",
    text: `Lifetime gift: ${gbp(g.value)} to ${g.recipient} on ${ukDate(g.date)}`,
    detail: full >= 7 ? `${d} before death → outside the 7-year window, fully exempt` : `Potentially Exempt Transfer, ${d} before death (${plural(full, "full year")} for taper)`,
    sources: g.source !== "executor" ? [g.source] : undefined,
    reveals: g.id,
  };
}

interface StoreProps {
  profile: EstateProfile;
  workspace?: Workspace;
  onWorkspaceChange?: (w: Workspace) => void;
}

function useSettleState({ profile, workspace, onWorkspaceChange }: StoreProps) {
  const baseEstate = useMemo(() => estateInfo(profile), [profile]);
  const isDemo = baseEstate.isDemo;
  const profileInputs = useMemo(() => inputsFromProfile(profile), [profile]);

  const [inboundAddress, setInboundAddress] = useState<string | null>(null);
  const [serverAi, setAi] = useState<{ enabled: boolean; provider?: string; model?: string }>({ enabled: false });
  const [local, setLocal] = useState<LocalStatus>(localStatus());
  useEffect(() => onLocalStatus(setLocal), []);
  const ai = useMemo(() => {
    const mode: AiMode = serverAi.enabled ? "server" : local.state === "ready" ? "local" : "none";
    return { enabled: mode !== "none", mode, provider: mode === "server" ? serverAi.provider : "on-device", model: mode === "server" ? serverAi.model : mode === "local" ? `${local.model} (on-device, ${local.device})` : undefined };
  }, [serverAi, local]);
  const aiRef = useRef(ai);
  useEffect(() => {
    aiRef.current = ai;
  }, [ai]);
  const [letterBodies, setLetterBodies] = useState<Record<string, string[]>>({});
  const [aiRun, setAiRun] = useState<{ status: "idle" | "running" | "done" | "failed"; steps?: LogEntry[]; model?: string; note?: string }>({ status: "idle" });
  const slug = baseEstate.email.split("@")[0];
  const estate = useMemo(
    () => ({ ...baseEstate, email: inboundAddress ? inboundAddress.replace("@", `+${slug}@`) : baseEstate.email, realInbox: !!inboundAddress }),
    [baseEstate, inboundAddress, slug],
  );

  const [docs, setDocs] = useState<EstateDocument[]>([]);
  const [inputs, setInputs] = useState<EstateInputs>({ ...profileInputs, ...workspace?.inputs });
  const [phase, setPhase] = useState<Phase>("idle");
  const [logIndex, setLogIndex] = useState(0);
  const [tab, setTab] = useState<Tab>("documents");
  const [manualAssets, setManualAssets] = useState<EstateAsset[]>(workspace?.assets ?? []);
  const [manualGifts, setManualGifts] = useState<EstateGift[]>(workspace?.gifts ?? []);
  const [overrides, setOverrides] = useState<Record<string, Partial<EstateAsset>>>(workspace?.overrides ?? {});
  const [letterOverrides, setLetterOverrides] = useState<Record<string, LetterStatus>>(workspace?.letterStatus ?? {});
  const [answers, setAnswers] = useState<ExecutorAnswers>(workspace?.answers ?? {});
  const [inbox, setInbox] = useState<InboxEmail[]>([]);
  const [view, setView] = useState<"executor" | "beneficiary">("executor");
  const [drawer, setDrawer] = useState<DrawerTarget>(null);
  const [activity, setActivity] = useState<Activity[]>(() => (isDemo ? [] : [{ time: nowTime(), text: `Estate workspace opened for ${baseEstate.name}` }]));
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [flashAsset, setFlashAsset] = useState<string | null>(null);
  const [engineRuns, setEngineRuns] = useState<{ count: number; at: string }>({ count: 0, at: "" });
  const [compareChatbot, setCompareChatbot] = useState(false);
  const toastId = useRef(0);

  const demoLoaded = isDemo && docs.some((d) => d.origin === "demo");
  const caseOpen = isDemo ? docs.length > 0 : true;

  useEffect(() => {
    if (!isDemo) onWorkspaceChange?.({ assets: manualAssets, gifts: manualGifts, inputs, answers, overrides, letterStatus: letterOverrides });
  }, [isDemo, manualAssets, manualGifts, inputs, answers, overrides, letterOverrides, onWorkspaceChange]);

  useEffect(() => {
    fetch("/api/ai/status")
      .then((r) => (r.ok ? r.json() : null))
      .then((c) => c && setAi(c))
      .catch(() => {});
    fetch("/api/inbound/config")
      .then((r) => (r.ok ? r.json() : null))
      .then((c) => c?.address && setInboundAddress(c.address))
      .catch(() => {});
  }, []);

  const extracted = useMemo(() => {
    const assets: EstateAsset[] = [];
    const liabilities: LiabilityItem[] = [];
    docs.forEach((d) =>
      d.extraction?.findings.forEach((f, i) => {
        const source = { docId: d.id, snippetId: `line-${f.line}` };
        const id = `${d.id}-f${i}`;
        if (f.kind === "liability") {
          liabilities.push({ id, label: `${f.institution} — ${f.label}`, detail: f.detail, amount: f.value, source });
        } else {
          assets.push({
            id,
            institution: f.institution,
            label: f.label,
            category: f.category ?? "other",
            value: f.value,
            status: f.value === null ? "pending" : "confirmed",
            note: `${f.kind === "lead" ? "Lead" : "Extracted"} from ${d.fileName}`,
            source,
          });
        }
      }),
    );
    return { assets, liabilities };
  }, [docs]);

  const assets = useMemo<EstateAsset[]>(() => {
    let base: EstateAsset[];
    if (isDemo) base = demoLoaded ? DEMO_ASSETS.map((a) => (a.id === "property" ? { ...a, value: inputs.residenceValue } : a)) : [];
    else
      base = [
        ...(inputs.residenceValue > 0
          ? [{ id: "property", label: "Main residence", institution: estate.address || "Main residence", category: "property", value: inputs.residenceValue, status: "confirmed", note: "Executor-entered valuation", source: "executor" } as EstateAsset]
          : []),
        ...manualAssets,
      ];
    return [...base, ...extracted.assets].map((a) => (overrides[a.id] ? { ...a, ...overrides[a.id] } : a));
  }, [isDemo, demoLoaded, inputs.residenceValue, estate.address, manualAssets, extracted.assets, overrides]);

  const gifts = useMemo(() => (isDemo ? (demoLoaded ? [DEMO_GIFT, ...manualGifts] : []) : manualGifts), [isDemo, demoLoaded, manualGifts]);

  const liabilities = useMemo<LiabilityItem[]>(() => {
    const out: LiabilityItem[] = [];
    if (answers.funeral) out.push({ id: "funeral", label: "Funeral costs", detail: "Executor answer · deductible for IHT", amount: answers.funeral, source: "executor" });
    const b = answers.bills;
    if (b) {
      if (b.councilTax) out.push({ id: "council", label: "Council tax to date of death", detail: "Executor answer", amount: b.councilTax, source: "executor" });
      if (b.utilities) out.push({ id: "utilities", label: "Final utility bills", detail: "Executor answer", amount: b.utilities, source: "executor" });
      if (b.careFees) out.push({ id: "care", label: "Care fees owed", detail: "Executor answer", amount: b.careFees, source: "executor" });
      if (b.other) out.push({ id: "other-bills", label: "Other debts owed at death", detail: "Executor answer", amount: b.other, source: "executor" });
    }
    if (inputs.liabilities > 0) out.push({ id: "manual-debts", label: "Other debts (executor-entered)", detail: "Entered on the Documents tab", amount: inputs.liabilities, source: "executor" });
    return [...out, ...extracted.liabilities];
  }, [answers, inputs.liabilities, extracted.liabilities]);
  const totalLiabilities = liabilities.reduce((s, l) => s + (l.amount ?? 0), 0);

  const questions = useMemo(() => QUESTION_ORDER.filter((q) => (q !== "valuation" || inputs.residenceValue > 0) && (q !== "lateSpouse" || inputs.maritalStatus === "widowed")), [inputs.residenceValue, inputs.maritalStatus]);
  const openQs = questions.filter((q) => answers[q] === undefined);

  const log: LogEntry[] = useMemo(() => {
    if (!caseOpen) return [];
    let base: LogEntry[] = isDemo
      ? demoLoaded
        ? AGENT_LOG
        : [{ kind: "info", text: `Investigating ${plural(docs.length, "uploaded document")}`, detail: "Each file is read in your browser; every finding cites the line it came from" }]
      : customBaseLog(estate, assets, gifts);
    if (demoLoaded && aiRun.status === "failed" && aiRun.note !== "on-device AI not enabled") base = [{ ...AGENT_LOG[0], detail: `Scripted walkthrough (${aiRun.note}). Enable on-device AI for a live cross-check.` }, ...AGENT_LOG.slice(1)];
    if (demoLoaded && aiRun.status === "running") base = [...AGENT_LOG, { kind: "info", text: `On-device AI (${ai.model ?? "model"}) is re-reading all ${docs.filter((d) => d.origin === "demo").length} documents as a cross-check…`, detail: "It must cite a source line for every fact; anything it can't support is discarded" }];
    if (demoLoaded && aiRun.status === "done" && aiRun.steps) {
      base = [
        ...AGENT_LOG,
        { kind: "info", text: `AI cross-check · ${aiRun.model}${aiRun.note ? ` · ${aiRun.note}` : ""}`, detail: `${aiRun.steps.length} cited observations kept; steps quoting amounts not on the cited line were discarded` },
        ...aiRun.steps.map((st) => ({ ...st, text: `AI: ${st.text}` })),
      ];
    }
    const uploads: LogEntry[] = docs
      .filter((d) => d.origin === "upload")
      .flatMap((d): LogEntry[] => {
        if (d.readStatus === "reading") return [{ kind: "read", text: `Reading ${d.fileName}…`, detail: d.kind === "image" ? "Running OCR in your browser" : "Extracting the PDF text layer", sources: [{ docId: d.id }] }];
        if (d.readStatus === "failed" || !d.extraction) return [{ kind: "flag", text: `Couldn't read ${d.fileName}`, detail: "Queued for executor review — add its figures manually on the Documents tab", sources: [{ docId: d.id }] }];
        const x = d.extraction;
        const out: LogEntry[] = [
          {
            kind: "read",
            text: `Parsing ${d.fileName} (${d.readMethod === "ocr" ? "OCR" : "PDF text layer"})`,
            detail: `${x.lineCount} lines · ${x.docType}${x.institution ? ` · issuer: ${x.institution}` : ""}${x.references.length ? ` · ${x.references.join(" · ")}` : ""}${x.nameMatch ? ` · name match ✓` : ""}`,
            sources: [{ docId: d.id }],
          },
        ];
        if (x.nameMatch === false) out.push({ kind: "flag", text: `No mention of “${estate.name.split(" ").pop()}” in ${d.fileName}`, detail: "Check this document belongs to the deceased before relying on it", sources: [{ docId: d.id }] });
        x.findings.forEach((f, i) => {
          const source = { docId: d.id, snippetId: `line-${f.line}` };
          const val = f.value === null ? "value pending" : gbp(f.value, 2);
          if (f.kind === "liability") out.push({ kind: "info", text: `Liability found: ${f.institution} — ${f.label} (${val})`, detail: f.detail, sources: [source] });
          else
            out.push({
              kind: f.kind === "lead" ? "flag" : "match",
              text: `${f.kind === "lead" ? "Lead" : "Asset found"}: ${f.institution} — ${f.label} (${val})`,
              detail: f.detail,
              sources: [source],
              reveals: `${d.id}-f${i}`,
            });
        });
        if (!x.findings.length) out.push({ kind: "info", text: `No assets or bills recognised in ${d.fileName}`, detail: "Stored for executor review", sources: [{ docId: d.id }] });
        return out;
      });
    const qa: LogEntry[] = [];
    if (isDemo) manualGifts.forEach((g) => qa.push(giftEntry(g, estate.dateOfDeath)));
    for (const q of questions) {
      const a = answers[q];
      if (q === "funeral")
        qa.push(a === undefined ? { kind: "ask", text: "No funeral invoice found — asking executor what the funeral cost", detail: "Reasonable funeral costs are deductible for IHT, and many executors forget to claim them" } : { kind: "info", text: `Executor: funeral cost ${gbp(answers.funeral ?? 0)} → deducted as a liability` });
      if (q === "bills")
        qa.push(a === undefined ? { kind: "ask", text: "Asking executor about final bills: council tax, utilities, care fees, other debts", detail: "Debts owed at the date of death reduce the estate" } : { kind: "info", text: `Executor: final bills and debts ${gbp(billsTotal(answers.bills), 2)} → deducted` });
      if (q === "otherGifts")
        qa.push(
          a === undefined
            ? { kind: "ask", text: demoLoaded ? "Only one gift found (Barclays history) — asking executor about any other gifts in the last 7 years" : "Asking executor about any other gifts in the last 7 years", detail: "Gifts from other accounts, in cash or of property won't appear in these documents" }
            : { kind: "info", text: answers.otherGifts === "none" ? "Executor confirmed no other gifts in the last 7 years" : "Executor added further gifts — included above" },
        );
      if (q === "will")
        qa.push(
          a === undefined
            ? { kind: "ask", text: "Asking executor whether there's a will, and who inherits the home", detail: "The £175,000 residence nil-rate band only applies if the home passes to children or grandchildren" }
            : { kind: "info", text: `Executor: ${WILL_LABEL[answers.will!]}`, detail: passesToDescendantsFor(answers.will!) ? "→ residence nil-rate band available" : "→ residence nil-rate band not available" },
        );
      if (q === "lateSpouse")
        qa.push(
          a === undefined
            ? { kind: "ask", text: `${estate.firstName} was widowed — asking whether the late spouse's allowances were unused`, detail: "Unused NRB (up to £325,000, IHT402) and RNRB (up to £175,000, IHT436) can transfer and may remove the tax bill entirely" }
            : { kind: "info", text: `Executor: late spouse — ${LATE_SPOUSE_LABEL[answers.lateSpouse!]}`, detail: answers.lateSpouse === "all" ? "→ claiming 100% transferred NRB (£325,000) and RNRB (£175,000)" : answers.lateSpouse === "partial" ? "→ enter the transferred percentages on the IHT Engine tab" : "→ no transferred allowances claimed" },
        );
      if (q === "valuation")
        qa.push(
          a === undefined
            ? { kind: "ask", text: `Asking executor where the ${gbp(inputs.residenceValue)} house valuation came from`, detail: "HMRC expects the open-market value at the date of death and can challenge estimates" }
            : {
                kind: answers.valuation === "estimate" ? "flag" : "info",
                text: `Executor: valuation basis — ${VALUATION_LABEL[answers.valuation!]}`,
                detail: answers.valuation === "estimate" ? "HMRC may challenge an estimate → get a RICS valuation or 2–3 agent appraisals before filing" : answers.valuation === "agent" ? "Acceptable if it reflects open-market value at the date of death; keep the appraisals" : "Strongest evidence of open-market value",
              },
        );
    }
    const pending = assets.filter((a) => a.value === null && !(a.category === "pension" && estate.dateOfDeath < IHT.PENSION_INCLUSION_DATE)).length;
    const done: LogEntry = {
      kind: "done",
      text: `Investigation complete — ${plural(assets.length, "asset")}, ${plural(gifts.length, "gift")}, ${plural(liabilities.length, "liability", "liabilities")}${totalLiabilities ? ` (${gbp(totalLiabilities)})` : ""}. ${plural(pending, "value")} pending institution replies${openQs.length ? ` · ${plural(openQs.length, "question")} for you below` : ""}.`,
    };
    return [...base, ...uploads, ...qa, done];
  }, [caseOpen, isDemo, demoLoaded, estate, assets, gifts, docs, manualGifts, questions, answers, inputs.residenceValue, liabilities.length, totalLiabilities, openQs.length, aiRun, ai.model]);

  const revealed = useMemo(() => {
    const s = new Set<string>();
    log.slice(0, logIndex).forEach((e) => [e.reveals ?? []].flat().forEach((r) => s.add(r)));
    return s;
  }, [log, logIndex]);

  const tax: TaxResult = useMemo(
    () =>
      calculateIHT({
        dateOfDeath: estate.dateOfDeath,
        assets: assets.map(({ id, label, category, value }) => ({ id, label, category, value })),
        liabilities: totalLiabilities,
        residence: { value: inputs.residenceValue, passesToDirectDescendants: inputs.passesToDescendants },
        transferredNrb: inputs.maritalStatus === "widowed" ? inputs.transferredNrb : 0,
        transferredRnrb: inputs.maritalStatus === "widowed" ? inputs.transferredRnrb : 0,
        toSpouse: inputs.maritalStatus === "married" ? (inputs.spouseAll ? Infinity : inputs.toSpouse) : 0,
        toCharity: inputs.toCharity,
        gifts: gifts.map(({ id, recipient, date, value, exemption }) => ({ id, recipient, date, value, exemption })),
      }),
    [assets, gifts, inputs, totalLiabilities, estate.dateOfDeath],
  );

  useEffect(() => {
    setEngineRuns((r) => ({ count: r.count + 1, at: nowTime() }));
  }, [tax]);

  const letters: LetterSpec[] = useMemo(() => {
    const extraAssets = isDemo ? assets.filter((a) => !DEMO_ASSETS.some((d) => d.id === a.id)) : assets;
    return [...(demoLoaded ? buildLetters(todayLong()) : []), ...(caseOpen ? buildCustomLetters(estate, extraAssets, todayLong()) : [])].map((l) => (letterBodies[l.id] ? { ...l, body: [...l.body.slice(0, 2), ...letterBodies[l.id]] } : l));
  }, [isDemo, demoLoaded, caseOpen, estate, assets, letterBodies]);
  const letterStatus = useMemo<Record<string, LetterStatus>>(() => Object.fromEntries(letters.map((l) => [l.id, letterOverrides[l.id] ?? "ready"])), [letters, letterOverrides]);

  const pushToast = useCallback((text: string) => {
    const id = ++toastId.current;
    setToasts((t) => [...t, { id, text }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 6000);
  }, []);

  const addActivity = useCallback((text: string) => setActivity((a) => [{ time: nowTime(), text }, ...a]), []);

  const loadDemo = useCallback(() => {
    setDocs((d) => [...DEMO_DOCUMENTS, ...d.filter((x) => x.origin === "upload")]);
    setOverrides({});
    setInputs(profileInputs);
    addActivity("Margaret Hale case opened — 4 documents uploaded");
  }, [addActivity, profileInputs]);

  const addUploads = useCallback(
    (files: File[]) => {
      const accepted = files.filter((f) => f.type === "application/pdf" || f.type.startsWith("image/"));
      const created = accepted.map((f) => ({
        file: f,
        doc: {
          id: uid("upload"),
          fileName: f.name,
          kind: (f.type === "application/pdf" ? "pdf" : "image") as "pdf" | "image",
          size: f.size > 1_000_000 ? `${(f.size / 1_000_000).toFixed(1)} MB` : `${Math.max(1, Math.round(f.size / 1000))} KB`,
          origin: "upload" as const,
          description: "Uploaded by executor",
          objectUrl: URL.createObjectURL(f),
          readStatus: "reading" as const,
        },
      }));
      setDocs((d) => [...d, ...created.map((c) => c.doc)]);
      created.forEach(({ file, doc }) => {
        readDocument(file)
          .then(async ({ lines, method }) => {
            const textLines = lines.map((l) => l.replace(/\s+/g, " ").trim()).filter(Boolean);
            let extraction = extractFromText(textLines, { deceasedName: baseEstate.name });
            if (aiRef.current.enabled) {
              try {
                const x = await aiClient.extract(aiRef.current.mode, { lines: textLines, fileName: doc.fileName, deceasedName: baseEstate.name });
                if (x && (x.findings.length || !extraction.findings.length)) extraction = x;
              } catch {
                /* fall back to deterministic rules */
              }
            }
            setDocs((ds) => ds.map((x) => (x.id === doc.id ? { ...x, readStatus: "done", readMethod: method, textLines, extraction } : x)));
            const n = extraction.findings.length;
            addActivity(`${doc.fileName} read — ${n ? plural(n, "finding") : "nothing recognised"}`);
          })
          .catch((e) => {
            console.warn(e);
            setDocs((ds) => ds.map((x) => (x.id === doc.id ? { ...x, readStatus: "failed" } : x)));
          });
      });
      if (accepted.length) addActivity(`${plural(accepted.length, "document")} uploaded`);
      return accepted.length;
    },
    [addActivity, baseEstate.name],
  );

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
        { id: uid("asset"), institution: n.institution, label: n.label, category: n.category, value: n.value, status, note: doc ? `Evidence: ${doc.fileName}` : "Executor-entered", source: doc ? { docId: doc.id } : "executor" },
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

  const setAnswer = useCallback(
    <K extends QuestionId>(q: K, value: ExecutorAnswers[K]) => {
      setAnswers((a) => ({ ...a, [q]: value }));
      if (q === "will" && value) setInputs((i) => ({ ...i, passesToDescendants: passesToDescendantsFor(value as NonNullable<ExecutorAnswers["will"]>) }));
      if (q === "lateSpouse" && value === "all") setInputs((i) => ({ ...i, transferredNrb: IHT.NIL_RATE_BAND, transferredRnrb: IHT.RESIDENCE_NIL_RATE_BAND }));
      if (q === "lateSpouse" && value === "none") setInputs((i) => ({ ...i, transferredNrb: 0, transferredRnrb: 0 }));
      addActivity("Executor answered an agent question");
    },
    [addActivity],
  );
  const clearAnswer = useCallback((q: QuestionId) => setAnswers((a) => ({ ...a, [q]: undefined })), []);
  const toggleAdviceFlag = useCallback((f: NonNullable<ExecutorAnswers["flags"]>[number]) => setAnswers((a) => ({ ...a, flags: a.flags?.includes(f) ? a.flags.filter((x) => x !== f) : [...(a.flags ?? []), f] })), []);

  const canInvestigate = isDemo ? docs.length > 0 : docs.length > 0 || assets.length > 0 || gifts.length > 0;

  const startAiInvestigation = useCallback(
    (demoDocs: EstateDocument[]) => {
      const cached = cachedInvestigation as { steps?: (Omit<LogEntry, "sources"> & { sources: { docId: string; line: number }[] })[]; model?: string; at?: string };
      const mapSteps = (steps: NonNullable<typeof cached.steps>): LogEntry[] =>
        steps.map((st) => ({
          kind: st.kind,
          text: st.text,
          detail: st.detail,
          sources: st.sources.map((s) => {
            const d = demoDocs.find((x) => x.id === s.docId);
            const snip = d ? docLines(d).snippets[s.line] : undefined;
            return { docId: s.docId, snippetId: snip };
          }),
        }));
      const fallbackToCache = (why: string) => {
        if (cached.steps?.length) setAiRun({ status: "done", steps: mapSteps(cached.steps), model: cached.model, note: `cached run (${why})` });
        else setAiRun({ status: "failed", note: why });
      };
      if (!aiRef.current.enabled) return fallbackToCache("on-device AI not enabled");
      setAiRun({ status: "running" });
      aiClient
        .investigate(aiRef.current.mode, { deceased: { name: baseEstate.name, dateOfDeath: baseEstate.dateOfDeath }, documents: demoDocs.map((d) => ({ docId: d.id, fileName: d.fileName, lines: docLines(d).lines })) })
        .then((d) => (d.steps?.length ? setAiRun({ status: "done", steps: mapSteps(d.steps), model: d.model, note: d.cached ? "cached on server" : undefined }) : fallbackToCache("AI returned no verifiable steps")))
        .catch((e) => fallbackToCache(String(e?.message ?? e).slice(0, 80)));
    },
    [baseEstate.name, baseEstate.dateOfDeath],
  );

  const runInvestigation = useCallback(() => {
    setLogIndex(0);
    setPhase("running");
    setTab("investigation");
    const demoDocs = docs.filter((d) => d.origin === "demo");
    if (isDemo && demoDocs.length) startAiInvestigation(demoDocs);
  }, [isDemo, docs, startAiInvestigation]);

  const loadDemoAndRun = useCallback(() => {
    loadDemo();
    setLogIndex(0);
    setPhase("running");
    setTab("investigation");
    startAiInvestigation(DEMO_DOCUMENTS);
  }, [loadDemo, startAiInvestigation]);

  const stillReading = docs.some((d) => d.readStatus === "reading");
  const prevLen = useRef(0);
  useEffect(() => {
    const prev = prevLen.current;
    prevLen.current = log.length;
    if (phase === "done") {
      if (log.length > prev && prev > 0) {
        setLogIndex(prev - 1);
        setPhase("running");
      } else if (logIndex !== log.length) setLogIndex(log.length);
      return;
    }
    if (phase !== "running") return;
    if (logIndex >= log.length) {
      if (stillReading) return;
      setPhase("done");
      addActivity("Agent investigation complete — assets, pensions, gifts and questions identified");
      return;
    }
    const t = setTimeout(() => setLogIndex((i) => i + 1), logIndex === 0 ? 500 : 900);
    return () => clearTimeout(t);
  }, [phase, logIndex, log.length, addActivity, stillReading]);

  const skipAnimation = useCallback(() => setLogIndex(log.length), [log.length]);

  const sendAllLetters = useCallback(() => {
    const ready = letters.filter((l) => letterStatus[l.id] === "ready");
    setLetterOverrides((s) => ({ ...s, ...Object.fromEntries(ready.map((l) => [l.id, "awaiting" as LetterStatus])) }));
    addActivity(`${plural(ready.length, "notification letter")} sent by the Legacy AI agent`);
    pushToast(`${plural(ready.length, "letter")} sent — replies will arrive at the estate inbox`);
  }, [letters, letterStatus, addActivity, pushToast]);

  const flash = useCallback((id: string) => {
    setFlashAsset(id);
    setTimeout(() => setFlashAsset(null), 4000);
  }, []);

  const applyValue = useCallback(
    (assetId: string, value: number, patch: Partial<EstateAsset>, institution: string) => {
      setOverrides((o) => ({ ...o, [assetId]: { ...o[assetId], ...patch, value, status: "verified" } }));
      setLetterOverrides((s) => ({ ...s, [assetId]: "verified" }));
      flash(assetId);
      addActivity(`${institution} confirmed ${gbp(value)}`);
      pushToast(`Balance sheet updated (${gbp(value)}) · Tax engine re-run`);
    },
    [flash, addActivity, pushToast],
  );

  const ingestEmail = useCallback(
    async (email: InboundEmail, real: boolean) => {
      const candidates = letters.map((l) => ({ id: l.assetId ?? l.id, institution: l.institution }));
      let p = parseReply(email, candidates);
      let viaAi = false;
      if (aiRef.current.enabled && (real || !p.candidateId || p.amount === null)) {
        try {
          const d = await aiClient.reply(aiRef.current.mode, { from: email.from, subject: email.subject, text: email.text, candidates });
          if (d && (d.confidence !== "low" || (!p.candidateId && d.candidateId))) {
            p = { ...d, candidateId: d.candidateId ?? p.candidateId, institution: d.institution ?? p.institution };
            viaAi = true;
          }
        } catch {
          /* keep rules result */
        }
      }
      const asset = p.candidateId ? assets.find((a) => a.id === p.candidateId) : undefined;
      const matched = !!asset && p.amount !== null;
      const inEstate = p.inTrust !== true;
      const typeLabel = p.productType === "life_policy" ? "life policy" : p.productType === "pension" ? "pension" : null;
      const facts = `${p.institution}${typeLabel ? ` · ${typeLabel}` : ""}${p.reference ? ` ${p.reference}` : ""} · ${gbp(p.amount ?? 0, 2)}${p.inTrust === false ? " · not in trust → payable to estate" : p.inTrust ? " · written in trust → outside the estate" : ""}`;
      // Pasted and real emails are never applied automatically: the executor confirms on the review card.
      const review = real;
      const summary = review
        ? matched && p.confidence !== "low"
          ? `${viaAi ? "Extracted by AI" : "Read by rules"}: ${facts} · waiting for executor to confirm`
          : p.institution
            ? `Matched ${p.institution}, but couldn't confirm a value — please check`
            : "Couldn't match this reply to an institution — please check"
        : matched
          ? `Extracted: ${facts}`
          : p.institution
            ? `Matched ${p.institution}, but no amount found → flagged for executor review`
            : "Couldn't match this email to an institution → flagged for executor review";
      const id = email.id;
      setInbox((m) =>
        m.some((x) => x.id === id)
          ? m
          : [
              {
                id, from: email.from, to: email.to, subject: email.subject, body: email.text.split(/\n{2,}/), receivedAt: email.receivedAt,
                stage: "arriving", institution: p.institution ?? "Unknown", summary,
                delta: !review && matched && inEstate ? p.amount! : 0,
                previous: asset?.value ?? null,
                matched: !review && matched, real,
                evidence: p.evidenceQuote ?? undefined,
                review: review ? { parsed: p, viaAi } : undefined,
              },
              ...m,
            ],
      );
      setTimeout(() => setInbox((m) => m.map((e) => (e.id === id ? { ...e, stage: "parsing" } : e))), review ? 300 : 900);
      setTimeout(() => {
        setInbox((m) => m.map((e) => (e.id === id ? { ...e, stage: review ? "review" : "processed" } : e)));
        if (review || !matched || !asset) return;
        const r = replyPatch(asset, p, real ? "email" : "simulated email");
        applyValue(asset.id, r.value, r.patch, p.institution!);
      }, review ? 900 : 2600);
    },
    [letters, assets, applyValue],
  );

  const confirmReply = useCallback(
    (id: string, assetId: string, value: number) => {
      const e = inbox.find((x) => x.id === id);
      const asset = assets.find((a) => a.id === assetId);
      if (!e?.review || !asset || !Number.isFinite(value) || value < 0) return;
      const institution = asset.institution.split(" / ")[0];
      const r = replyPatch(asset, { ...e.review.parsed, amount: value, institution }, e.id.startsWith("paste-") ? "pasted reply" : "email");
      applyValue(asset.id, r.value, r.patch, institution);
      setInbox((m) =>
        m.map((x) =>
          x.id === id
            ? { ...x, stage: "processed", matched: true, delta: r.value, previous: asset.value, institution, review: undefined, summary: `Confirmed by executor: ${asset.label} · ${gbp(value, 2)}${x.evidence ? ` — “${x.evidence}”` : ""}` }
            : x,
        ),
      );
    },
    [inbox, assets, applyValue],
  );

  const dismissReply = useCallback((id: string) => {
    setInbox((m) => m.map((x) => (x.id === id ? { ...x, stage: "processed", matched: false, review: undefined, summary: "Dismissed by executor — nothing applied" } : x)));
  }, []);

  const simulateReply = useCallback(
    (which: "aviva" | "sw") => {
      const r = which === "aviva" ? AVIVA_REPLY : SW_REPLY;
      if (which === "aviva" || which === "sw") setLetterOverrides((s) => ({ ...s, [which]: s[which] === "verified" ? "verified" : "awaiting" }));
      ingestEmail({ id: uid("sim"), from: r.from, to: estate.email, subject: r.subject, text: r.body.join("\n\n"), receivedAt: nowTime() }, false);
    },
    [ingestEmail, estate.email],
  );

  const recordReply = useCallback(
    (assetId: string, value: number) => {
      const asset = assets.find((a) => a.id === assetId);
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
          matched: true,
          real: false,
        },
        ...m,
      ]);
      applyValue(assetId, value, { note: "Value confirmed by institution reply (logged by executor)" }, asset.institution);
    },
    [assets, estate.email, estate.name, applyValue],
  );

  const seen = useRef(new Set<string>());
  const ingestRef = useRef(ingestEmail);
  useEffect(() => {
    ingestRef.current = ingestEmail;
  }, [ingestEmail]);
  useEffect(() => {
    if (!inboundAddress || phase === "idle") return;
    const poll = () =>
      fetch(`/api/inbound?estate=${encodeURIComponent(slug)}`)
        .then((r) => (r.ok ? r.json() : { messages: [] }))
        .then(({ messages }: { messages: InboundEmail[] }) =>
          messages.forEach((m) => {
            if (seen.current.has(m.id)) return;
            seen.current.add(m.id);
            ingestRef.current(m, true);
          }),
        )
        .catch(() => {});
    poll();
    const t = setInterval(poll, 4000);
    return () => clearInterval(t);
  }, [inboundAddress, phase, slug]);

  const redraftLetter = useCallback(
    async (letterId: string) => {
      const l = letters.find((x) => x.id === letterId);
      const asset = assets.find((a) => a.id === l?.assetId);
      if (!l) return false;
      let body: string[] | null = null;
      try {
        body = await aiClient.letter(aiRef.current.mode, {
          asset: asset ? { institution: asset.institution, label: asset.label, category: asset.category, value: asset.value } : { institution: l.institution, label: l.reference },
          reference: l.reference,
          estate: { name: estate.name, dateOfDeath: estate.dateOfDeath, executor: estate.executor },
          currentRequest: l.body.slice(2),
        });
      } catch {
        return false;
      }
      if (!body?.length) return false;
      setLetterBodies((b) => ({ ...b, [letterId]: body }));
      addActivity(`Letter to ${l.institution} redrafted with AI`);
      return true;
    },
    [letters, assets, estate, addActivity],
  );

  const taxInput = useMemo(
    () => ({
      dateOfDeath: estate.dateOfDeath,
      assets: assets.map(({ id, label, category, value }) => ({ id, label, category, value })),
      liabilities: totalLiabilities,
      residence: { value: inputs.residenceValue, passesToDirectDescendants: inputs.passesToDescendants },
      transferredNrb: inputs.maritalStatus === "widowed" ? inputs.transferredNrb : 0,
      transferredRnrb: inputs.maritalStatus === "widowed" ? inputs.transferredRnrb : 0,
      toSpouse: inputs.maritalStatus === "married" ? (inputs.spouseAll ? 1e12 : inputs.toSpouse) : 0,
      toCharity: inputs.toCharity,
      gifts: gifts.map(({ id, recipient, date, value, exemption }) => ({ id, recipient, date, value, exemption })),
    }),
    [estate.dateOfDeath, assets, totalLiabilities, inputs, gifts],
  );

  const reset = useCallback(() => {
    docs.forEach((d) => d.objectUrl && URL.revokeObjectURL(d.objectUrl));
    setDocs([]);
    setPhase("idle");
    setLogIndex(0);
    prevLen.current = 0;
    setTab("documents");
    setOverrides({});
    setLetterOverrides({});
    setInbox([]);
    setActivity([]);
    setView("executor");
    setCompareChatbot(false);
    setLetterBodies({});
    setAiRun({ status: "idle" });
    if (isDemo) {
      setInputs(profileInputs);
      setAnswers({});
      setManualGifts([]);
    }
  }, [docs, isDemo, profileInputs]);

  return {
    estate, isDemo, docs, inputs, setInputs, phase, log, logIndex, revealed, tab, setTab, assets, gifts, tax, letters, letterStatus,
    inbox, view, setView, drawer, setDrawer, activity, toasts, flashAsset, engineRuns, compareChatbot, setCompareChatbot,
    demoLoaded, caseOpen, canInvestigate, loadDemo, loadDemoAndRun, addUploads, removeDoc, addAsset, removeAsset, addGift, removeGift,
    manualAssets, manualGifts, runInvestigation, skipAnimation, sendAllLetters, simulateReply, recordReply, reset, pushToast,
    liabilities, totalLiabilities, answers, setAnswer, clearAnswer, toggleAdviceFlag, questions, openQs, ai, redraftLetter, taxInput, aiRun, ingestEmail, confirmReply, dismissReply, local, enableLocalAi: loadLocalModel,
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
