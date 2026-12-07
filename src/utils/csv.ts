import type {
  ApplicationRecord,
  CsvDateRange,
  CsvExportOptions,
  TrackerSettings,
} from '../types';

export function summarizeDescription(
  _rawDescription: string,
  _maxLength?: number,
): string {
  throw new Error('CONTRACT_NOT_IMPLEMENTED: csv.summarizeDescription');
}

export function escapeCsvCell(_value: string): string {
  throw new Error('CONTRACT_NOT_IMPLEMENTED: csv.escapeCsvCell');
}

export function filterApplicationsByDateRange(
  _applications: ApplicationRecord[],
  _range: CsvDateRange,
  _settings: TrackerSettings,
  _referenceTodayIso?: string,
): { filtered: ApplicationRecord[]; startDate: string; endDate: string } {
  throw new Error('CONTRACT_NOT_IMPLEMENTED: csv.filterApplicationsByDateRange');
}

export function buildApplicationsCsv(
  _applications: ApplicationRecord[],
  _options: CsvExportOptions,
): string {
  throw new Error('CONTRACT_NOT_IMPLEMENTED: csv.buildApplicationsCsv');
}

export function buildCsvFilename(_startDate: string, _endDate: string): string {
  throw new Error('CONTRACT_NOT_IMPLEMENTED: csv.buildCsvFilename');
}

export function triggerFileDownload(
  _content: string,
  _filename: string,
  _mimeType: string,
): void {
  throw new Error('CONTRACT_NOT_IMPLEMENTED: csv.triggerFileDownload');
}
