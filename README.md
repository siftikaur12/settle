# Legacy AI — AI estate executor for UK probate & inheritance tax

Legacy AI reads an estate's paperwork, connects clues across documents to find hidden assets, builds a cited balance sheet, runs a **deterministic UK Inheritance Tax rules engine**, and drafts the letters an executor needs to send — with a dedicated inbound email per estate so institution replies update the estate automatically.

Built for a live hackathon demo: all state is in-memory, no database or API keys required (the optional AI runs in the browser).

## Getting in

- **Continue as guest:** one click from the sign-in screen opens the Margaret Hale demo case.
- **Create account:** sign up, then fill in the estate details: the person who died, date of death, home, executor and beneficiaries. On the Documents tab, add known assets (leave the value blank if unknown), lifetime gifts and documents, then run the agent. Letters are generated for each institution. **Log reply** records a confirmed value and re-runs the tax engine.
- Accounts, estate details and entered assets are stored in the browser's `localStorage` (no database, demo only). Uploaded files stay in memory.
- A carousel explains the workflow on first visit. Reopen it any time with **How it works**.
- Tabs unlock step by step. Clicking a locked tab explains what to do next and offers a one-click shortcut.

## Demo script (≈4 minutes)

0. On the sign-in screen click **Continue as guest**.
1. **Documents** — click **Load Margaret Hale Demo Case (4 Files)**. Click any file to preview it.
2. **Run Agent Investigation** — the live log parses each file and cross-matches:
   - £42/mo Barclays DD ↔ Aviva letter → active life policy (value pending)
   - £180/mo Scottish Widows DD with no paperwork → **pension or life policy**: Scottish Widows sells both, so the letter asks for details of every policy held
   - Midlands Engineering payslip deduction → workplace pension + Pension Tracing Service task
   - £5,000 to D Hale (12 Mar 2023) → Potentially Exempt Transfer, 3 years 6 months before death (3 full years for taper)
   - **ASK** lines: the agent asks instead of assuming (funeral cost, final bills, other gifts, the will, the basis of the house valuation). Answer them in the card under the log (**Fill demo costs** enters a £4,750 funeral and £312.40 council tax).
3. **Try a new file** — drop `public/samples/Computershare_Dividend_Statement.pdf` (shares found → letter to the registrar) or `British_Gas_Final_Bill.jpg` (OCR → £148.62 liability) on the Documents tab. Both can also be downloaded from links on the upload box. Any PDF with a text layer, or any photo, is read in the browser (pdf.js / tesseract.js) by the deterministic rules in `lib/extract.ts`, and every finding cites the line it came from.
4. **Balance Sheet** — every line, including liabilities, has a `[Source]` badge that opens the exact highlighted snippet.
5. **IHT Engine** — £5,000 gift → £0 chargeable (annual exemption + carry-forward), NRB + RNRB → **£0 IHT** but not an excepted estate. Toggle the £325,000 transferred spouse NRB to show the excepted-estate threshold doubling.
6. **Action Centre** — Barclays “close now” banner (Barclays needs a grant above £50,000 across sole accounts — barclays.co.uk/bereavement, checked Nov 2026). **Send all**, then:
   - **Simulate Aviva Email Reply** → +£31,400, headroom falls to £18,150.
   - **Simulate Scottish Widows Reply** → it's a £40,000 life policy not written in trust → the estate now owes IHT (about £6,656 with the demo funeral and bills deducted), due by 31 March 2027.
7. **Smart actions** — Direct Payment Scheme (IHT423) to pay the tax from frozen accounts; NS&I (over £5,000) needs the grant while Barclays doesn't.
8. **Probate Pack** — draft IHT400 summary, schedule checklist (IHT402–IHT435), IHT403 gifts, IHT406 accounts and a pre-filled PA1P / PA1A probate application. **Print / save as PDF**.
9. **Accounts** — draft estate accounts, distribution by beneficiary share (after the will question) and an executor deadline timeline. **Ask Legacy AI** (bottom left) answers what-ifs using the tax engine.
10. Toggle **Beneficiary view** for the read-only family status page.

The ↺ button in the header resets the demo.

## AI (no API key: runs in the browser)

