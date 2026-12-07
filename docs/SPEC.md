# Functional Specification — Pluckt Job Application Tracker

## 1. Purpose & Design Goals

Tracking an active job search across dozens of boards and company career portals shouldn't require manually copying titles, URLs, locations, and descriptions into a spreadsheet every time you apply.

**Pluckt** streamlines job tracking into two cohesive Chrome views:
1. **Quick-Capture Toolbar Popup**: Auto-scrapes the active job page on open for 1-click logging while showing live weekly goal progress.
2. **Docked Side Panel Drawer**: Organizes logged applications by week, supports sorting, searching, and editing, and exports any week or custom date range to spreadsheet-ready CSV.

---

## 2. Data Model

### 2.1 `ApplicationRecord`

```ts
export type ApplicationStatus =
  | 'Applied'
  | 'Screening'
  | 'Interviewing'
  | 'Offer'
  | 'Rejected'
  | 'No Response';

export interface ApplicationRecord {
  /** UUID v4 primary identifier */
  id: string;
  /** Employer / Company name (required) */
  company: string;
  /** Job / Position title (required) */
  jobTitle: string;
  /** City/State and/or work mode, e.g. "Remote", "Hybrid - Denver, CO" */
  location: string;
  /** Local application date in ISO YYYY-MM-DD format (required, used for weekly bucketing) */
  dateApplied: string;
  /** How/where applied, e.g. "Online - LinkedIn", "Online - Greenhouse", "Online - Company Site" */
  sourceMethod: string;
  /** Current pipeline status */
  status: ApplicationStatus;
  /** Cleaned job posting URL */
  url: string;
  /** Normalized URL key used for duplicate detection */
  normalizedUrl: string;
  /** Full plain-text job description scraped from the posting */
  description: string;
  /** Clean single-line excerpt/summary (~200-280 chars) for compact display & default CSV export */
  descriptionSummary: string;
  /** Compensation / pay range if detected, e.g. "$110,000 - $135,000/yr" */
  salary: string;
  /** Recruiter / HR name, email, or phone if detected or entered */
  contactInfo: string;
  /** Free-form personal notes */
  notes: string;
  /** Unix epoch timestamps (ms) */
  createdAt: number;
  updatedAt: number;
}
```

### 2.2 `TrackerSettings`

```ts
export type WeekStartDay = 0 | 1; // 0 = Sunday (default), 1 = Monday
export type CsvDescriptionMode = 'summary' | 'full' | 'none';

export interface TrackerSettings {
  /** Day of week an application week begins: 0 = Sunday (default), 1 = Monday */
  weekStartDay: WeekStartDay;
  /** Target number of job applications per week (default: 4, range: 1..50) */
  weeklyGoal: number;
  /** Default description column handling when exporting CSVs (default: 'summary') */
  defaultCsvDescriptionMode: CsvDescriptionMode;
  /** Default week sort order in the Side Panel drawer (default: 'desc' = newest week first) */
  weekSortOrder: 'desc' | 'asc';
}
```

---

## 3. Weekly Grouping & Goal Rules

1. **Local Date Parsing**:
   - `dateApplied` (`YYYY-MM-DD`) is always interpreted in the user's **local timezone** (never shifted by UTC midnight offsets) so an application logged Saturday at 9:00 PM local time stays in Saturday's week.
2. **Week Boundaries**:
   - Given `weekStartDay` (`0` = Sunday, `1` = Monday) and any local date `D`:
     - `offset = (D.dayOfWeek - weekStartDay + 7) % 7`
     - `weekStart = D - offset days` (`00:00:00` local)
     - `weekEnd = weekStart + 6 days` (`23:59:59` local)
   - Each Application Week is uniquely identified by its `weekStart` ISO string (`YYYY-MM-DD`) and labeled human-readably (e.g., `Dec 6 – Dec 12, 2026`).
3. **Weekly Goal Progress & Toolbar Badge**:
   - `currentWeekCount` = count of `ApplicationRecord` entries whose `dateApplied` falls within the current week.
   - `goalMet = currentWeekCount >= settings.weeklyGoal`.
   - **Toolbar Icon Badge**:
     - Badge text displays `String(currentWeekCount)` so the user always sees their current week's tally at a glance.
     - Badge background color:
       - Below goal (`currentWeekCount < weeklyGoal`): `#2563EB` (blue).
       - Goal met (`currentWeekCount >= weeklyGoal`): `#16A34A` (emerald green).

