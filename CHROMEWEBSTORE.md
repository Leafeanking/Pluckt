# Chrome Web Store Listing — Pluckt — Job Application Tracker

> Last Updated: 2026-12-07

## Store Listing

**Extension Name**
Pluckt — Job Application Tracker

**Short Description**
Capture job postings in one click, track weekly application goals, and export clean CSV spreadsheets locally.

**Detailed Description**
Pluckt turns any job posting into a structured application record in one click, keeping your job search organized locally in your browser.

Key Features
One-Click Job Capture: Open Pluckt on any job posting to automatically fill Company, Job Title, Location, Application Source, Salary Range, Contact Info, and Job Description before saving.
Duplicate Detection: Automatically alerts you when you revisit a job posting you already logged so you can update its status instead of creating duplicates.
Weekly Goal Tracker: Set a weekly application target (default 4 per week, Sunday–Saturday or Monday–Sunday) and monitor your live progress directly on the toolbar icon badge and inside the capture card.
Docked Weekly Drawer: Open the side panel drawer to browse applications grouped by week, search across companies and notes, filter by status, edit details inline, and read full saved job descriptions.
Spreadsheet-Ready CSV Export & Backup: Download single-week reports in one click or export custom date ranges to Excel and Google Sheets compatible CSV files, plus full local JSON backup and restore.

How to Use
1. Browse to any job posting on a job board or company career page and click the Pluckt toolbar icon.
2. Review or adjust the pre-filled job details and click Log Application.
3. Open the Pluckt Drawer from the popup or right-click menu to manage weekly progress, update interview statuses, and export CSV reports.

Privacy First
All your job applications, notes, and settings stay 100% locally on your device. Pluckt uses no external servers, no analytics, and no remote accounts.

**Category**
Productivity

**Single Purpose**
Capture job postings from web pages, track weekly job application goals, and export application history to CSV locally.

**Primary Language**
English

## Graphics & Assets

| Asset | Dimensions | Status | Filename |
|---|---|---|---|
| Store Icon | 128×128 PNG | Ready | `public/icons/icon-128.png` |
| Screenshot 1 | 1280×800 | Pending | — |
| Screenshot 2 | 1280×800 | Pending | — |

## Permissions Justification

| Permission | Type | Justification |
|---|---|---|
| `storage` | permissions | Stores the user's logged job applications, notes, and weekly goal preferences locally on their device. |
| `unlimitedStorage` | permissions | Allows users to save full job descriptions across hundreds or thousands of job applications over a multi-month job search without hitting the default local storage cap. |
| `sidePanel` | permissions | Displays the persistent Pluckt Drawer alongside browser tabs so users can review weekly progress, filter applications, and export CSV reports while browsing. |
| `tabs` | permissions | Reads the active tab's URL and page title from both the toolbar popup and side panel to detect already-logged job postings and pre-fill application metadata. |
| `scripting` | permissions | Extracts job details (company, title, location, salary, and job description) from the active job posting page on demand when the user opens the capture view or clicks capture. |
| `contextMenus` | permissions | Adds an "Open Pluckt Drawer" shortcut to the extension icon's right-click menu so users can jump straight to their weekly tracker. |
| `alarms` | permissions | Periodically refreshes the toolbar badge count across midnight and weekly boundaries so the current week's application tally resets accurately at the start of each new week. |
| `<all_urls>` | host_permissions | Job postings appear across thousands of independent company career domains, subdomains, and applicant tracking platforms; broad host access ensures on-demand job capture works from both the popup and side panel on any employer site the user visits. |

## Privacy & Data Use

### Data Collection

**Does the extension collect user data?** No

Pluckt stores all application records and preferences strictly in local browser storage on the user's device and never transmits user data off-device.

### Data Use Certification
- [x] Data is NOT sold to third parties
- [x] Data is NOT used for purposes unrelated to the extension's core functionality
- [x] Data is NOT used for creditworthiness or lending purposes

## Distribution

**Visibility**: Public
**Regions**: All regions

## Version History

| Version | Date | Changes | Status |
|---|---|---|---|
| 0.1.0 | 2026-12-07 | Initial Manifest V3 release with auto-capture popup, weekly side panel drawer, live goal badge, and CSV range export. | Draft |
