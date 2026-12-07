# Architecture — Unemployment Job Application Tracker

## 1. System Overview

The **Unemployment Job Application Tracker** is a Manifest V3 (MV3) Chrome Extension built with **TypeScript**, **React**, and **Vite**. It runs 100% locally in the user's browser with zero backend servers, zero external API keys, and zero paid services.

Its architecture separates quick page capture (**Toolbar Popup**), extended weekly claim management and CSV reporting (**Chrome Native Side Panel**), background badge synchronization (**Ephemeral Service Worker**), and a two-tier extraction engine (**Deterministic DOM/JSON-LD Scraper + Chrome Built-in `LanguageModel` Gemini Nano Fallback**).

```mermaid
flowchart TB
  subgraph BrowserTab["Active Web Tab (Job Posting)"]
    JSONLD["Schema.org JobPosting JSON-LD"]
    SiteDOM["Job-Board DOM (LinkedIn, Indeed, Greenhouse, Lever, Workday, Ashby, etc.)"]
    GenericDOM["OpenGraph Meta & Semantic HTML"]
  end

  subgraph Extension["Chrome Extension (Manifest V3)"]
    Popup["Popup UI (src/popup)\nSmart Auto-Preview & 1-Click Log"]
    Extractor["Injected Page Extractor (src/scraper/pageExtractor.ts)\nRuns via chrome.scripting.executeScript"]
    BuiltInAI["Edge AI Refiner (src/scraper/builtInAi.ts)\nChrome Built-in LanguageModel (Gemini Nano)"]
    Storage[("chrome.storage.local\n(storage + unlimitedStorage)")]
    SidePanel["Side Panel Drawer (src/sidepanel)\nWeekly Claim Groups, Search, Edit & CSV Range Export"]
    SW["Service Worker (src/background/service-worker.ts)\nToolbar Quota Badge, Context Menu & Daily Rollover Alarm"]
  end

  Popup -->|"1. Injects on open (http/https)"| Extractor
  Extractor --> JSONLD
  Extractor --> SiteDOM
  Extractor --> GenericDOM
  Extractor -->|"2. Structured ScrapeResult + confidence"| Popup
  Popup -->|"3. Fallback if fields missing / AI re-extract"| BuiltInAI
  BuiltInAI -->|"4. JSON-Schema constrained fields + summary"| Popup
  Popup -->|"5. Write ApplicationRecord"| Storage
  Popup -->|"chrome.sidePanel.open()"| SidePanel
  Storage <-->|"chrome.storage.onChanged (real-time sync)"| SidePanel
  Storage -->|"chrome.storage.onChanged"| SW
```

---

## 2. Extension Contexts & Responsibilities

### 2.1 Toolbar Popup (`popup.html` / `src/popup/`)
- **Lifecycle**: Opens on extension toolbar icon click (`action.default_popup`); closes when focus leaves.
- **Responsibilities**:
  - Reads `chrome.storage.local` immediately to render the **Current Claim-Week Quota Bar** (e.g., `3 / 4 applications this week`) and an **"Open Drawer"** button.
  - Queries the active tab (`chrome.tabs.query({ active: true, currentWindow: true })`).
  - Checks whether the active tab is a scrapable web URL (`http:` or `https:`) and whether its normalized URL matches an already-logged `ApplicationRecord`.
  - **Smart Auto-Preview**: On unlogged web tabs, executes `extractJobFromPage` via `chrome.scripting.executeScript` and populates the compact capture form so the user can review/edit and save in a single click.
  - Invokes Chrome's Built-in `LanguageModel` API automatically when Tier-1 deterministic scraping returns incomplete primary fields (`company` or `jobTitle` missing/low-confidence), or manually when the user clicks **"AI Enhance"**.
  - Opens Chrome's docked Side Panel (`chrome.sidePanel.open({ windowId })`) when the user clicks **"Open Drawer"**.

### 2.2 Docked Side Panel (`sidepanel.html` / `src/sidepanel/`)
- **Lifecycle**: Persistent per-window extension surface docked alongside web content (`chrome.sidePanel`). Stays open across tab switches so users can review weeks while browsing or filing weekly state unemployment certifications.
- **Responsibilities**:
  - Subscribes to `chrome.storage.onChanged` for instant live updates whenever an application is logged from the Popup.
  - Buckets all `ApplicationRecord` entries into **Claim Weeks** (defaulting to Sunday `00:00:00` – Saturday `23:59:59`, configurable in Settings).
  - Supports week-level sorting (newest week first / oldest week first), search across company/title/location/notes, and status filtering.
  - Provides inline viewing of full job descriptions, record editing, status updates, deletion, and manual `+ Add Application` / `+ Capture Active Tab` actions.
  - Hosts the **CSV Range Exporter** (1-click per-week CSV export + preset/custom date range export with configurable description column modes) and **Settings / JSON Backup & Restore**.

