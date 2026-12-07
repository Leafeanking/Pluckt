# Pluckt — Job Application Tracker

A local-first, zero-config **Manifest V3 Chrome Extension** for scraping job postings in one click, tracking weekly application goals, and exporting clean CSV ranges.

## Documentation

- [**Architecture (`docs/ARCHITECTURE.md`)**](./docs/ARCHITECTURE.md) — System topology, Manifest V3 contexts (Popup, Native Side Panel, Ephemeral Service Worker), two-tier deterministic + Chrome Built-in AI (`LanguageModel` / Gemini Nano) extraction pipeline, and `chrome.storage.local` reactive state design.
- [**Functional Specification (`docs/SPEC.md`)**](./docs/SPEC.md) — Data models, Sunday–Saturday / Monday–Sunday weekly grouping & goal math, UI flows, URL normalization, RFC-4180 CSV export specification, and acceptance criteria.
- [**Testing Contract & Definition of Done (`docs/TESTING_CONTRACT.md`)**](./docs/TESTING_CONTRACT.md) — Executable Vitest + TypeScript contract suites defining the automated Definition of Done.

## Development & Verification

```bash
npm install
npm run typecheck   # Strict TypeScript contract check
npm test            # Run all Vitest contract suites
npm run build       # Build unpacked MV3 extension to dist/
```

## Key Capabilities

- **Smart Auto-Preview Popup**: Click the toolbar icon on any job posting to auto-scrape Company, Job Title, Location/Work Mode, Source Platform, Salary, Contact Info, URL, and full Job Description for 1-click logging.
- **Zero-Config Edge Extraction**: Instant deterministic parsers (Schema.org `JobPosting` JSON-LD + LinkedIn, Indeed, Greenhouse, Lever, Workday, Ashby, Glassdoor, Wellfound adapters) backed by Chrome's built-in on-device `LanguageModel` (Gemini Nano) when available.
- **Weekly Goal Tracker & Live Badge**: Tracks progress against your configurable weekly application goal (default Sunday–Saturday, 4 applications/week) in the UI and live on the extension toolbar badge.
- **Docked Side Panel Drawer & CSV Range Export**: Browse and edit applications grouped by week, sort/search/filter, and export single weeks or custom date ranges to Excel/Sheets-ready CSVs (plus full JSON backup/restore).