---

## 4. User Flows & UI Requirements

### 4.1 View 1: Toolbar Popup (Smart Auto-Preview & 1-Click Save)
- **Dimensions**: Compact `380px` wide popup optimized for rapid keyboard/mouse review.
- **Persistent Top Bar**:
  - Brand title (**Pluckt**) + **Current Weekly Goal Pill & Progress Bar** (`3 / 4 this week`).
  - **"Open Drawer"** button (`chrome.sidePanel.open({ windowId })` then `window.close()`).
- **State A — Active Scrapable Web Tab (Not Yet Logged)**:
  - Automatically runs Tier-1 page extraction on mount.
  - If `company` or `jobTitle` is empty/low-confidence and Chrome Built-in `LanguageModel` is available, automatically runs Tier-2 AI extraction with a subtle non-blocking `"Refining with on-device AI..."` status indicator.
  - Pre-fills **Primary Upfront Inputs**:
    - `Company` *(required)*
    - `Job Title` *(required)*
    - `Location / Work Mode`
    - `Date Applied` *(defaults to today)* & `Status` *(defaults to `Applied`)*
    - `Source / Method` *(auto-filled e.g. `Online - LinkedIn`, editable)*
    - `URL` *(read-only preview with edit toggle)*
  - **Collapsible `"More Details (Description, Salary, Contact, Notes)"` Drawer**:
    - Shows badge indicators when scraped values exist (e.g., `Description ✓`, `Salary ✓`).
    - Expands to edit `Salary`, `Contact Info`, `Notes`, and full `Job Description` + optional **"AI Re-extract"** button (when Chrome Built-in AI is available).
  - **Primary CTA**: **"Log Application"** button saves to `chrome.storage.local`, flashes a crisp saved confirmation with updated weekly goal progress, and offers **"Open in Drawer"** or **"Done"**.
- **State B — URL Already Logged**:
  - Detects an existing record matching `normalizedUrl`.
  - Displays an **"Already Logged"** banner showing the date applied and current status, pre-loads that record for quick status/field updating (**"Update Entry"**), and provides a **"Log as New Anyway"** override link plus **"Open Drawer"**.
- **State C — Restricted / Non-Web Tab (`chrome://`, `about:blank`, Chrome Web Store, New Tab)**:
  - Skips `executeScript` cleanly without errors.
  - Highlights the **Weekly Goal Card**, prominent **"Open Tracker Drawer"** button, and a **"+ Log Manual Entry"** toggle that reveals an empty form.

### 4.2 View 2: Chrome Native Side Panel (Weekly Drawer & CSV Export)
- **Header & Summary Strip**:
  - Current week progress card (`X of Y weekly goal`, date range label, quick `+ Capture Active Tab` and `+ Manual` buttons).
  - Action buttons: **"Export CSV"** (opens range exporter) and **"Settings"** (gear icon).
- **Filter & Sort Bar**:
  - Search input (live filters across `company`, `jobTitle`, `location`, `sourceMethod`, `notes`).
  - Status dropdown filter (`All Statuses` or specific `ApplicationStatus`).
  - Week sort toggle (`Newest Week First` ↓ / `Oldest Week First` ↑).
- **Weekly Accordion List**:
  - Groups matching applications by week.
  - Each **Week Card Header** shows:
    - Week date range (`Dec 6 – Dec 12, 2026`, plus `"Current Week"` badge if active).
    - Goal badge (`4 / 4 Met` in green, or `2 / 4` in blue/neutral).
    - 1-click **"CSV"** button to immediately download that single week's CSV.
  - Each **Application Card** inside a week shows:
    - `Job Title` and `Company`
    - `Location`, `Date Applied`, `Source / Method`, and `Salary` (if present)
    - Interactive `Status` pill (quick-change status directly or open full edit view)
    - Clickable external `URL` link
    - Expand/Edit panel showing full scraped `Job Description`, `Contact Info`, `Notes`, edit form, and delete confirmation.

