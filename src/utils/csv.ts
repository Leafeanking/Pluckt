import type {
  ApplicationRecord,
  CsvDateRange,
  CsvExportOptions,
  TrackerSettings,
} from '../types';
import {
  formatLocalIsoDate,
  getWeekBounds,
  parseLocalIsoDate,
} from './week';

const FORMULA_TRIGGER_REGEX = /^[=+\-@\t\r]/;

export function summarizeDescription(
  rawDescription: string,
  maxLength = 240,
): string {
  if (!rawDescription) return '';
  const collapsed = rawDescription.replace(/\s+/g, ' ').trim();
  if (collapsed.length <= maxLength) {
    return collapsed;
  }
  if (maxLength <= 1) {
    return '…'.slice(0, Math.max(0, maxLength));
  }
  return `${collapsed.slice(0, maxLength - 1).trimEnd()}…`;
}

export function escapeCsvCell(value: string): string {
  const str = value ?? '';
  const neutralized = FORMULA_TRIGGER_REGEX.test(str) ? `'${str}` : str;
  if (/[",\r\n]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

function addDaysToIso(isoDate: string, days: number): string {
  const parsed = parseLocalIsoDate(isoDate);
  const shifted = new Date(
    parsed.getFullYear(),
    parsed.getMonth(),
    parsed.getDate() + days,
    0,
    0,
    0,
    0,
  );
  return formatLocalIsoDate(shifted);
}

export function filterApplicationsByDateRange(
  applications: ApplicationRecord[],
  range: CsvDateRange,
  settings: TrackerSettings,
  referenceTodayIso?: string,
): { filtered: ApplicationRecord[]; startDate: string; endDate: string } {
  const todayIso = referenceTodayIso ?? formatLocalIsoDate(new Date());
  const currentWeek = getWeekBounds(todayIso, settings.weekStartDay);

  let startDate = '';
  let endDate = '';

  switch (range.preset) {
    case 'this_week': {
      startDate = currentWeek.weekStart;
      endDate = currentWeek.weekEnd;
      break;
    }
    case 'last_week': {
      startDate = addDaysToIso(currentWeek.weekStart, -7);
      endDate = addDaysToIso(currentWeek.weekStart, -1);
      break;
    }
    case 'last_4_weeks': {
      startDate = addDaysToIso(currentWeek.weekStart, -21);
      endDate = currentWeek.weekEnd;
      break;
    }
    case 'custom': {
      startDate = range.startDate?.trim() || currentWeek.weekStart;
      endDate = range.endDate?.trim() || currentWeek.weekEnd;
      if (startDate > endDate) {
        [startDate, endDate] = [endDate, startDate];
      }
      break;
    }
    case 'all': {
      const sortedDates = applications
        .map((a) => a.dateApplied)
        .filter(Boolean)
        .sort();
      startDate = sortedDates[0] ?? todayIso;
      endDate = sortedDates[sortedDates.length - 1] ?? todayIso;
      const filtered = [...applications].sort((a, b) =>
        a.dateApplied.localeCompare(b.dateApplied),
      );
      return { filtered, startDate, endDate };
    }
  }

  const filtered = applications
    .filter((app) => app.dateApplied >= startDate && app.dateApplied <= endDate)
    .sort((a, b) => a.dateApplied.localeCompare(b.dateApplied));

  return { filtered, startDate, endDate };
}

export function buildApplicationsCsv(
  applications: ApplicationRecord[],
  options: CsvExportOptions,
): string {
  const baseHeaders = [
    'Date Applied',
    'Week',
    'Company',
    'Job Title',
    'Location',
    'Application Method / Source',
    'Status',
    'Salary Range',
    'Contact Info',
    'URL',
    'Notes',
  ];

  const headers =
    options.descriptionMode === 'none'
      ? baseHeaders
      : [...baseHeaders, 'Job Description'];

  const rows: string[] = [headers.map(escapeCsvCell).join(',')];

  for (const app of applications) {
    const weekBounds = getWeekBounds(app.dateApplied, options.weekStartDay);
    const weekSpan = `${weekBounds.weekStart} to ${weekBounds.weekEnd}`;

    const cells = [
      app.dateApplied,
      weekSpan,
      app.company,
      app.jobTitle,
      app.location,
      app.sourceMethod,
      app.status,
      app.salary,
      app.contactInfo,
      app.url,
      app.notes,
    ];

    if (options.descriptionMode === 'summary') {
      const summary =
        app.descriptionSummary?.trim() ||
        summarizeDescription(app.description);
      cells.push(summary);
    } else if (options.descriptionMode === 'full') {
      cells.push(app.description);
    }

    rows.push(cells.map(escapeCsvCell).join(','));
  }

  return `\uFEFF${rows.join('\r\n')}`;
}

export function buildCsvFilename(startDate: string, endDate: string): string {
  return `pluckt-applications_${startDate}_to_${endDate}.csv`;
}

export function triggerFileDownload(
  content: string,
  filename: string,
  mimeType: string,
): void {
  const blob = new Blob([content], { type: mimeType });
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}
