import type React from 'react';
import { useCallback, useEffect, useState } from 'react';
import {
  CheckCircleIcon,
  ChevronDownIcon,
  DrawerIcon,
  PlucktMarkIcon,
  PlusIcon,
  SparkleIcon,
} from '../components/Icons';
import {
  checkBuiltInAiAvailability,
  refineScrapeWithBuiltInAi,
} from '../scraper/builtInAi';
import { extractJobFromPage } from '../scraper/pageExtractor';
import {
  createApplication,
  findDuplicateByUrl,
  updateApplication,
} from '../storage/repository';
import { useTrackerStore } from '../storage/useTrackerStore';
import {
  APPLICATION_STATUSES,
  type ApplicationRecord,
  type ApplicationStatus,
  type ScrapeResult,
} from '../types';
import { detectSourceMethod, isScrapableWebUrl } from '../utils/url';
import { formatLocalIsoDate } from '../utils/week';

export interface PopupAppProps {
  referenceTodayIso?: string;
}

interface FormState {
  company: string;
  jobTitle: string;
  location: string;
  dateApplied: string;
  status: ApplicationStatus;
  sourceMethod: string;
  url: string;
  salary: string;
  contactInfo: string;
  notes: string;
  description: string;
  descriptionSummary: string;
}

function makeEmptyForm(todayIso: string): FormState {
  return {
    company: '',
    jobTitle: '',
    location: '',
    dateApplied: todayIso,
    status: 'Applied',
    sourceMethod: 'Manual Entry',
    url: '',
    salary: '',
    contactInfo: '',
    notes: '',
    description: '',
    descriptionSummary: '',
  };
}

function recordToForm(record: ApplicationRecord): FormState {
  return {
    company: record.company,
    jobTitle: record.jobTitle,
    location: record.location,
    dateApplied: record.dateApplied,
    status: record.status,
    sourceMethod: record.sourceMethod,
    url: record.url,
    salary: record.salary,
    contactInfo: record.contactInfo,
    notes: record.notes,
    description: record.description,
    descriptionSummary: record.descriptionSummary,
  };
}

function scrapeToForm(scrape: ScrapeResult, todayIso: string): FormState {
  return {
    company: scrape.company,
    jobTitle: scrape.jobTitle,
    location: scrape.location,
    dateApplied: todayIso,
    status: 'Applied',
    sourceMethod: scrape.sourceMethod,
    url: scrape.url,
    salary: scrape.salary,
    contactInfo: scrape.contactInfo,
    notes: '',
    description: scrape.description,
    descriptionSummary: scrape.descriptionSummary,
  };
}