Click **Enable AI** in the header (or in Ask Legacy AI). Legacy AI downloads a small open model, Qwen2.5 Instruct, into the browser with [transformers.js](https://huggingface.co/docs/transformers.js) and runs it in a Web Worker. No server, no key, no cost.

- **WebGPU (desktop Chrome/Edge):** Qwen2.5-1.5B-Instruct (q4f16, about 1 GB).
- **No WebGPU:** Qwen2.5-0.5B-Instruct on CPU/WASM (q4, about 0.5 GB). It works, but it is slow and less accurate.
- The model is cached after the first load, so open the site on the stage laptop once beforehand.
- Small models are much weaker than hosted ones. For the demo case, the curated log stays the main story, and the on-device AI adds a cited "AI cross-check" underneath. Everything it says passes the same guards.

Optional: if a server key is set (`AI_API_KEY`, or `GEMINI_API_KEY` / `ANTHROPIC_API_KEY` / `OPENAI_API_KEY`), the same tasks (`lib/ai/tasks.ts`) run on the server via `lib/ai/llm.ts` instead. For any OpenAI-compatible API (e.g. a hackathon-provided endpoint), also set `AI_BASE_URL` (e.g. `https://host/v1`) and `AI_MODEL`.

| Feature | Server route (optional) | Guard |
|---|---|---|
| Investigation log for the demo case | `/api/ai/investigate` | Every step must cite a document line; steps quoting an amount not on the cited line are discarded. Shown as an "AI cross-check" after the curated log; 2-minute timeout on-device. The badge says SCRIPTED when AI is off. |
| Reading uploaded documents | `/api/ai/extract` | Values must appear on the cited line, otherwise left pending. Deterministic rules (`lib/extract.ts`) run first and remain the fallback. |
| Reading replies (email or pasted) | `/api/ai/reply` | Only used when the rules can't match; the amount must appear verbatim in the email. |
| Ask Legacy AI chat | `/api/ai/chat` | The model must call the `calculate_iht` tool (the deterministic engine) for every figure. |
| Letter redrafting | `/api/ai/letter` | Told never to invent references, addresses or amounts. |

The tax engine never uses AI.

## Presenter mode

Open `/?demo` to skip sign-in and the tour. A **Next** bar (or the N / → keys) walks the pitch: load the case → agent log → answer questions → balance sheet → £0 tax → send letters → Aviva reply → Scottish Widows reply → tax due → probate pack → accounts & timeline. Shift+P toggles it.

## Live estate inbox (real email)

Replies are parsed by deterministic rules in `lib/replyParser.ts` (institution, amount, life policy vs pension, in trust or not). Simulated replies use the same parser. To accept real email:

1. Create a free [Postmark](https://postmarkapp.com) server. Its **Default Inbound Stream** gives an address like `abc123@inbound.postmarkapp.com`.
2. In that stream's settings, set the webhook URL to `https://<your-host>/api/inbound` (append `?key=<secret>` and set `INBOUND_WEBHOOK_KEY=<secret>` to lock it down).
3. Start the app with `INBOUND_ADDRESS=abc123@inbound.postmarkapp.com npm start`.

Each estate then shows a real address such as `abc123+margaret.hale@inbound.postmarkapp.com`. Email it from any phone, e.g. “Midlands Engineering confirm the pension fund value is £12,500”, and the balance sheet and tax position update within seconds. Messages are held in server memory, so this needs a long-running server (`npm start` on a VM), not serverless.

Test without Postmark:

```bash
curl -X POST localhost:3000/api/inbound -H 'content-type: application/json' \
  -d '{"From":"judge@example.com","MailboxHash":"margaret.hale","Subject":"Aviva","TextBody":"Aviva confirm the policy payout is £31,400"}'
```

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
lib/extract.ts          Deterministic document extraction (institutions, balances, shares, bills)
lib/replyParser.ts      Deterministic institution-reply parser
lib/questions.ts        Executor questions (funeral, bills, gifts, will, valuation)
app/api/inbound         Inbound email webhook + polling endpoint
scripts/make_samples.py Generates the sample upload files
components/stages/      Documents, Agent Log, Balance Sheet, IHT Engine, Action Centre
components/             Document drawer, beneficiary view, shared UI
lib/taxEngine.ts        Deterministic IHT rules engine
lib/taxEngine.test.ts   Unit tests
lib/demoData.ts         Margaret Hale demo documents, assets, agent log, letters
```

> Demo only — not legal or tax advice. Institution addresses in generated letters are illustrative; verify before sending.
