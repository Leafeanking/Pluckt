# Pluckt — Testing Contract & Definition of Done

This document defines the automated **Contract & Definition of Done (DoD)** for **Pluckt**. Every requirement in [`docs/SPEC.md`](./SPEC.md), [`docs/ARCHITECTURE.md`](./ARCHITECTURE.md), and Chrome Manifest V3 safety rules is encoded as executable tests under [`tests/`](../tests).

## Definition of Done

The extension implementation is considered **Done** when all three commands exit with code `0`:

1. `npm run typecheck` — Strict TypeScript verification (`tsc --noEmit`) passes with 0 diagnostics.
2. `npm test` — All **12 Vitest contract suites** pass 100% green.
3. `npm run build` — Produces a valid unpacked Manifest V3 build inside `dist/`.

---

## Contract Test Matrix

| Suite | Spec / Architecture Coverage | Key Guarantees Verified |
|---|---|---|
| [`tests/harness/chrome-mock.self.test.ts`](../tests/harness/chrome-mock.self.test.ts) | Test Harness Integrity | Verifies stateful `chrome.storage.local` cloning & `onChanged`, `sidePanel.setPanelBehavior` guard, `chrome.windows.query` absence, `executeScript` URL restrictions, and `LanguageModel` session leak tracking. |
| [`tests/contract/hygiene.contract.test.ts`](../tests/contract/hygiene.contract.test.ts) | MV3 Static Safety & Hygiene | Enforces zero `eval()`/`new Function()`, zero banned MV3 APIs (`chrome.windows.query`, `openPanelOnActionIconClick`, `self.ai.languageModel`, `aiLanguageModelOriginTrial`), and clean project terminology. |
| [`tests/contract/manifest-mv3.contract.test.ts`](../tests/contract/manifest-mv3.contract.test.ts) | MV3 Packaging & Store Readiness | Validates `public/manifest.json` MV3 structure, required permissions (`storage`, `unlimitedStorage`, `sidePanel`, `tabs`, `scripting`, `contextMenus`, `alarms`, `<all_urls>`), real PNG icon dimensions (`16×16`, `48×48`, `128×128`), inline-script-free HTML, and `CHROMEWEBSTORE.md` permission justifications. |
| [`tests/unit/url.contract.test.ts`](../tests/unit/url.contract.test.ts) | `SPEC.md` §5.1, §5.2 | Tests `isScrapableWebUrl`, tracking-param stripping (`utm_*`, `fbclid`, `trk`, etc.), preservation of job ID params (`gh_jid`, `jk`, `currentJobId`, `jobId`, `reqId`, `id`), canonical duplicate normalization, and platform `detectSourceMethod`. |
| [`tests/unit/week.contract.test.ts`](../tests/unit/week.contract.test.ts) | `SPEC.md` §3 | Tests local-timezone ISO date parsing/formatting, Sunday–Saturday and Monday–Sunday week bounds across month/year/leap boundaries, `formatWeekLabel`, `getCurrentWeekProgress`, and `groupApplicationsByWeek` sorting. |
| [`tests/unit/storage.contract.test.ts`](../tests/unit/storage.contract.test.ts) | `ARCHITECTURE.md` §4, `SPEC.md` §2 & §6.3 | Tests `chrome.storage.local` repository CRUD, UUID v4 generation, URL duplicate detection, `weeklyGoal` clamping (`1..50`), `schemaVersion: 1` JSON backup export, `merge`/`replace` import, and corruption rollback safety. |
| [`tests/unit/csv.contract.test.ts`](../tests/unit/csv.contract.test.ts) | `SPEC.md` §6.1, §6.2 | Tests range presets (`this_week`, `last_week`, `last_4_weeks`, `custom`, `all`), UTF-8 BOM (`\uFEFF`), strict RFC-4180 round-trip parsing, formula-injection neutralization, `'summary'`/`'full'`/`'none'` description modes, and filename formatting. |
| [`tests/unit/scraper-deterministic.contract.test.ts`](../tests/unit/scraper-deterministic.contract.test.ts) | `ARCHITECTURE.md` §3 (Tier 1) | Tests `extractJobFromPage` via isolated `.toString()` evaluation in JSDOM (proving zero external closures for `chrome.scripting.executeScript`) across JSON-LD, LinkedIn, Greenhouse, Lever, Workday, unstructured startup pages, and ambiguous low-confidence pages. |
| [`tests/unit/scraper-ai.contract.test.ts`](../tests/unit/scraper-ai.contract.test.ts) | `ARCHITECTURE.md` §3 (Tier 2), MV3 Rule 10 | Tests Chrome Built-in `LanguageModel` availability guards, `responseConstraint` schema prompting, download progress reporting, conservative merge vs `forceOverride`, malformed output recovery, and zero leaked AI sessions (`destroy()`). |
| [`tests/unit/service-worker.contract.test.ts`](../tests/unit/service-worker.contract.test.ts) | `ARCHITECTURE.md` §2.3, MV3 Rules 2, 7, 11 | Tests ephemeral badge updates (`#2563EB` below goal, `#16A34A` goal met), `onInstalled` context menu + `week-rollover` alarm setup, `storage.onChanged` reactivity, and Side Panel opening on context menu click. |
| [`tests/ui/popup.contract.test.tsx`](../tests/ui/popup.contract.test.tsx) | `SPEC.md` §4.1 | Tests Toolbar Popup header/quota bar, `chrome.sidePanel.open`, State A auto-scrape + collapsible secondary fields + 1-click log, Built-in AI refinement, State B duplicate detection & update flow, and State C restricted `chrome://` manual mode. |
| [`tests/ui/sidepanel.contract.test.tsx`](../tests/ui/sidepanel.contract.test.tsx) | `SPEC.md` §4.2, §6 | Tests Side Panel weekly grouping, live `chrome.storage.onChanged` updates, search & status filtering, week sort toggle, inline edit/delete, 1-click per-week CSV download, Export CSV modal, and Settings modal. |
