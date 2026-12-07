import type React from 'react';
import { useEffect, useState } from 'react';
import { DownloadIcon, PlucktMarkIcon } from '../components/Icons';
import type {
  BackupImportMode,
  BackupImportResult,
  CsvDescriptionMode,
  TrackerSettings,
  WeekStartDay,
} from '../types';
import * as csvUtils from '../utils/csv';
import { formatLocalIsoDate } from '../utils/week';

export interface SettingsModalProps {
  isOpen: boolean;
  settings: TrackerSettings;
  onUpdateSettings: (patch: Partial<TrackerSettings>) => Promise<TrackerSettings>;
  onExportBackup: () => Promise<string>;
  onImportBackup: (
    jsonText: string,
    mode?: BackupImportMode,
  ) => Promise<BackupImportResult>;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  settings,
  onUpdateSettings,
  onExportBackup,
  onImportBackup,
  onClose,
}) => {
  const [weeklyGoal, setWeeklyGoal] = useState(String(settings.weeklyGoal));
  const [weekStartDay, setWeekStartDay] = useState<WeekStartDay>(
    settings.weekStartDay,
  );
  const [defaultCsvDescriptionMode, setDefaultCsvDescriptionMode] =
    useState<CsvDescriptionMode>(settings.defaultCsvDescriptionMode);
  const [importMode, setImportMode] = useState<BackupImportMode>('merge');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setWeeklyGoal(String(settings.weeklyGoal));
      setWeekStartDay(settings.weekStartDay);
      setDefaultCsvDescriptionMode(settings.defaultCsvDescriptionMode);
      setStatusMessage(null);
      setErrorMessage(null);
    }
  }, [isOpen, settings]);

  if (!isOpen) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMessage(null);
    try {
      const parsedGoal = Number(weeklyGoal);
      await onUpdateSettings({
        weeklyGoal: Number.isFinite(parsedGoal) ? parsedGoal : settings.weeklyGoal,
        weekStartDay,
        defaultCsvDescriptionMode,
      });
      onClose();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to save settings',
      );
    } finally {
      setSaving(false);
    }
  };

  const handleExportJson = async () => {
    setErrorMessage(null);
    try {
      const json = await onExportBackup();
      const todayIso = formatLocalIsoDate(new Date());
      csvUtils.triggerFileDownload(
        json,
        `pluckt-backup_${todayIso}.json`,
        'application/json;charset=utf-8;',
      );
      setStatusMessage('JSON backup downloaded.');
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Backup export failed',
      );
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const text = await file.text();
      const result = await onImportBackup(text, importMode);
      setStatusMessage(
        `Imported ${result.importedCount} new, updated ${result.updatedCount} (${result.totalCount} total).`,
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Invalid backup file',
      );
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="pluckt-modal-backdrop" role="presentation">
      <div
        className="pluckt-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-modal-title"
      >
        <div className="pluckt-modal-header">
          <div className="pluckt-brand">
            <PlucktMarkIcon size={20} className="pluckt-brand-icon" />
            <h2 id="settings-modal-title" className="pluckt-modal-title">
              Tracker Settings & Backup
            </h2>
          </div>
        </div>

        <form className="pluckt-form" onSubmit={(e) => void handleSave(e)}>
          <div className="pluckt-field-row">
            <div className="pluckt-field">
              <label className="pluckt-label" htmlFor="settings-weekly-goal">
                Weekly Goal (1–50)
              </label>
              <input
                id="settings-weekly-goal"
                className="pluckt-input tabular-nums"
                type="number"
                min={1}
                max={50}
                value={weeklyGoal}
                onChange={(e) => setWeeklyGoal(e.target.value)}
              />
            </div>

            <div className="pluckt-field">
              <label className="pluckt-label" htmlFor="settings-week-start">
                Week Starts On
              </label>
              <select
                id="settings-week-start"
                className="pluckt-select"
                value={weekStartDay}
                onChange={(e) =>
                  setWeekStartDay(Number(e.target.value) === 1 ? 1 : 0)
                }
              >
                <option value={0}>Sunday (Sun–Sat)</option>
                <option value={1}>Monday (Mon–Sun)</option>
              </select>
            </div>
          </div>

          <div className="pluckt-field">
            <label className="pluckt-label" htmlFor="settings-csv-mode">
              Default CSV Description Mode
            </label>
            <select
              id="settings-csv-mode"
              className="pluckt-select"
              value={defaultCsvDescriptionMode}
              onChange={(e) =>
                setDefaultCsvDescriptionMode(
                  e.target.value as CsvDescriptionMode,
                )
              }
            >
              <option value="summary">Single-line Summary</option>
              <option value="full">Full Job Description</option>
              <option value="none">Omit Description</option>
            </select>
          </div>

          <div
            className="pluckt-surface"
            style={{ background: 'var(--bg-subtle)', boxShadow: 'none' }}
          >
            <div className="pluckt-form">
              <span className="pluckt-label">Local JSON Backup & Restore</span>
              <div className="pluckt-field-row">
                <button
                  type="button"
                  className="pluckt-btn pluckt-btn--secondary"
                  onClick={() => void handleExportJson()}
                >
                  <DownloadIcon size={14} />
                  <span>Export JSON</span>
                </button>
                <select
                  aria-label="Backup import mode"
                  className="pluckt-select"
                  value={importMode}
                  onChange={(e) =>
                    setImportMode(e.target.value as BackupImportMode)
                  }
                >
                  <option value="merge">Merge by ID</option>
                  <option value="replace">Replace All</option>
                </select>
              </div>
              <label className="pluckt-field">
                <span className="pluckt-label">Import Backup (.json)</span>
                <input
                  type="file"
                  accept="application/json,.json"
                  onChange={(e) => void handleImportFile(e)}
                />
              </label>
            </div>
          </div>

          {statusMessage && (
            <div className="pluckt-banner pluckt-banner--success" role="status">
              {statusMessage}
            </div>
          )}

          {errorMessage && (
            <div className="pluckt-banner pluckt-banner--error" role="alert">
              {errorMessage}
            </div>
          )}

          <div className="pluckt-modal-footer">
            <button
              type="button"
              className="pluckt-btn pluckt-btn--ghost"
              onClick={onClose}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="pluckt-btn pluckt-btn--primary"
              disabled={saving}
            >
              {saving ? 'Saving...' : 'Save Settings'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default SettingsModal;
