# Pluckt — Job Application Tracker

A local-first, zero-config **Manifest V3 Chrome Extension** for scraping job postings in one click, tracking weekly application goals, and exporting clean CSV ranges.


<img width="1280" height="800" alt="image" src="https://github.com/user-attachments/assets/07f66360-a7c4-4680-a54e-69087bce1bef" />


## Why
Tools try to be everything to everyone lately, most Job trackers are trying to roll in resume tailoring, job matching, a full kanban, sometimes, you just need a simple tool for a simple job. 


## Features

- **One-Click Job Capture Popup**: Auto-scrapes Company, Job Title, Location/Work Mode, Source/Method, Salary Range, Contact Info, cleaned URL, and full Job Description from the active tab for 1-click logging, with a manual entry fallback on non-web or restricted tabs.
- **Two-Tier Zero-Config Extraction**: Deterministic local extraction using Schema.org `JobPosting` JSON-LD, site-specific adapters (LinkedIn, Indeed, Greenhouse, Lever, Workday, Ashby, Glassdoor, Wellfound, SmartRecruiters), and semantic/meta heuristics — enhanced by Chrome's built-in on-device `LanguageModel` API (Gemini Nano, Chrome 138+) when available, with no API keys or external servers.
- **Duplicate Detection & URL Normalization**: Strips tracking query parameters (`utm_*`, `fbclid`, `gclid`, `trk`, etc.) while preserving job-identifying parameters, and alerts you when revisiting an already-logged posting so you can update it instead of creating duplicates.
- **Weekly Goal Tracker & Live Toolbar Badge**: Configurable weekly goal (1–50 applications/week, default `4`) and week cycle (`Sunday–Saturday` or `Monday–Sunday`), displayed in the UI and live on the toolbar icon badge (blue while below goal, green once met) with automatic weekly rollover.
- **Docked Side Panel Drawer**: Persistent side panel alongside tabs (also openable via the extension icon's right-click menu) to browse applications grouped by week, sort newest/oldest week first, search across company/title/location/source/notes, filter by status (`Applied`, `Screening`, `Interviewing`, `Offer`, `Rejected`, `No Response`), update statuses inline, and edit or inspect full job descriptions.
- **Spreadsheet-Ready CSV Export & JSON Backup**: 1-click per-week CSV export or range export (`This Week`, `Last Week`, `Last 4 Weeks`, `Custom Date Range`, `All Logged Applications`) in UTF-8 BOM RFC-4180 format for Excel and Google Sheets with selectable description modes (`Summary`, `Full`, or `Omit`), plus full local JSON backup and restore (`Merge by ID` or `Replace All`).
- **100% Local & Privacy-First**: Stores all records and settings strictly in `chrome.storage.local` (with `unlimitedStorage`) — no accounts, no analytics, and no remote servers.

## Installation

### Prerequisites

- **Node.js** (with `npm`)
- **Google Chrome** (or a Chromium-based browser supporting Manifest V3 Side Panel; Chrome 138+ optional for on-device Gemini Nano refinement)

### 1. Clone and Build

```bash
git clone https://github.com/Leafeanking/Pluckt.git
cd Pluckt
npm install
npm run build
```

`npm run build` outputs the unpacked Manifest V3 extension into `dist/`.

### 2. Load in Chrome

1. Open `chrome://extensions` in Chrome.
2. Toggle **Developer mode** on (top-right corner).
3. Click **Load unpacked** and select the `dist/` directory from this repository.
4. *(Optional)* Pin **Pluckt** from Chrome's Extensions menu so the live weekly goal badge remains visible in the toolbar.

### 3. Updating

After pulling changes or editing code, rerun `npm run build` and click the reload button on the Pluckt card in `chrome://extensions`.

## Development & Verification

```bash
npm install
npm run typecheck   # Strict TypeScript contract check
npm test            # Run all Vitest contract suites
npm run build       # Build unpacked MV3 extension to dist/
```

## Technical Reference

- [**Architecture (`docs/ARCHITECTURE.md`)**](./docs/ARCHITECTURE.md) — System topology, Manifest V3 contexts (Popup, Native Side Panel, Ephemeral Service Worker), two-tier deterministic + Chrome Built-in AI (`LanguageModel` / Gemini Nano) extraction pipeline, and `chrome.storage.local` reactive state design.
- [**Functional Specification (`docs/SPEC.md`)**](./docs/SPEC.md) — Data models, Sunday–Saturday / Monday–Sunday weekly grouping & goal math, UI flows, URL normalization, RFC-4180 CSV export specification, and acceptance criteria.
- [**Testing Contract & Definition of Done (`docs/TESTING_CONTRACT.md`)**](./docs/TESTING_CONTRACT.md) — Executable Vitest + TypeScript contract suites defining the automated Definition of Done.
