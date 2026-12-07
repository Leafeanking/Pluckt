import type React from 'react';
import { useMemo, useState } from 'react';
import {
  ChevronDownIcon,
  DownloadIcon,
  ExternalLinkIcon,
  PlucktMarkIcon,
  PlusIcon,
  SearchIcon,
  SettingsIcon,
  SortIcon,
  TrashIcon,
} from '../components/Icons';
import { extractJobFromPage } from '../scraper/pageExtractor';
import { useTrackerStore } from '../storage/useTrackerStore';
import {
  APPLICATION_STATUSES,
  type ApplicationRecord,
  type ApplicationStatus,
  type ScrapeResult,
} from '../types';
import * as csvUtils from '../utils/csv';
import { isScrapableWebUrl } from '../utils/url';
import { formatLocalIsoDate, groupApplicationsByWeek } from '../utils/week';
import { CsvExportModal } from './CsvExportModal';
import { SettingsModal } from './SettingsModal';

export interface SidePanelAppProps {
  referenceTodayIso?: string;
}

interface QuickAddState {
  company: string;
  jobTitle: string;
  location: string;
  dateApplied: string;
  sourceMethod: string;
  status: ApplicationStatus;
  url: string;
  salary: string;
  contactInfo: string;
  notes: string;
  description: string;
}

function makeBlankQuickAdd(todayIso: string): QuickAddState {
  return {
    company: '',
    jobTitle: '',
    location: '',
    dateApplied: todayIso,
    sourceMethod: 'Manual Entry',
    status: 'Applied',
    url: '',
    salary: '',
    contactInfo: '',
    notes: '',
    description: '',
  };
}