### 2.3 Background Service Worker (`src/background/service-worker.ts`)
- **Lifecycle**: Ephemeral Manifest V3 event-driven worker (stores **zero** in-memory global state; reads from `chrome.storage.local` on every event).
- **Responsibilities**:
  - **Live Toolbar Quota Badge**: Computes the number of applications logged in the current Claim Week and updates `chrome.action.setBadgeText` and `chrome.action.setBadgeBackgroundColor` (blue/amber while below weekly goal; green once weekly goal is met).
  - **Triggers**: Recomputes badge on `chrome.runtime.onInstalled`, `chrome.runtime.onStartup`, `chrome.storage.onChanged`, and a periodic `chrome.alarms` rollover check (`claim-week-rollover`) so the badge resets cleanly when a new claim week begins.
  - **Context Menu**: Registers an `"Open Application Tracker Drawer"` item on the extension action context menu so users can jump straight into the Side Panel in one click without opening the Popup first.

---

## 3. Two-Tier Scraping & Edge AI Pipeline

### Tier 1: Deterministic In-Tab Extractor (`src/scraper/pageExtractor.ts`)
Executed directly inside the target tab via `chrome.scripting.executeScript({ target: { tabId }, func: extractJobFromPage })`. Must remain **100% self-contained** (no external closures or imports inside `func`) so Chrome can serialize and execute it cleanly in any tab.

Extraction priority cascade (merges best non-empty value per field):
1. **Schema.org `JobPosting` JSON-LD**:
   - Scans all `<script type="application/ld+json">` blocks (supporting top-level objects, arrays, and `@graph` arrays).
   - Extracts `title`, `hiringOrganization.name`, `description` (converting HTML entities/tags into clean structured plain text), `jobLocation` (addressLocality, addressRegion) + `jobLocationType` (`TELECOMMUTE` → `Remote`), and `baseSalary`.
2. **Site-Specific DOM Adapters**:
   - Targeted selectors for major ATS and job platforms: **LinkedIn**, **Indeed**, **Greenhouse**, **Lever**, **Workday** (`myworkdayjobs.com`), **Ashby**, **Glassdoor**, **Wellfound**, and **SmartRecruiters**.
3. **Generic Semantic & Meta Heuristics**:
   - OpenGraph / Twitter tags (`og:site_name`, `og:title`, `og:description`), document `<title>` delimiter parsing (`Role at Company`, `Role - Company | ATS`), primary `<h1>`, `<main>` / `<article>` / `[class*="description"]` text blocks, regex salary extraction (`$XX,XXX - $YY,YYY`, `$XX/hr`), work-mode keywords (`Remote`, `Hybrid`, `On-site`), `mailto:` contact links, and hostname-to-source mapping.
   - Also captures a bounded plain-text page excerpt (`rawPageExcerpt`, up to ~5,000 chars with `<nav>`, `<header>`, `<footer>`, `<script>`, `<style>` stripped) for optional Tier-2 Edge AI refinement.

### Tier 2: Chrome Built-in AI Refiner (`src/scraper/builtInAi.ts`)
Runs in the Extension Popup or Side Panel context using Chrome's native on-device **`LanguageModel` API (Gemini Nano, Chrome 138+)**:
- **Zero configuration**: Requires no API keys, no external servers, no Manifest permissions, and adds 0 bytes to the extension bundle.
- **Availability Guard**: Feature-detects `globalThis.LanguageModel` and checks `await LanguageModel.availability(...)` before attempting session creation. If `'unavailable'`, the UI cleanly hides/disables AI enhancement and uses Tier-1 results directly.
- **Structured Output**: Calls `session.prompt(promptText, { responseConstraint: JOB_EXTRACTION_SCHEMA })` to extract missing `company`, `jobTitle`, `location`, `salary`, `contactInfo`, and a concise single-line `descriptionSummary`, then destroys the session (`session.destroy()`) to free memory immediately.

---

## 4. Storage & State Synchronization

All persistent data lives in **`chrome.storage.local`** under versioned keys:

| Key | Type | Purpose |
|---|---|---|
| `tracker_schema_version` | `number` | Current storage schema version (`1`) for safe future migrations |
| `tracker_applications` | `ApplicationRecord[]` | Array of all logged job applications (sorted/indexed in memory) |
| `tracker_settings` | `TrackerSettings` | Claim-week start day, weekly quota goal, default CSV description mode |

Why `chrome.storage.local` + `"unlimitedStorage"`:
- Works identically across **Service Worker**, **Popup**, and **Side Panel** (unlike `localStorage`, which is unavailable in MV3 Service Workers).
- Built-in cross-context pub/sub via `chrome.storage.onChanged` keeps the Side Panel list and Service Worker toolbar badge synchronized in real time with zero message-passing boilerplate.
- `"unlimitedStorage"` lifts the default 10 MB quota so storing thousands of full-text job descriptions never hits storage limits.

---

## 5. Manifest V3 Permissions & Security Posture

| Permission | Justification |
|---|---|
| `storage` | Persist logged job applications and user claim-week preferences locally on the device. |
| `unlimitedStorage` | Allow storing thousands of full-text job descriptions over multi-month job searches without hitting the 10 MB cap. |
| `sidePanel` | Display the docked weekly applications drawer and CSV export interface alongside web pages. |
| `tabs` | Read the active tab's URL and title from both the Popup and Side Panel to detect duplicate URLs and capture metadata. |
| `scripting` | Execute the on-demand job extractor script in the active tab when capturing an application. |
| `contextMenus` | Provide a right-click action shortcut to open the Side Panel drawer directly. |
| `alarms` | Refresh the toolbar weekly quota badge across midnight/claim-week boundaries in an ephemeral MV3 service worker. |
| `host_permissions: ["<all_urls>"]` | Job postings live on thousands of independent company domains and ATS subdomains; required so on-demand extraction works on any employer career site from both Popup and Side Panel. |

### MV3 Compliance Invariants
- Strictly `manifest_version: 3`; zero inline scripts, zero `eval()`, zero remote code.
- Real PNG icons generated at exact `16×16`, `48×48`, and `128×128` dimensions.
- No global mutable state in `service-worker.ts`.
- All `chrome.*` calls use `async`/`await` with explicit `try`/`catch` error handling (handling restricted `chrome://` and Chrome Web Store pages gracefully).

---

## 6. Repository & Build Layout

```text
applicationTracker/
├── docs/
│   ├── ARCHITECTURE.md         # System topology, MV3 boundaries, scraping & storage design
│   └── SPEC.md                 # Functional requirements, data schemas, week math & CSV spec
├── public/
│   ├── manifest.json           # Manifest V3 declaration
│   └── icons/                  # icon-16.png, icon-48.png, icon-128.png
├── scripts/
│   └── generate-icons.mjs      # Deterministic PNG icon generator
├── src/
│   ├── types/
│   │   └── index.ts            # ApplicationRecord, TrackerSettings, ScrapeResult, CsvOptions
│   ├── storage/
│   │   ├── repository.ts       # CRUD operations, duplicate checks, JSON import/export
│   │   └── useTrackerStore.ts  # React hook subscribing to chrome.storage.onChanged
│   ├── utils/
│   │   ├── claimWeek.ts        # Claim-week start/end calculation, grouping & quota progress
│   │   ├── csv.ts              # RFC-4180 + UTF-8 BOM CSV builder & browser download helper
│   │   └── url.ts              # Tracking-param stripping & canonical URL comparison
│   ├── scraper/
│   │   ├── pageExtractor.ts    # Self-contained DOM/JSON-LD/ATS scraper injected into tab
│   │   └── builtInAi.ts        # Chrome Built-in LanguageModel (Gemini Nano) wrapper
│   ├── background/
│   │   └── service-worker.ts   # Badge sync, context menu, daily rollover alarm
│   ├── popup/
│   │   ├── index.html
│   │   ├── main.tsx
│   │   └── PopupApp.tsx        # Smart Auto-Preview capture form + quota header
│   ├── sidepanel/
│   │   ├── index.html
│   │   ├── main.tsx
│   │   ├── SidePanelApp.tsx    # Weekly accordion drawer, search/filter, inline editor
│   │   ├── CsvExportModal.tsx  # Week presets, custom date range & description mode toggle
│   │   └── SettingsModal.tsx   # Claim-week cycle, weekly goal & JSON backup/restore
│   └── styles/
│       └── global.css          # Design tokens, responsive Popup & Side Panel styling
├── CHROMEWEBSTORE.md           # Store listing copy & plain-English permission justifications
├── package.json
├── tsconfig.json
└── vite.config.ts
```
