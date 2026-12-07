import {
  APPLICATION_STATUSES,
  CURRENT_SCHEMA_VERSION,
  DEFAULT_SETTINGS,
  STORAGE_KEYS,
  type ApplicationRecord,
  type ApplicationStatus,
  type BackupImportMode,
  type BackupImportResult,
  type CreateApplicationInput,
  type TrackerBackupPayload,
  type TrackerSettings,
  type UpdateApplicationPatch,
} from '../types';
import { summarizeDescription } from '../utils/csv';
import {
  cleanJobUrl,
  detectSourceMethod,
  normalizeJobUrl,
} from '../utils/url';
import { formatLocalIsoDate } from '../utils/week';

function generateUuidV4(): string {
  if (
    typeof globalThis.crypto !== 'undefined' &&
    typeof globalThis.crypto.randomUUID === 'function'
  ) {
    return globalThis.crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  if (typeof globalThis.crypto !== 'undefined' && globalThis.crypto.getRandomValues) {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 16; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function sanitizeSettings(raw: unknown): TrackerSettings {
  const obj =
    raw && typeof raw === 'object' ? (raw as Partial<TrackerSettings>) : {};
  const weekStartDay = obj.weekStartDay === 1 ? 1 : 0;
  const rawGoal = Number(obj.weeklyGoal);
  const weeklyGoal = Number.isFinite(rawGoal)
    ? Math.min(50, Math.max(1, Math.round(rawGoal)))
    : DEFAULT_SETTINGS.weeklyGoal;
  const defaultCsvDescriptionMode =
    obj.defaultCsvDescriptionMode === 'full' ||
    obj.defaultCsvDescriptionMode === 'none' ||
    obj.defaultCsvDescriptionMode === 'summary'
      ? obj.defaultCsvDescriptionMode
      : DEFAULT_SETTINGS.defaultCsvDescriptionMode;
  const weekSortOrder = obj.weekSortOrder === 'asc' ? 'asc' : 'desc';

  return {
    weekStartDay,
    weeklyGoal,
    defaultCsvDescriptionMode,
    weekSortOrder,
  };
}

function isValidStatus(status: unknown): status is ApplicationStatus {
  return (
    typeof status === 'string' &&
    (APPLICATION_STATUSES as readonly string[]).includes(status)
  );
}

function isValidRecordShape(raw: unknown): raw is ApplicationRecord {
  if (!raw || typeof raw !== 'object') return false;
  const rec = raw as Record<string, unknown>;
  return (
    typeof rec.id === 'string' &&
    rec.id.trim().length > 0 &&
    typeof rec.company === 'string' &&
    typeof rec.jobTitle === 'string' &&
    typeof rec.dateApplied === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(rec.dateApplied) &&
    isValidStatus(rec.status)
  );
}

function normalizeRecord(raw: ApplicationRecord): ApplicationRecord {
  const url = raw.url ? cleanJobUrl(raw.url) : '';
  const normalizedUrl = url ? normalizeJobUrl(url) : '';
  const description = raw.description ?? '';
  const descriptionSummary =
    raw.descriptionSummary?.trim() || summarizeDescription(description);
  const now = Date.now();
  return {
    id: raw.id,
    company: raw.company.trim(),
    jobTitle: raw.jobTitle.trim(),
    location: (raw.location ?? '').trim(),
    dateApplied: raw.dateApplied,
    sourceMethod:
      (raw.sourceMethod ?? '').trim() ||
      (url ? detectSourceMethod(url) : 'Manual Entry'),
    status: raw.status,
    url,
    normalizedUrl,
    description,
    descriptionSummary,
    salary: (raw.salary ?? '').trim(),
    contactInfo: (raw.contactInfo ?? '').trim(),
    notes: raw.notes ?? '',
    createdAt: typeof raw.createdAt === 'number' ? raw.createdAt : now,
    updatedAt: typeof raw.updatedAt === 'number' ? raw.updatedAt : now,
  };
}

export async function getApplications(): Promise<ApplicationRecord[]> {
  const stored = await chrome.storage.local.get(STORAGE_KEYS.APPLICATIONS);
  const list = stored[STORAGE_KEYS.APPLICATIONS];
  if (!Array.isArray(list)) return [];
  return list as ApplicationRecord[];
}

export async function getSettings(): Promise<TrackerSettings> {
  const stored = await chrome.storage.local.get(STORAGE_KEYS.SETTINGS);
  const raw = stored[STORAGE_KEYS.SETTINGS];
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_SETTINGS };
  }
  return sanitizeSettings(raw);
}

export async function updateSettings(
  patch: Partial<TrackerSettings>,
): Promise<TrackerSettings> {
  const current = await getSettings();
  const next = sanitizeSettings({ ...current, ...patch });
  await chrome.storage.local.set({
    [STORAGE_KEYS.SCHEMA_VERSION]: CURRENT_SCHEMA_VERSION,
    [STORAGE_KEYS.SETTINGS]: next,
  });
  return next;
}

export async function findDuplicateByUrl(
  rawUrl: string,
): Promise<ApplicationRecord | null> {
  if (!rawUrl || !rawUrl.trim()) return null;
  const targetNormalized = normalizeJobUrl(rawUrl);
  if (!targetNormalized) return null;
  const apps = await getApplications();
  return (
    apps.find(
      (app) =>
        app.normalizedUrl === targetNormalized ||
        (app.url && normalizeJobUrl(app.url) === targetNormalized),
    ) ?? null
  );
}

export async function createApplication(
  input: CreateApplicationInput,
): Promise<ApplicationRecord> {
  const company = input.company.trim();
  const jobTitle = input.jobTitle.trim();
  if (!company) {
    throw new Error('Company is required');
  }
  if (!jobTitle) {
    throw new Error('Job Title is required');
  }

  const rawUrl = (input.url ?? '').trim();
  const cleanedUrl = rawUrl ? cleanJobUrl(rawUrl) : '';
  const normalizedUrl = cleanedUrl ? normalizeJobUrl(cleanedUrl) : '';
  const description = input.description ?? '';
  const descriptionSummary =
    input.descriptionSummary?.trim() || summarizeDescription(description);
  const sourceMethod =
    input.sourceMethod?.trim() ||
    (cleanedUrl ? detectSourceMethod(cleanedUrl) : 'Manual Entry');
  const dateApplied = input.dateApplied?.trim() || formatLocalIsoDate(new Date());
  const status: ApplicationStatus = input.status ?? 'Applied';
  const now = Date.now();

  const record: ApplicationRecord = {
    id: generateUuidV4(),
    company,
    jobTitle,
    location: (input.location ?? '').trim(),
    dateApplied,
    sourceMethod,
    status,
    url: cleanedUrl,
    normalizedUrl,
    description,
    descriptionSummary,
    salary: (input.salary ?? '').trim(),
    contactInfo: (input.contactInfo ?? '').trim(),
    notes: input.notes ?? '',
    createdAt: now,
    updatedAt: now,
  };

  const existing = await getApplications();
  await chrome.storage.local.set({
    [STORAGE_KEYS.SCHEMA_VERSION]: CURRENT_SCHEMA_VERSION,
    [STORAGE_KEYS.APPLICATIONS]: [record, ...existing],
  });

  return record;
}

export async function updateApplication(
  id: string,
  patch: UpdateApplicationPatch,
): Promise<ApplicationRecord> {
  const existing = await getApplications();
  const index = existing.findIndex((item) => item.id === id);
  if (index === -1) {
    throw new Error(`Application record not found: ${id}`);
  }

  const current = existing[index];
  const nextUrl =
    patch.url !== undefined ? cleanJobUrl(patch.url) : current.url;
  const nextNormalizedUrl = nextUrl ? normalizeJobUrl(nextUrl) : '';
  const nextDescription =
    patch.description !== undefined ? patch.description : current.description;
  const nextSummary =
    patch.descriptionSummary !== undefined
      ? patch.descriptionSummary.trim()
      : patch.description !== undefined
        ? summarizeDescription(nextDescription)
        : current.descriptionSummary;

  const updated: ApplicationRecord = {
    ...current,
    ...patch,
    company:
      patch.company !== undefined ? patch.company.trim() : current.company,
    jobTitle:
      patch.jobTitle !== undefined ? patch.jobTitle.trim() : current.jobTitle,
    location:
      patch.location !== undefined ? patch.location.trim() : current.location,
    sourceMethod:
      patch.sourceMethod !== undefined
        ? patch.sourceMethod.trim()
        : current.sourceMethod,
    salary: patch.salary !== undefined ? patch.salary.trim() : current.salary,
    contactInfo:
      patch.contactInfo !== undefined
        ? patch.contactInfo.trim()
        : current.contactInfo,
    url: nextUrl,
    normalizedUrl: nextNormalizedUrl,
    description: nextDescription,
    descriptionSummary: nextSummary,
    createdAt: current.createdAt,
    updatedAt: Math.max(Date.now(), current.updatedAt),
  };

  const nextList = [...existing];
  nextList[index] = updated;

  await chrome.storage.local.set({
    [STORAGE_KEYS.SCHEMA_VERSION]: CURRENT_SCHEMA_VERSION,
    [STORAGE_KEYS.APPLICATIONS]: nextList,
  });

  return updated;
}

export async function deleteApplication(id: string): Promise<void> {
  const existing = await getApplications();
  const filtered = existing.filter((item) => item.id !== id);
  await chrome.storage.local.set({
    [STORAGE_KEYS.SCHEMA_VERSION]: CURRENT_SCHEMA_VERSION,
    [STORAGE_KEYS.APPLICATIONS]: filtered,
  });
}

export async function exportBackupJson(): Promise<string> {
  const [applications, settings] = await Promise.all([
    getApplications(),
    getSettings(),
  ]);
  const payload: TrackerBackupPayload = {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    settings,
    applications,
  };
  return JSON.stringify(payload, null, 2);
}

export async function importBackupJson(
  jsonText: string,
  mode: BackupImportMode = 'merge',
): Promise<BackupImportResult> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new Error('Invalid JSON backup file');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Backup payload must be a JSON object');
  }

  const payload = parsed as Partial<TrackerBackupPayload>;
  if (typeof payload.schemaVersion !== 'number' || payload.schemaVersion < 1) {
    throw new Error('Unsupported or missing backup schemaVersion');
  }
  if (!Array.isArray(payload.applications)) {
    throw new Error('Backup payload missing valid applications array');
  }

  const incomingApps: ApplicationRecord[] = [];
  for (const item of payload.applications) {
    if (!isValidRecordShape(item)) {
      throw new Error('Backup contains malformed application record');
    }
    incomingApps.push(normalizeRecord(item));
  }

  const nextSettings = payload.settings
    ? sanitizeSettings(payload.settings)
    : await getSettings();

  if (mode === 'replace') {
    await chrome.storage.local.set({
      [STORAGE_KEYS.SCHEMA_VERSION]: CURRENT_SCHEMA_VERSION,
      [STORAGE_KEYS.APPLICATIONS]: incomingApps,
      [STORAGE_KEYS.SETTINGS]: nextSettings,
    });
    return {
      importedCount: incomingApps.length,
      updatedCount: 0,
      totalCount: incomingApps.length,
    };
  }

  // Merge mode: match by id, update if incoming.updatedAt >= existing.updatedAt
  const existingApps = await getApplications();
  const byId = new Map<string, ApplicationRecord>();
  for (const app of existingApps) {
    byId.set(app.id, app);
  }

  let importedCount = 0;
  let updatedCount = 0;

  for (const incoming of incomingApps) {
    const existing = byId.get(incoming.id);
    if (!existing) {
      byId.set(incoming.id, incoming);
      importedCount += 1;
    } else if (incoming.updatedAt >= existing.updatedAt) {
      byId.set(incoming.id, incoming);
      updatedCount += 1;
    }
  }

  const mergedList = [...byId.values()];
  await chrome.storage.local.set({
    [STORAGE_KEYS.SCHEMA_VERSION]: CURRENT_SCHEMA_VERSION,
    [STORAGE_KEYS.APPLICATIONS]: mergedList,
    [STORAGE_KEYS.SETTINGS]: nextSettings,
  });

  return {
    importedCount,
    updatedCount,
    totalCount: mergedList.length,
  };
}