---

## 5. Scraping & URL Normalization Rules

### 5.1 URL Normalization (`src/utils/url.ts`)
- Preserves essential job-identifying query parameters (`gh_jid`, `jk`, `currentJobId`, `jobId`, `reqId`, `id`, `lever-source` excluded) while stripping noisy tracking parameters (`utm_*`, `fbclid`, `gclid`, `mc_cid`, `trk`, `refId`, `trackingId`, `lipi`).
- Strips trailing slashes and URL fragments (`#...`) when computing `normalizedUrl` for duplicate comparisons.

### 5.2 Source / Method Auto-Detection
Maps hostname to human-readable application source strings:
- `linkedin.com` → `Online - LinkedIn`
- `indeed.com` → `Online - Indeed`
- `greenhouse.io` → `Online - Greenhouse`
- `lever.co` → `Online - Lever`
- `myworkdayjobs.com` / `workday.com` → `Online - Workday`
- `ashbyhq.com` → `Online - Ashby`
- `glassdoor.com` → `Online - Glassdoor`
- `wellfound.com` → `Online - Wellfound`
- `ziprecruiter.com` → `Online - ZipRecruiter`
- Any other domain → `Online - Company Website (<domain>)`

---

## 6. CSV Export & JSON Backup Specification

### 6.1 Range Selection Presets
1. **Single Week** (1-click from any week header, or `"This Week"` / `"Last Week"` in modal)
2. **Last 4 Weeks**
3. **Custom Date Range** (`startDate` `YYYY-MM-DD` to `endDate` `YYYY-MM-DD`, inclusive)
4. **All Logged Applications**

### 6.2 CSV Format & Columns
- Encoding: **UTF-8 with BOM (`\uFEFF`)** prepended so Microsoft Excel on Windows/macOS detects UTF-8 automatically.
- Escaping: **Strict RFC-4180** — any field containing `,`, `"`, `\r`, or `\n` is wrapped in double quotes with internal `"` escaped as `""`. Also neutralizes spreadsheet formula injection safely.
- Filename convention: `pluckt-applications_<startDate>_to_<endDate>.csv` (e.g., `pluckt-applications_2026-12-06_to_2026-12-12.csv`).
- Ordered Columns:
  1. `Date Applied`
  2. `Week` *(e.g. `2026-12-06 to 2026-12-12`)*
  3. `Company`
  4. `Job Title`
  5. `Location`
  6. `Application Method / Source`
  7. `Status`
  8. `Salary Range`
  9. `Contact Info`
  10. `URL`
  11. `Notes`
  12. `Job Description` *(included when Description Mode is `'summary'` [single-line collapsed whitespace] or `'full'` [complete text]; omitted when `'none'`)*

### 6.3 Full JSON Backup & Restore
- **Export Backup**: Downloads `pluckt-backup_<YYYY-MM-DD>.json` containing `{ schemaVersion: 1, exportedAt, settings, applications }`.
- **Import Backup**: Validates schema structure and merges records by `id` (updating if newer `updatedAt`, preserving existing unique entries) or allows clean restore.

---

## 7. Acceptance Criteria

- [ ] Clicking the toolbar icon on major job boards (JSON-LD & ATS pages) populates Company, Title, Location, Source, URL, and Description in `<100ms` and logs in 1 click.
- [ ] Unstructured career pages fall back gracefully to semantic heuristics + Chrome's zero-config Built-in `LanguageModel` API when available, and never crash or require API keys when unavailable.
- [ ] Restricted pages (`chrome://extensions`, New Tab) and already-logged URLs display clean contextual UI without console errors.
- [ ] Applications group accurately into Sunday–Saturday (or Monday–Sunday) weeks using local dates, and the extension toolbar badge reflects the live current-week count and weekly goal state.
- [ ] Side Panel drawer sorts by week, filters by search/status, edits/deletes entries in real time, and downloads valid UTF-8 BOM RFC-4180 CSVs for single weeks and custom date ranges.
- [ ] Extension builds cleanly to `dist/` via `npm run build` and passes all unit tests and Manifest V3 compliance checks.
