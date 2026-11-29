# Settle — AI estate executor for UK probate & inheritance tax

Settle reads an estate's paperwork, connects clues across documents to find hidden assets, builds a cited balance sheet, runs a **deterministic UK Inheritance Tax rules engine**, and drafts the letters an executor needs to send — with a dedicated inbound email per estate so institution replies update the estate automatically.

Built for a live hackathon demo: all state is in-memory, no database or API keys required.

## Getting in

- **Continue as guest:** one click from the sign-in screen opens the Margaret Hale demo case.
- **Create account:** sign up, then fill in the estate details: the person who died, date of death, home, executor and beneficiaries. On the Documents tab, add known assets (leave the value blank if unknown), lifetime gifts and documents, then run the agent. Letters are generated for each institution. **Log reply** records a confirmed value and re-runs the tax engine.
- Accounts, estate details and entered assets are stored in the browser's `localStorage` (no database, demo only). Uploaded files stay in memory.
- A carousel explains the workflow on first visit. Reopen it any time with **How it works**.
- Tabs unlock step by step. Clicking a locked tab explains what to do next and offers a one-click shortcut.

## Demo script (≈3 minutes)

0. On the sign-in screen click **Continue as guest**.
1. **Documents** — click **Load Margaret Hale Demo Case (4 Files)**. Click any file to preview it. (Real PDF/image drag-and-drop also works.)
2. **Run Agent Investigation** — the live log parses each file and cross-matches:
   - £42/mo Barclays DD ↔ Aviva letter → active life policy (value pending)
   - £180/mo Scottish Widows DD with no paperwork → undeclared personal pension
   - Midlands Engineering payslip deduction → workplace pension + Pension Tracing Service task
   - £5,000 to D Hale (12 Mar 2023) → Potentially Exempt Transfer
3. **Balance Sheet** — every line has a `[Source]` badge that opens the exact highlighted snippet.
4. **IHT Engine** — transparent breakdown: £5,000 gift → £0 chargeable (annual exemption + carry-forward), NRB + RNRB → **£0 IHT**. Toggle the £325,000 transferred spouse NRB to show the excepted-estate threshold doubling. Open **Compare vs. Generic Chatbot**.
5. **Action Centre** — Barclays “close now, no probate needed” banner, 5 ready-to-send letters (Reply-To the estate inbox). Click **Send all 5**, then **Simulate Aviva Email Reply** → email arrives, balance sheet +£31,400, tax engine re-runs, Aviva → *Verified*.
6. Toggle **Beneficiary view** for the read-only family status page.

The ↺ button in the header resets the demo.

## Tax engine

`lib/taxEngine.ts` is a pure TypeScript function (`calculateIHT`) — no LLM arithmetic. It implements:

| Rule | Implementation |
| --- | --- |
| Nil-Rate Band | £325,000 + transferable spouse NRB (capped at £325,000) |
| Residence Nil-Rate Band | Up to £175,000 (capped at home value) if passing to direct descendants; tapered £1 per £2 over £2m |
| Annual gift exemption | £3,000 per tax year (6 April) + one-year carry-forward, current year used first |
| 7-year rule & taper relief | Gifts < 7 years use the NRB chronologically; tax on excess at 40% × 100/80/60/40/20% for <3/3–4/4–5/5–6/6–7 years |
| Excepted estate check | Gross estate + chargeable gifts ≤ £325,000 (≤ £650,000 with 100% transferred NRB); gifts ≤ £250,000. RNRB does not count toward this threshold |
| Pensions (April 2027 rule) | Unused pension funds excluded for deaths before 6 April 2027, included from that date |
| Rate | 40% on the chargeable excess |

Margaret Hale's default case: gross estate £450,450 → **£0 IHT** (NRB £325k + RNRB £175k), but **not** an excepted estate because £450,450 exceeds the £325k threshold, so a full IHT400 is needed. With the £325k transferred NRB the threshold becomes £650k and the estate is excepted.

Run the unit tests:

```bash
npm test
```

## Tech

Next.js 15 (App Router) · TypeScript · Tailwind CSS v4 · Lucide icons · Vitest.

```bash
npm install
npm run dev     # http://localhost:3000
npm run build   # production build
```

## Project layout

```
app/                    Next.js entry (page.tsx renders the client app)
components/store.tsx    In-memory state, agent log animation, reply simulator
components/AuthScreen.tsx, EstateSetup.tsx, Onboarding.tsx   Sign-in / guest, estate setup form, how-it-works carousel
lib/estate.ts, lib/session.ts   Estate profile, generic letters, localStorage accounts
components/stages/      Documents, Agent Log, Balance Sheet, IHT Engine, Action Centre
components/             Document drawer, beneficiary view, shared UI
lib/taxEngine.ts        Deterministic IHT rules engine
lib/taxEngine.test.ts   Unit tests
lib/demoData.ts         Margaret Hale demo documents, assets, agent log, letters
```

> Demo only — not legal or tax advice. Institution addresses in generated letters are illustrative; verify before sending.