export const PopupApp: React.FC<PopupAppProps> = ({ referenceTodayIso }) => {
  const todayIso = referenceTodayIso ?? formatLocalIsoDate(new Date());
  const { currentWeekProgress } = useTrackerStore(referenceTodayIso);

  const [windowId, setWindowId] = useState<number | undefined>(undefined);
  const [tabMode, setTabMode] = useState<'loading' | 'scrapable' | 'restricted'>(
    'loading',
  );
  const [showManualOnRestricted, setShowManualOnRestricted] = useState(false);
  const [showMoreDetails, setShowMoreDetails] = useState(false);
  const [editingUrl, setEditingUrl] = useState(false);

  const [existingRecord, setExistingRecord] = useState<ApplicationRecord | null>(
    null,
  );
  const [overrideDuplicate, setOverrideDuplicate] = useState(false);
  const [form, setForm] = useState<FormState>(() => makeEmptyForm(todayIso));

  const [lastScrape, setLastScrape] = useState<ScrapeResult | null>(null);
  const [aiAvailable, setAiAvailable] = useState(false);
  const [aiRefining, setAiRefining] = useState(false);
  const [aiProgress, setAiProgress] = useState<number | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function initializePopup() {
      try {
        const [tabs, aiStatus] = await Promise.all([
          chrome.tabs.query({ active: true, currentWindow: true }),
          checkBuiltInAiAvailability(),
        ]);

        if (cancelled) return;
        setAiAvailable(aiStatus !== 'unavailable');

        const activeTab = tabs[0];
        if (activeTab?.windowId !== undefined) {
          setWindowId(activeTab.windowId);
        }

        const tabUrl = activeTab?.url ?? '';
        if (!activeTab?.id || !isScrapableWebUrl(tabUrl)) {
          setTabMode('restricted');
          return;
        }

        setTabMode('scrapable');

        const duplicate = await findDuplicateByUrl(tabUrl);
        if (cancelled) return;

        if (duplicate) {
          setExistingRecord(duplicate);
          setForm(recordToForm(duplicate));
          return;
        }

        // Tier-1 deterministic scrape inside active tab
        const results = await chrome.scripting.executeScript({
          target: { tabId: activeTab.id },
          func: extractJobFromPage,
          args: [tabUrl],
        });

        if (cancelled) return;
        const scraped = results?.[0]?.result as ScrapeResult | undefined;
        if (scraped) {
          setLastScrape(scraped);
          setForm(scrapeToForm(scraped, todayIso));

          if (scraped.needsAiRefinement && aiStatus !== 'unavailable') {
            setAiRefining(true);
            const refined = await refineScrapeWithBuiltInAi(scraped, {
              onDownloadProgress: (pct) => {
                if (!cancelled) setAiProgress(pct);
              },
            });
            if (!cancelled) {
              setLastScrape(refined);
              setForm((prev) => ({
                ...prev,
                company: prev.company.trim() ? prev.company : refined.company,
                jobTitle: prev.jobTitle.trim() ? prev.jobTitle : refined.jobTitle,
                location: prev.location.trim() ? prev.location : refined.location,
                salary: prev.salary.trim() ? prev.salary : refined.salary,
                contactInfo: prev.contactInfo.trim()
                  ? prev.contactInfo
                  : refined.contactInfo,
                descriptionSummary:
                  prev.descriptionSummary.trim() || refined.descriptionSummary,
              }));
              setAiRefining(false);
              setAiProgress(null);
            }
          }
        } else {
          setForm({
            ...makeEmptyForm(todayIso),
            url: tabUrl,
            sourceMethod: detectSourceMethod(tabUrl),
          });
        }
      } catch (err) {
        if (!cancelled) {
          setTabMode('restricted');
          setFormError(
            err instanceof Error ? err.message : 'Unable to inspect active tab',
          );
        }
      }
    }

    void initializePopup();
    return () => {
      cancelled = true;
    };
  }, [todayIso]);

  const handleOpenDrawer = useCallback(async () => {
    try {
      let targetWindowId = windowId;
      if (targetWindowId === undefined) {
        const win = await chrome.windows.getLastFocused();
        targetWindowId = win.id;
      }
      if (targetWindowId !== undefined) {
        await chrome.sidePanel.open({ windowId: targetWindowId });
      }
      const isJsdom =
        typeof navigator !== 'undefined' &&
        navigator.userAgent.toLowerCase().includes('jsdom');
      if (!isJsdom && typeof window.close === 'function') {
        window.close();
      }
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Could not open tracker drawer',
      );
    }
  }, [windowId]);

  const handleAiReExtract = async () => {
    if (!lastScrape || aiRefining) return;
    setAiRefining(true);
    setAiProgress(null);
    try {
      const refined = await refineScrapeWithBuiltInAi(lastScrape, {
        forceOverride: true,
        onDownloadProgress: (pct) => setAiProgress(pct),
      });
      setLastScrape(refined);
      setForm((prev) => ({
        ...prev,
        company: refined.company || prev.company,
        jobTitle: refined.jobTitle || prev.jobTitle,
        location: refined.location || prev.location,
        salary: refined.salary || prev.salary,
        contactInfo: refined.contactInfo || prev.contactInfo,
        descriptionSummary: refined.descriptionSummary || prev.descriptionSummary,
      }));
    } finally {
      setAiRefining(false);
      setAiProgress(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSavedMessage(null);

    if (!form.company.trim() || !form.jobTitle.trim()) {
      setFormError('Company and Job Title are required.');
      return;
    }

    setSubmitting(true);
    try {
      if (existingRecord && !overrideDuplicate) {
        const updated = await updateApplication(existingRecord.id, {
          company: form.company,
          jobTitle: form.jobTitle,
          location: form.location,
          dateApplied: form.dateApplied,
          status: form.status,
          sourceMethod: form.sourceMethod,
          url: form.url,
          salary: form.salary,
          contactInfo: form.contactInfo,
          notes: form.notes,
          description: form.description,
          descriptionSummary: form.descriptionSummary,
        });
        setExistingRecord(updated);
        setSavedMessage('Application entry updated.');
      } else {
        const created = await createApplication({
          company: form.company,
          jobTitle: form.jobTitle,
          location: form.location,
          dateApplied: form.dateApplied,
          status: form.status,
          sourceMethod: form.sourceMethod,
          url: form.url,
          salary: form.salary,
          contactInfo: form.contactInfo,
          notes: form.notes,
          description: form.description,
          descriptionSummary: form.descriptionSummary,
        });
        setExistingRecord(created);
        setOverrideDuplicate(false);
        setSavedMessage('Application logged to your tracker.');
      }
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Failed to save application',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleSwitchToNew = async () => {
    setOverrideDuplicate(true);
    setSavedMessage(null);
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    const tab = tabs[0];
    if (tab?.id && tab.url && isScrapableWebUrl(tab.url)) {
      try {
        const res = await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          func: extractJobFromPage,
          args: [tab.url],
        });
        const scraped = res?.[0]?.result as ScrapeResult | undefined;
        if (scraped) {
          setLastScrape(scraped);
          setForm(scrapeToForm(scraped, todayIso));
          return;
        }
      } catch {
        // fallback below
      }
    }
    setForm((prev) => ({
      ...prev,
      dateApplied: todayIso,
      status: 'Applied',
    }));
  };

  const isUpdateMode = Boolean(existingRecord && !overrideDuplicate);
  const showForm = tabMode === 'scrapable' || showManualOnRestricted;

  return (
    <div className="pluckt-popup">
      <header className="pluckt-topbar">
        <div className="pluckt-brand">
          <PlucktMarkIcon size={24} className="pluckt-brand-icon" />
          <span className="pluckt-brand-title">Pluckt</span>
        </div>
        <div className="pluckt-topbar-actions">
          <span
            className={`pluckt-goal-pill ${
              currentWeekProgress.goalMet ? 'pluckt-goal-pill--met' : ''
            }`}
          >
            {currentWeekProgress.count} / {currentWeekProgress.goal} this week
          </span>
          <button
            type="button"
            className="pluckt-btn pluckt-btn--secondary pluckt-btn--sm"
            onClick={() => void handleOpenDrawer()}
          >
            <DrawerIcon size={14} />
            <span>Open Drawer</span>
          </button>
        </div>
      </header>

      <div className="pluckt-progress-track" aria-hidden="true">
        <div
          className={`pluckt-progress-fill ${
            currentWeekProgress.goalMet ? 'pluckt-progress-fill--met' : ''
          }`}
          style={{ width: `${currentWeekProgress.progressPercent}%` }}
        />
      </div>

      {tabMode === 'loading' && (
        <section className="pluckt-surface pluckt-form" aria-busy="true">
          <div className="pluckt-skeleton" style={{ width: '55%' }} />
          <div className="pluckt-skeleton" style={{ width: '100%', height: 32 }} />
          <div className="pluckt-skeleton" style={{ width: '100%', height: 32 }} />
        </section>
      )}

      {tabMode === 'restricted' && (
        <section className="pluckt-surface pluckt-form">
          <div className="pluckt-banner pluckt-banner--info">
            <div className="pluckt-banner-head">
              <span>Weekly Goal: {currentWeekProgress.label}</span>
              <span className="tabular-nums">
                {currentWeekProgress.progressPercent}% complete
              </span>
            </div>
            <p>
              Open a job posting tab to auto-capture details, or log an application
              manually below.
            </p>
          </div>
          <div className="pluckt-field-row">
            <button
              type="button"
              className="pluckt-btn pluckt-btn--primary"
              onClick={() => void handleOpenDrawer()}
            >
              <DrawerIcon size={14} />
              <span>Open Tracker Drawer</span>
            </button>
            <button
              type="button"
              className="pluckt-btn pluckt-btn--secondary"
              onClick={() => {
                setForm(makeEmptyForm(todayIso));
                setShowManualOnRestricted((v) => !v);
              }}
            >
              <PlusIcon size={14} />
              <span>Log Manual Entry</span>
            </button>
          </div>
        </section>
      )}

      {showForm && (
        <form className="pluckt-surface pluckt-form" onSubmit={(e) => void handleSubmit(e)}>
          {isUpdateMode && existingRecord && !savedMessage && (
            <div className="pluckt-banner pluckt-banner--warn">
              <div className="pluckt-banner-head">
                <span>Already Logged</span>
                <span className="tabular-nums">
                  {existingRecord.dateApplied} · {existingRecord.status}
                </span>
              </div>
              <div className="pluckt-banner-head">
                <span>Loaded saved entry for quick editing.</span>
                <button
                  type="button"
                  className="pluckt-link-btn"
                  onClick={() => void handleSwitchToNew()}
                >
                  Log as New Anyway
                </button>
              </div>
            </div>
          )}

          {aiRefining && (
            <div className="pluckt-ai-status" role="status">
              <SparkleIcon size={14} />
              <span>
                Refining with on-device AI...
                {aiProgress !== null ? ` (${aiProgress}%)` : ''}
              </span>
            </div>
          )}

          {savedMessage && (
            <div className="pluckt-banner pluckt-banner--success" role="status">
              <div className="pluckt-banner-head">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <CheckCircleIcon size={15} />
                  {savedMessage}
                </span>
                <button
                  type="button"
                  className="pluckt-link-btn"
                  onClick={() => void handleOpenDrawer()}
                >
                  Open in Drawer
                </button>
              </div>
            </div>
          )}

          {formError && (
            <div className="pluckt-banner pluckt-banner--error" role="alert">
              {formError}
            </div>
          )}

          <div className="pluckt-field">
            <label className="pluckt-label" htmlFor="popup-company">
              <span>
                Company <span className="pluckt-required">*</span>
              </span>
            </label>
            <input
              id="popup-company"
              className="pluckt-input"
              type="text"
              required
              placeholder="e.g. Anthropic"
              value={form.company}
              onChange={(e) => setForm({ ...form, company: e.target.value })}
            />
          </div>

          <div className="pluckt-field">
            <label className="pluckt-label" htmlFor="popup-jobTitle">
              <span>
                Job Title <span className="pluckt-required">*</span>
              </span>
            </label>
            <input
              id="popup-jobTitle"
              className="pluckt-input"
              type="text"
              required
              placeholder="e.g. Staff Frontend Engineer"
              value={form.jobTitle}
              onChange={(e) => setForm({ ...form, jobTitle: e.target.value })}
            />
          </div>

          <div className="pluckt-field-row">
            <div className="pluckt-field">
              <label className="pluckt-label" htmlFor="popup-location">
                Location / Work Mode
              </label>
              <input
                id="popup-location"
                className="pluckt-input"
                type="text"
                placeholder="Remote, Hybrid - SF"
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
              />
            </div>

            <div className="pluckt-field">
              <label className="pluckt-label" htmlFor="popup-sourceMethod">
                Source / Method
              </label>
              <input
                id="popup-sourceMethod"
                className="pluckt-input"
                type="text"
                value={form.sourceMethod}
                onChange={(e) =>
                  setForm({ ...form, sourceMethod: e.target.value })
                }
              />
            </div>
          </div>

          <div className="pluckt-field-row">
            <div className="pluckt-field">
              <label className="pluckt-label" htmlFor="popup-dateApplied">
                Date Applied
              </label>
              <input
                id="popup-dateApplied"
                className="pluckt-input tabular-nums"
                type="date"
                value={form.dateApplied}
                onChange={(e) =>
                  setForm({ ...form, dateApplied: e.target.value })
                }
              />
            </div>

            <div className="pluckt-field">
              <label className="pluckt-label" htmlFor="popup-status">
                Status
              </label>
              <select
                id="popup-status"
                className="pluckt-select"
                value={form.status}
                onChange={(e) =>
                  setForm({
                    ...form,
                    status: e.target.value as ApplicationStatus,
                  })
                }
              >
                {APPLICATION_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {editingUrl ? (
            <div className="pluckt-field">
              <label className="pluckt-label" htmlFor="popup-url">
                <span>URL</span>
                <button
                  type="button"
                  className="pluckt-link-btn"
                  onClick={() => setEditingUrl(false)}
                >
                  Done
                </button>
              </label>
              <input
                id="popup-url"
                className="pluckt-input"
                type="url"
                placeholder="https://..."
                value={form.url}
                onChange={(e) => setForm({ ...form, url: e.target.value })}
              />
            </div>
          ) : (
            <div className="pluckt-url-row">
              <span className="pluckt-url-preview" title={form.url}>
                {form.url || 'No posting URL'}
              </span>
              <button
                type="button"
                className="pluckt-link-btn"
                onClick={() => setEditingUrl(true)}
              >
                Edit URL
              </button>
            </div>
          )}

          <button
            type="button"
            className="pluckt-disclosure-btn"
            aria-expanded={showMoreDetails}
            onClick={() => setShowMoreDetails((v) => !v)}
          >
            <span>More Details (Description, Salary, Contact, Notes)</span>
            <span className="pluckt-disclosure-badges">
              {form.salary && <span className="pluckt-mini-chip">Salary ✓</span>}
              {form.description && (
                <span className="pluckt-mini-chip">Description ✓</span>
              )}
              <ChevronDownIcon
                size={14}
                className={`pluckt-chevron ${
                  showMoreDetails ? 'pluckt-chevron--open' : ''
                }`}
              />
            </span>
          </button>

          {showMoreDetails && (
            <div className="pluckt-form">
              <div className="pluckt-field-row">
                <div className="pluckt-field">
                  <label className="pluckt-label" htmlFor="popup-salary">
                    Salary Range
                  </label>
                  <input
                    id="popup-salary"
                    className="pluckt-input"
                    type="text"
                    placeholder="$140k - $170k"
                    value={form.salary}
                    onChange={(e) =>
                      setForm({ ...form, salary: e.target.value })
                    }
                  />
                </div>
                <div className="pluckt-field">
                  <label className="pluckt-label" htmlFor="popup-contactInfo">
                    Contact Info
                  </label>
                  <input
                    id="popup-contactInfo"
                    className="pluckt-input"
                    type="text"
                    placeholder="Recruiter name or email"
                    value={form.contactInfo}
                    onChange={(e) =>
                      setForm({ ...form, contactInfo: e.target.value })
                    }
                  />
                </div>
              </div>

              <div className="pluckt-field">
                <label className="pluckt-label" htmlFor="popup-notes">
                  Notes
                </label>
                <textarea
                  id="popup-notes"
                  className="pluckt-textarea"
                  rows={2}
                  placeholder="Referrals, interview prep, follow-up dates..."
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                />
              </div>

              <div className="pluckt-field">
                <label className="pluckt-label" htmlFor="popup-description">
                  <span>Job Description</span>
                  {aiAvailable && lastScrape && (
                    <button
                      type="button"
                      className="pluckt-link-btn"
                      onClick={() => void handleAiReExtract()}
                      disabled={aiRefining}
                    >
                      AI Re-extract
                    </button>
                  )}
                </label>
                <textarea
                  id="popup-description"
                  className="pluckt-textarea"
                  rows={4}
                  value={form.description}
                  onChange={(e) =>
                    setForm({ ...form, description: e.target.value })
                  }
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            className="pluckt-btn pluckt-btn--primary pluckt-btn--full"
            disabled={submitting}
          >
            {submitting
              ? 'Saving...'
              : isUpdateMode
                ? 'Update Entry'
                : 'Log Application'}
          </button>
        </form>
      )}
    </div>
  );
};

export default PopupApp;
