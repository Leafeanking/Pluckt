export const APPLICATION_STATUSES = [
  'Applied',
  'Screening',
  'Interviewing',
  'Offer',
  'Rejected',
  'No Response',
] as const;

export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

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

export interface CreateApplicationInput {
  company: string;
  jobTitle: string;
  location?: string;
  dateApplied?: string;
  sourceMethod?: string;
  status?: ApplicationStatus;
  url?: string;
  description?: string;
  descriptionSummary?: string;
  salary?: string;
  contactInfo?: string;
  notes?: string;
}

export type UpdateApplicationPatch = Partial<
  Omit<ApplicationRecord, 'id' | 'createdAt' | 'updatedAt' | 'normalizedUrl'>
>;

export type WeekStartDay = 0 | 1; // 0 = Sunday (default), 1 = Monday
export type CsvDescriptionMode = 'summary' | 'full' | 'none';
export type WeekSortOrder = 'desc' | 'asc';

export interface TrackerSettings {
  /** Day of week an application week begins: 0 = Sunday (default), 1 = Monday */
  weekStartDay: WeekStartDay;
  /** Target number of job applications per week (default: 4, range: 1..50) */
  weeklyGoal: number;
  /** Default description column handling when exporting CSVs (default: 'summary') */
  defaultCsvDescriptionMode: CsvDescriptionMode;
  /** Default week sort order in the Side Panel drawer (default: 'desc' = newest week first) */
  weekSortOrder: WeekSortOrder;
}

export const DEFAULT_SETTINGS: TrackerSettings = {
  weekStartDay: 0,
  weeklyGoal: 4,
  defaultCsvDescriptionMode: 'summary',
  weekSortOrder: 'desc',
};

export const STORAGE_KEYS = {
  SCHEMA_VERSION: 'tracker_schema_version',
  APPLICATIONS: 'tracker_applications',
  SETTINGS: 'tracker_settings',
} as const;

export const CURRENT_SCHEMA_VERSION = 1;

export interface WeekBounds {
  weekStart: string;
  weekEnd: string;
  label: string;
}

export interface WeekProgress extends WeekBounds {
  count: number;
  goal: number;
  goalMet: boolean;
  progressPercent: number;
}

export interface WeekGroup extends WeekProgress {
  isCurrentWeek: boolean;
  applications: ApplicationRecord[];
}

export type ScrapeConfidence = 'high' | 'medium' | 'low';
export type ScrapeSourceTier = 'json-ld' | 'site-adapter' | 'heuristic' | 'ai-refined';

export interface ScrapeResult {
  company: string;
  jobTitle: string;
  location: string;
  description: string;
  descriptionSummary: string;
  salary: string;
  contactInfo: string;
  sourceMethod: string;
  url: string;
  normalizedUrl: string;
  confidence: ScrapeConfidence;
  needsAiRefinement: boolean;
  tier: ScrapeSourceTier;
  rawPageExcerpt: string;
}

export interface AiExtractedFields {
  company?: string;
  jobTitle?: string;
  location?: string;
  salary?: string;
  contactInfo?: string;
  descriptionSummary?: string;
}

export type CsvRangePreset = 'this_week' | 'last_week' | 'last_4_weeks' | 'custom' | 'all';

export interface CsvDateRange {
  preset: CsvRangePreset;
  startDate?: string;
  endDate?: string;
}

export interface CsvExportOptions {
  descriptionMode: CsvDescriptionMode;
  weekStartDay: WeekStartDay;
}

export interface TrackerBackupPayload {
  schemaVersion: number;
  exportedAt: string;
  settings: TrackerSettings;
  applications: ApplicationRecord[];
}

export type BackupImportMode = 'merge' | 'replace';

export interface BackupImportResult {
  importedCount: number;
  updatedCount: number;
  totalCount: number;
}
