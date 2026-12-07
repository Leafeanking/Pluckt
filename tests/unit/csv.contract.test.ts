import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '../../src/types';
import {
  buildApplicationsCsv,
  buildCsvFilename,
  escapeCsvCell,
  filterApplicationsByDateRange,
  summarizeDescription,
} from '../../src/utils/csv';
import { makeApplicationRecord } from '../fixtures/records';

/** Strict RFC-4180 CSV parser used to verify round-trip spreadsheet correctness */
function parseRfc4180Csv(csvWithoutBom: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < csvWithoutBom.length; i++) {
    const ch = csvWithoutBom[i];
    if (inQuotes) {
      if (ch === '"') {
        if (csvWithoutBom[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\r' && csvWithoutBom[i + 1] === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
      i += 1;
    } else if (ch === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

describe('CSV Export & Date Range Contract (SPEC §6.1, §6.2)', () => {
  it('collapses whitespace and truncates cleanly in summarizeDescription', () => {
    const raw = 'First line.\n\n  Second\t\tline with   spaces.';
    expect(summarizeDescription(raw, 240)).toBe(
      'First line. Second line with spaces.',
    );

    const long = 'Word '.repeat(100);
    const short = summarizeDescription(long, 100);
    expect(short.length).toBeLessThanOrEqual(100);
    expect(short.endsWith('…') || short.endsWith('...')).toBe(true);
  });

  it('escapes commas, quotes, newlines, and neutralizes spreadsheet formula injection in escapeCsvCell', () => {
    expect(escapeCsvCell('Acme, Inc.')).toBe('"Acme, Inc."');
    expect(escapeCsvCell('Senior "Core" Engineer')).toBe(
      '"Senior ""Core"" Engineer"',
    );
    expect(escapeCsvCell('Line 1\nLine 2')).toBe('"Line 1\nLine 2"');

    // Spreadsheet formula-injection prefixes (=, +, -, @) must be neutralized
    const formulaCell = escapeCsvCell('=HYPERLINK("http://evil.example")');
    expect(formulaCell.startsWith('=')).toBe(false);
    expect(formulaCell.startsWith('"=')).toBe(false);
    expect(escapeCsvCell('@attacker').startsWith('@')).toBe(false);
  });

  it('filters applications accurately across this_week, last_week, last_4_weeks, custom, and all presets', () => {
    const apps = [
      makeApplicationRecord({ id: 'old', dateApplied: '2026-10-15' }),
      makeApplicationRecord({ id: 'w-minus-3', dateApplied: '2026-11-18' }), // week Nov 15–21
      makeApplicationRecord({ id: 'last-week', dateApplied: '2026-12-03' }), // week Nov 29–Dec 5
      makeApplicationRecord({ id: 'this-week-1', dateApplied: '2026-12-06' }), // week Dec 6–12
      makeApplicationRecord({ id: 'this-week-2', dateApplied: '2026-12-12' }), // week Dec 6–12
    ];
    const today = '2026-12-09';

    const thisWeek = filterApplicationsByDateRange(
      apps,
      { preset: 'this_week' },
      DEFAULT_SETTINGS,
      today,
    );
    expect(thisWeek.startDate).toBe('2026-12-06');
    expect(thisWeek.endDate).toBe('2026-12-12');
    expect(thisWeek.filtered.map((a) => a.id)).toEqual([
      'this-week-1',
      'this-week-2',
    ]);

    const lastWeek = filterApplicationsByDateRange(
      apps,
      { preset: 'last_week' },
      DEFAULT_SETTINGS,
      today,
    );
    expect(lastWeek.startDate).toBe('2026-11-29');
    expect(lastWeek.endDate).toBe('2026-12-05');
    expect(lastWeek.filtered.map((a) => a.id)).toEqual(['last-week']);

    const last4 = filterApplicationsByDateRange(
      apps,
      { preset: 'last_4_weeks' },
      DEFAULT_SETTINGS,
      today,
    );
    expect(last4.startDate).toBe('2026-11-15');
    expect(last4.endDate).toBe('2026-12-12');
    expect(last4.filtered.map((a) => a.id)).toEqual([
      'w-minus-3',
      'last-week',
      'this-week-1',
      'this-week-2',
    ]);

    const custom = filterApplicationsByDateRange(
      apps,
      { preset: 'custom', startDate: '2026-12-03', endDate: '2026-12-06' },
      DEFAULT_SETTINGS,
      today,
    );
    expect(custom.filtered.map((a) => a.id)).toEqual([
      'last-week',
      'this-week-1',
    ]);

    const all = filterApplicationsByDateRange(
      apps,
      { preset: 'all' },
      DEFAULT_SETTINGS,
      today,
    );
    expect(all.filtered).toHaveLength(5);
  });

  it('builds UTF-8 BOM RFC-4180 CSV with exact headers and summary/full/none description modes', () => {
    const record = makeApplicationRecord({
      dateApplied: '2026-12-07',
      company: 'Acme, "Global" Inc.',
      jobTitle: 'Staff Engineer',
      location: 'Remote',
      sourceMethod: 'Online - LinkedIn',
      status: 'Applied',
      salary: '$150,000 - $180,000',
      contactInfo: 'hr@acme.example.com',
      url: 'https://linkedin.com/jobs/view/1',
      notes: 'Referred by Alex\nFollow up Friday',
      description: 'Full description line 1.\nFull description line 2.',
      descriptionSummary: 'Full description line 1. Full description line 2.',
    });

    const summaryCsv = buildApplicationsCsv([record], {
      descriptionMode: 'summary',
      weekStartDay: 0,
    });
    expect(summaryCsv.startsWith('\uFEFF')).toBe(true);

    const summaryRows = parseRfc4180Csv(summaryCsv.slice(1));
    expect(summaryRows).toHaveLength(2);
    expect(summaryRows[0]).toEqual([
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
      'Job Description',
    ]);
    expect(summaryRows[1][1]).toBe('2026-12-06 to 2026-12-12');
    expect(summaryRows[1][2]).toBe('Acme, "Global" Inc.');
    expect(summaryRows[1][11]).toBe(
      'Full description line 1. Full description line 2.',
    );

    const fullCsv = buildApplicationsCsv([record], {
      descriptionMode: 'full',
      weekStartDay: 0,
    });
    const fullRows = parseRfc4180Csv(fullCsv.slice(1));
    expect(fullRows[1][11]).toBe(
      'Full description line 1.\nFull description line 2.',
    );

    const noneCsv = buildApplicationsCsv([record], {
      descriptionMode: 'none',
      weekStartDay: 0,
    });
    const noneRows = parseRfc4180Csv(noneCsv.slice(1));
    expect(noneRows[0]).toHaveLength(11);
    expect(noneRows[0]).not.toContain('Job Description');
    expect(noneRows[1]).toHaveLength(11);
  });

  it('formats CSV download filenames consistently per SPEC §6.2', () => {
    expect(buildCsvFilename('2026-12-06', '2026-12-12')).toBe(
      'pluckt-applications_2026-12-06_to_2026-12-12.csv',
    );
  });
});