export const SidePanelApp: React.FC<SidePanelAppProps> = ({
  referenceTodayIso,
}) => {
  const todayIso = referenceTodayIso ?? formatLocalIsoDate(new Date());
  const {
    applications,
    settings,
    currentWeekProgress,
    loading,
    error,
    createApplication,
    updateApplication,
    deleteApplication,
    updateSettings,
    exportBackupJson,
    importBackupJson,
  } = useTrackerStore(referenceTodayIso);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | ApplicationStatus>('ALL');
  const [sortOrderOverride, setSortOrderOverride] = useState<'desc' | 'asc' | null>(
    null,
  );
  const effectiveSortOrder = sortOrderOverride ?? settings.weekSortOrder;

  const [expandedCardIds, setExpandedCardIds] = useState<Set<string>>(
    () => new Set(),
  );
  const [editingCardId, setEditingCardId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<Partial<ApplicationRecord>>({});

  const [showQuickAdd, setShowQuickAdd] = useState(false);
  const [quickAdd, setQuickAdd] = useState<QuickAddState>(() =>
    makeBlankQuickAdd(todayIso),
  );
  const [bannerNotice, setBannerNotice] = useState<string | null>(null);
  const [deletedUndoRecord, setDeletedUndoRecord] =
    useState<ApplicationRecord | null>(null);

  const [csvModalOpen, setCsvModalOpen] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);

  const filteredApplications = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return applications.filter((app) => {
      if (statusFilter !== 'ALL' && app.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        app.company.toLowerCase().includes(q) ||
        app.jobTitle.toLowerCase().includes(q) ||
        app.location.toLowerCase().includes(q) ||
        app.sourceMethod.toLowerCase().includes(q) ||
        app.notes.toLowerCase().includes(q)
      );
    });
  }, [applications, searchQuery, statusFilter]);

  const weekGroups = useMemo(
    () =>
      groupApplicationsByWeek(
        filteredApplications,
        { ...settings, weekSortOrder: effectiveSortOrder },
        referenceTodayIso,
      ),
    [filteredApplications, settings, effectiveSortOrder, referenceTodayIso],
  );

  const toggleCard = (id: string) => {
    setExpandedCardIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const handleToggleSort = async () => {
    const nextOrder = effectiveSortOrder === 'desc' ? 'asc' : 'desc';
    setSortOrderOverride(nextOrder);
    await updateSettings({ weekSortOrder: nextOrder });
  };

  const handleExportSingleWeekCsv = (
    weekStart: string,
    weekEnd: string,
    weekApps: ApplicationRecord[],
  ) => {
    const csv = csvUtils.buildApplicationsCsv(weekApps, {
      descriptionMode: settings.defaultCsvDescriptionMode,
      weekStartDay: settings.weekStartDay,
    });
    const filename = csvUtils.buildCsvFilename(weekStart, weekEnd);
    csvUtils.triggerFileDownload(csv, filename, 'text/csv;charset=utf-8;');
  };

  const handleCaptureActiveTab = async () => {
    setBannerNotice(null);
    try {
      const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
      const activeTab = tabs[0];
      if (!activeTab?.id || !activeTab.url || !isScrapableWebUrl(activeTab.url)) {
        setBannerNotice('Active tab is not a web job posting. Enter details manually.');
        setQuickAdd(makeBlankQuickAdd(todayIso));
        setShowQuickAdd(true);
        return;
      }
      const res = await chrome.scripting.executeScript({
        target: { tabId: activeTab.id },
        func: extractJobFromPage,
        args: [activeTab.url],
      });
      const scraped = res?.[0]?.result as ScrapeResult | undefined;
      if (scraped) {
        setQuickAdd({
          company: scraped.company,
          jobTitle: scraped.jobTitle,
          location: scraped.location,
          dateApplied: todayIso,
          sourceMethod: scraped.sourceMethod,
          status: 'Applied',
          url: scraped.url,
          salary: scraped.salary,
          contactInfo: scraped.contactInfo,
          notes: '',
          description: scraped.description,
        });
      } else {
        setQuickAdd(makeBlankQuickAdd(todayIso));
      }
      setShowQuickAdd(true);
    } catch {
      setBannerNotice('Could not read active tab. Use manual entry below.');
      setQuickAdd(makeBlankQuickAdd(todayIso));
      setShowQuickAdd(true);
    }
  };

  const handleSaveQuickAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickAdd.company.trim() || !quickAdd.jobTitle.trim()) return;
    await createApplication(quickAdd);
    setShowQuickAdd(false);
    setQuickAdd(makeBlankQuickAdd(todayIso));
    setBannerNotice(null);
  };

  const handleDeleteApp = async (record: ApplicationRecord) => {
    await deleteApplication(record.id);
    setDeletedUndoRecord(record);
  };

  const handleUndoDelete = async () => {
    if (!deletedUndoRecord) return;
    const rec = deletedUndoRecord;
    setDeletedUndoRecord(null);
    await createApplication({
      company: rec.company,
      jobTitle: rec.jobTitle,
      location: rec.location,
      dateApplied: rec.dateApplied,
      sourceMethod: rec.sourceMethod,
      status: rec.status,
      url: rec.url,
      salary: rec.salary,
      contactInfo: rec.contactInfo,
      notes: rec.notes,
      description: rec.description,
      descriptionSummary: rec.descriptionSummary,
    });
  };

  const startInlineEdit = (app: ApplicationRecord) => {
    setEditingCardId(app.id);
    setEditDraft({
      company: app.company,
      jobTitle: app.jobTitle,
      location: app.location,
      salary: app.salary,
      contactInfo: app.contactInfo,
      notes: app.notes,
    });
  };

  const saveInlineEdit = async (id: string) => {
    await updateApplication(id, editDraft);
    setEditingCardId(null);
    setEditDraft({});
  };

  return (
    <div className="pluckt-sidepanel">
      <header className="pluckt-topbar">
        <div className="pluckt-brand">
          <PlucktMarkIcon size={24} className="pluckt-brand-icon" />
          <span className="pluckt-brand-title">Pluckt</span>
        </div>
        <div className="pluckt-topbar-actions">
          <button
            type="button"
            className="pluckt-btn pluckt-btn--secondary pluckt-btn--sm"
            onClick={() => setCsvModalOpen(true)}
          >
            <DownloadIcon size={14} />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            className="pluckt-btn pluckt-btn--ghost pluckt-btn--icon"
            aria-label="Settings"
            title="Settings"
            onClick={() => setSettingsModalOpen(true)}
          >
            <SettingsIcon size={15} />
          </button>
        </div>
      </header>

      <section className="pluckt-summary-card" aria-label="Current weekly goal">
        <div className="pluckt-summary-top">
          <div>
            <div style={{ fontWeight: 700, fontSize: 13 }}>
              {currentWeekProgress.label}
            </div>
            <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
              Weekly application target
            </div>
          </div>
          <span
            className={`pluckt-goal-pill ${
              currentWeekProgress.goalMet ? 'pluckt-goal-pill--met' : ''
            }`}
          >
            {currentWeekProgress.count} of {currentWeekProgress.goal} goal
          </span>
        </div>

        <div className="pluckt-progress-track" aria-hidden="true">
          <div
            className={`pluckt-progress-fill ${
              currentWeekProgress.goalMet ? 'pluckt-progress-fill--met' : ''
            }`}
            style={{ width: `${currentWeekProgress.progressPercent}%` }}
          />
        </div>

        <div className="pluckt-summary-actions">
          <button
            type="button"
            className="pluckt-btn pluckt-btn--primary pluckt-btn--sm"
            onClick={() => void handleCaptureActiveTab()}
          >
            <PlusIcon size={13} />
            <span>Capture Active Tab</span>
          </button>
          <button
            type="button"
            className="pluckt-btn pluckt-btn--secondary pluckt-btn--sm"
            onClick={() => {
              setQuickAdd(makeBlankQuickAdd(todayIso));
              setShowQuickAdd((v) => !v);
            }}
          >
            <PlusIcon size={13} />
            <span>Manual</span>
          </button>
        </div>
      </section>

      {bannerNotice && (
        <div className="pluckt-banner pluckt-banner--info" role="status">
          <div className="pluckt-banner-head">
            <span>{bannerNotice}</span>
            <button
              type="button"
              className="pluckt-link-btn"
              onClick={() => setBannerNotice(null)}
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {showQuickAdd && (
        <form
          className="pluckt-surface pluckt-form"
          onSubmit={(e) => void handleSaveQuickAdd(e)}
        >
          <div className="pluckt-modal-header">
            <h2 style={{ fontSize: 13.5, fontWeight: 700 }}>New Application</h2>
            <button
              type="button"
              className="pluckt-link-btn"
              onClick={() => setShowQuickAdd(false)}
            >
              Cancel
            </button>
          </div>
          <div className="pluckt-field-row">
            <div className="pluckt-field">
              <label className="pluckt-label" htmlFor="sp-add-company">
                Company *
              </label>
              <input
                id="sp-add-company"
                className="pluckt-input"
                required
                value={quickAdd.company}
                onChange={(e) =>
                  setQuickAdd({ ...quickAdd, company: e.target.value })
                }
              />
            </div>
            <div className="pluckt-field">
              <label className="pluckt-label" htmlFor="sp-add-title">
                Job Title *
              </label>
              <input
                id="sp-add-title"
                className="pluckt-input"
                required
                value={quickAdd.jobTitle}
                onChange={(e) =>
                  setQuickAdd({ ...quickAdd, jobTitle: e.target.value })
                }
              />
            </div>
          </div>
          <div className="pluckt-field-row">
            <div className="pluckt-field">
              <label className="pluckt-label" htmlFor="sp-add-location">
                Location
              </label>
              <input
                id="sp-add-location"
                className="pluckt-input"
                value={quickAdd.location}
                onChange={(e) =>
                  setQuickAdd({ ...quickAdd, location: e.target.value })
                }
              />
            </div>
            <div className="pluckt-field">
              <label className="pluckt-label" htmlFor="sp-add-date">
                Date Applied
              </label>
              <input
                id="sp-add-date"
                type="date"
                className="pluckt-input tabular-nums"
                value={quickAdd.dateApplied}
                onChange={(e) =>
                  setQuickAdd({ ...quickAdd, dateApplied: e.target.value })
                }
              />
            </div>
          </div>
          <div className="pluckt-field">
            <label className="pluckt-label" htmlFor="sp-add-url">
              URL
            </label>
            <input
              id="sp-add-url"
              type="url"
              className="pluckt-input"
              value={quickAdd.url}
              onChange={(e) => setQuickAdd({ ...quickAdd, url: e.target.value })}
            />
          </div>
          <button
            type="submit"
            className="pluckt-btn pluckt-btn--primary pluckt-btn--full"
          >
            Save Application
          </button>
        </form>
      )}

      <section className="pluckt-surface pluckt-filter-bar" aria-label="Filter and sort">
        <div className="pluckt-search-wrap">
          <SearchIcon size={14} className="pluckt-search-icon" />
          <input
            type="search"
            className="pluckt-input pluckt-search-input"
            placeholder="Search company, role, location, or notes..."
            aria-label="Search applications"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        <select
          aria-label="Filter by status"
          className="pluckt-select"
          style={{ width: 'auto', minWidth: 120 }}
          value={statusFilter}
          onChange={(e) =>
            setStatusFilter(e.target.value as 'ALL' | ApplicationStatus)
          }
        >
          <option value="ALL">All Statuses</option>
          {APPLICATION_STATUSES.map((status) => (
            <option key={status} value={status}>
              {status}
            </option>
          ))}
        </select>

        <button
          type="button"
          className="pluckt-btn pluckt-btn--ghost pluckt-btn--sm"
          onClick={() => void handleToggleSort()}
        >
          <SortIcon size={13} />
          <span>
            {effectiveSortOrder === 'desc'
              ? 'Newest Week First'
              : 'Oldest Week First'}
          </span>
        </button>
      </section>

      {error && (
        <div className="pluckt-banner pluckt-banner--error" role="alert">
          {error}
        </div>
      )}

      {loading ? (
        <div className="pluckt-surface pluckt-form" aria-busy="true">
          <div className="pluckt-skeleton" style={{ width: '60%' }} />
          <div className="pluckt-skeleton" style={{ width: '100%', height: 48 }} />
        </div>
      ) : weekGroups.length === 0 ? (
        <div className="pluckt-surface pluckt-empty">
          <PlucktMarkIcon size={44} />
          <p style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
            {applications.length === 0
              ? 'No applications logged yet'
              : 'No matching applications'}
          </p>
          <p style={{ fontSize: 12 }}>
            {applications.length === 0
              ? 'Click the Pluckt icon on any job posting or use Capture Active Tab above to start tracking.'
              : 'Try clearing your search query or switching the status filter.'}
          </p>
        </div>
      ) : (
        weekGroups.map((group) => (
          <section key={group.weekStart} className="pluckt-week-group">
            <div className="pluckt-week-header">
              <div className="pluckt-week-title-wrap">
                <h3 className="pluckt-week-title">{group.label}</h3>
                {group.isCurrentWeek && (
                  <span className="pluckt-current-badge">Current Week</span>
                )}
              </div>
              <div className="pluckt-week-actions">
                <span
                  className={`pluckt-goal-pill ${
                    group.goalMet ? 'pluckt-goal-pill--met' : ''
                  }`}
                >
                  {group.count} / {group.goal}
                  {group.goalMet ? ' Met' : ''}
                </span>
                <button
                  type="button"
                  className="pluckt-btn pluckt-btn--secondary pluckt-btn--sm"
                  onClick={() =>
                    handleExportSingleWeekCsv(
                      group.weekStart,
                      group.weekEnd,
                      group.applications,
                    )
                  }
                >
                  <DownloadIcon size={12} />
                  <span>CSV</span>
                </button>
              </div>
            </div>

            <div className="pluckt-app-list">
              {group.applications.map((app) => {
                const isExpanded = expandedCardIds.has(app.id);
                const isEditing = editingCardId === app.id;

                return (
                  <article
                    key={app.id}
                    data-testid={`application-card-${app.id}`}
                    className="pluckt-app-card"
                  >
                    <button
                      type="button"
                      className="pluckt-card-trigger"
                      aria-expanded={isExpanded}
                      onClick={() => toggleCard(app.id)}
                    >
                      <div className="pluckt-card-main">
                        <span className="pluckt-card-title">{app.jobTitle}</span>
                        <span className="pluckt-card-company">{app.company}</span>
                        <div className="pluckt-card-meta">
                          {app.location && <span>{app.location}</span>}
                          <span className="tabular-nums">{app.dateApplied}</span>
                          {app.sourceMethod && <span>· {app.sourceMethod}</span>}
                          {app.salary && <span>· {app.salary}</span>}
                        </div>
                      </div>
                      <div className="pluckt-card-right">
                        <span
                          className={`pluckt-status-pill pluckt-status-pill--${app.status.replace(
                            /\s+/g,
                            '',
                          )}`}
                        >
                          {app.status}
                        </span>
                        <ChevronDownIcon
                          size={14}
                          className={`pluckt-chevron ${
                            isExpanded ? 'pluckt-chevron--open' : ''
                          }`}
                        />
                      </div>
                    </button>

                    {isExpanded && (
                      <div className="pluckt-card-details">
                        <div className="pluckt-card-controls">
                          <label
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 6,
                              fontSize: 12,
                              fontWeight: 600,
                              color: 'var(--text-secondary)',
                            }}
                          >
                            <span>Status</span>
                            <select
                              aria-label="Status"
                              className="pluckt-select"
                              style={{ width: 'auto', height: 28 }}
                              value={app.status}
                              onChange={(e) =>
                                void updateApplication(app.id, {
                                  status: e.target.value as ApplicationStatus,
                                })
                              }
                            >
                              {APPLICATION_STATUSES.map((st) => (
                                <option key={st} value={st}>
                                  {st}
                                </option>
                              ))}
                            </select>
                          </label>

                          <div style={{ display: 'flex', gap: 6 }}>
                            {app.url && (
                              <a
                                href={app.url}
                                target="_blank"
                                rel="noreferrer"
                                className="pluckt-btn pluckt-btn--ghost pluckt-btn--sm"
                              >
                                <ExternalLinkIcon size={12} />
                                <span>Posting</span>
                              </a>
                            )}
                            <button
                              type="button"
                              className="pluckt-btn pluckt-btn--secondary pluckt-btn--sm"
                              onClick={() =>
                                isEditing
                                  ? setEditingCardId(null)
                                  : startInlineEdit(app)
                              }
                            >
                              {isEditing ? 'Cancel Edit' : 'Edit'}
                            </button>
                            <button
                              type="button"
                              className="pluckt-btn pluckt-btn--danger pluckt-btn--sm"
                              onClick={() => void handleDeleteApp(app)}
                            >
                              <TrashIcon size={12} />
                              <span>Delete</span>
                            </button>
                          </div>
                        </div>

                        {isEditing ? (
                          <div className="pluckt-form">
                            <div className="pluckt-field-row">
                              <input
                                aria-label="Edit company"
                                className="pluckt-input"
                                value={editDraft.company ?? ''}
                                onChange={(e) =>
                                  setEditDraft({
                                    ...editDraft,
                                    company: e.target.value,
                                  })
                                }
                              />
                              <input
                                aria-label="Edit job title"
                                className="pluckt-input"
                                value={editDraft.jobTitle ?? ''}
                                onChange={(e) =>
                                  setEditDraft({
                                    ...editDraft,
                                    jobTitle: e.target.value,
                                  })
                                }
                              />
                            </div>
                            <div className="pluckt-field-row">
                              <input
                                aria-label="Edit location"
                                className="pluckt-input"
                                placeholder="Location"
                                value={editDraft.location ?? ''}
                                onChange={(e) =>
                                  setEditDraft({
                                    ...editDraft,
                                    location: e.target.value,
                                  })
                                }
                              />
                              <input
                                aria-label="Edit salary"
                                className="pluckt-input"
                                placeholder="Salary"
                                value={editDraft.salary ?? ''}
                                onChange={(e) =>
                                  setEditDraft({
                                    ...editDraft,
                                    salary: e.target.value,
                                  })
                                }
                              />
                            </div>
                            <input
                              aria-label="Edit contact info"
                              className="pluckt-input"
                              placeholder="Contact info"
                              value={editDraft.contactInfo ?? ''}
                              onChange={(e) =>
                                setEditDraft({
                                  ...editDraft,
                                  contactInfo: e.target.value,
                                })
                              }
                            />
                            <textarea
                              aria-label="Edit notes"
                              className="pluckt-textarea"
                              placeholder="Notes"
                              value={editDraft.notes ?? ''}
                              onChange={(e) =>
                                setEditDraft({
                                  ...editDraft,
                                  notes: e.target.value,
                                })
                              }
                            />
                            <button
                              type="button"
                              className="pluckt-btn pluckt-btn--primary pluckt-btn--sm"
                              onClick={() => void saveInlineEdit(app.id)}
                            >
                              Save Changes
                            </button>
                          </div>
                        ) : (
                          <>
                            {(app.contactInfo || app.notes) && (
                              <div
                                style={{
                                  display: 'flex',
                                  flexDirection: 'column',
                                  gap: 4,
                                  fontSize: 12,
                                }}
                              >
                                {app.contactInfo && (
                                  <div>
                                    <strong>Contact:</strong> {app.contactInfo}
                                  </div>
                                )}
                                {app.notes && (
                                  <div>
                                    <strong>Notes:</strong> {app.notes}
                                  </div>
                                )}
                              </div>
                            )}

                            {app.description && (
                              <div className="pluckt-description-box">
                                {app.description}
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          </section>
        ))
      )}

      {deletedUndoRecord && (
        <div className="pluckt-toast" role="status">
          <span>
            Removed {deletedUndoRecord.company} — {deletedUndoRecord.jobTitle}
          </span>
          <button
            type="button"
            className="pluckt-link-btn pluckt-toast-action"
            onClick={() => void handleUndoDelete()}
          >
            Undo
          </button>
        </div>
      )}

      <CsvExportModal
        isOpen={csvModalOpen}
        applications={applications}
        settings={settings}
        referenceTodayIso={referenceTodayIso}
        onClose={() => setCsvModalOpen(false)}
      />

      <SettingsModal
        isOpen={settingsModalOpen}
        settings={settings}
        onUpdateSettings={updateSettings}
        onExportBackup={exportBackupJson}
        onImportBackup={importBackupJson}
        onClose={() => setSettingsModalOpen(false)}
      />
    </div>
  );
};

export default SidePanelApp;
