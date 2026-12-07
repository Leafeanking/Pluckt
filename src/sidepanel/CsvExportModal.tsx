import type React from 'react';
import { useMemo, useState } from 'react';
import { DownloadIcon, PlucktMarkIcon } from '../components/Icons';
import type {
  ApplicationRecord,
  CsvDateRange,
  CsvDescriptionMode,
  CsvRangePreset,
  TrackerSettings,
} from '../types';
import * as csvUtils from '../utils/csv';
import { formatLocalIsoDate } from '../utils/week';

export interface CsvExportModalProps {
  isOpen: boolean;
  applications: ApplicationRecord[];
  settings: TrackerSettings;
  referenceTodayIso?: string;
  onClose: () => void;
}

export const CsvExportModal: React.FC<CsvExportModalProps> = ({
  isOpen,
  applications,
  settings,
  referenceTodayIso,
  onClose,
}) => {
  const todayIso = referenceTodayIso ?? formatLocalIsoDate(new Date());
  const [preset, setPreset] = useState<CsvRangePreset>('this_week');
  const [customStart, setCustomStart] = useState(todayIso);
  const [customEnd, setCustomEnd] = useState(todayIso);
  const [descriptionMode, setDescriptionMode] = useState<CsvDescriptionMode>(
    settings.defaultCsvDescriptionMode,
  );

  const range: CsvDateRange = useMemo(
    () =>
      preset === 'custom'
        ? { preset, startDate: customStart, endDate: customEnd }
        : { preset },
    [preset, customStart, customEnd],
  );

  const { filtered, startDate, endDate } = useMemo(
    () =>
      csvUtils.filterApplicationsByDateRange(
        applications,
        range,
        settings,
        referenceTodayIso,
      ),
    [applications, range, settings, referenceTodayIso],
  );

  if (!isOpen) return null;

  const handleDownload = () => {
    const csv = csvUtils.buildApplicationsCsv(filtered, {
      descriptionMode,
      weekStartDay: settings.weekStartDay,
    });
    const filename = csvUtils.buildCsvFilename(startDate, endDate);
    csvUtils.triggerFileDownload(csv, filename, 'text/csv;charset=utf-8;');
    onClose();
  };

  return (
    <div className="pluckt-modal-backdrop" role="presentation">
      <div
        className="pluckt-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="csv-export-title"
      >
        <div className="pluckt-modal-header">
          <div className="pluckt-brand">
            <PlucktMarkIcon size={20} className="pluckt-brand-icon" />
            <h2 id="csv-export-title" className="pluckt-modal-title">
              Export Applications CSV
            </h2>
          </div>
        </div>

        <div className="pluckt-form">
          <div className="pluckt-field">
            <label className="pluckt-label" htmlFor="csv-date-range">
              Date Range
            </label>
            <select
              id="csv-date-range"
              className="pluckt-select"
              value={preset}
              onChange={(e) => setPreset(e.target.value as CsvRangePreset)}
            >
              <option value="this_week">This Week</option>
              <option value="last_week">Last Week</option>
              <option value="last_4_weeks">Last 4 Weeks</option>
              <option value="custom">Custom Date Range</option>
              <option value="all">All Logged Applications</option>
            </select>
          </div>

          {preset === 'custom' && (
            <div className="pluckt-field-row">
              <div className="pluckt-field">
                <label className="pluckt-label" htmlFor="csv-custom-start">
                  Start Date
                </label>
                <input
                  id="csv-custom-start"
                  type="date"
                  className="pluckt-input tabular-nums"
                  value={customStart}
                  onChange={(e) => setCustomStart(e.target.value)}
                />
              </div>
              <div className="pluckt-field">
                <label className="pluckt-label" htmlFor="csv-custom-end">
                  End Date
                </label>
                <input
                  id="csv-custom-end"
                  type="date"
                  className="pluckt-input tabular-nums"
                  value={customEnd}
                  onChange={(e) => setCustomEnd(e.target.value)}
                />
              </div>
            </div>
          )}

          <div className="pluckt-field">
            <label className="pluckt-label" htmlFor="csv-description-mode">
              Description Column
            </label>
            <select
              id="csv-description-mode"
              className="pluckt-select"
              value={descriptionMode}
              onChange={(e) =>
                setDescriptionMode(e.target.value as CsvDescriptionMode)
              }
            >
              <option value="summary">Single-line Summary (Recommended)</option>
              <option value="full">Full Job Description</option>
              <option value="none">Omit Job Description</option>
            </select>
          </div>

          <div className="pluckt-banner pluckt-banner--info">
            <div className="pluckt-banner-head">
              <span className="tabular-nums">
                {filtered.length}{' '}
                {filtered.length === 1 ? 'application' : 'applications'} selected
              </span>
              <span className="tabular-nums">
                {startDate} → {endDate}
              </span>
            </div>
            <p>
              Exports UTF-8 BOM RFC-4180 CSV ready for Excel and Google Sheets.
            </p>
          </div>
        </div>

        <div className="pluckt-modal-footer">
          <button
            type="button"
            className="pluckt-btn pluckt-btn--ghost"
            onClick={onClose}
          >
            Cancel
          </button>
          <button
            type="button"
            className="pluckt-btn pluckt-btn--primary"
            onClick={handleDownload}
          >
            <DownloadIcon size={14} />
            <span>Download CSV</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default CsvExportModal;
