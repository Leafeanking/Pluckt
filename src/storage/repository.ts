import type {
  ApplicationRecord,
  BackupImportMode,
  BackupImportResult,
  CreateApplicationInput,
  TrackerSettings,
  UpdateApplicationPatch,
} from '../types';

export async function getApplications(): Promise<ApplicationRecord[]> {
  throw new Error('CONTRACT_NOT_IMPLEMENTED: repository.getApplications');
}

export async function getSettings(): Promise<TrackerSettings> {
  throw new Error('CONTRACT_NOT_IMPLEMENTED: repository.getSettings');
}

export async function updateSettings(
  _patch: Partial<TrackerSettings>,
): Promise<TrackerSettings> {
  throw new Error('CONTRACT_NOT_IMPLEMENTED: repository.updateSettings');
}

export async function findDuplicateByUrl(
  _rawUrl: string,
): Promise<ApplicationRecord | null> {
  throw new Error('CONTRACT_NOT_IMPLEMENTED: repository.findDuplicateByUrl');
}

export async function createApplication(
  _input: CreateApplicationInput,
): Promise<ApplicationRecord> {
  throw new Error('CONTRACT_NOT_IMPLEMENTED: repository.createApplication');
}

export async function updateApplication(
  _id: string,
  _patch: UpdateApplicationPatch,
): Promise<ApplicationRecord> {
  throw new Error('CONTRACT_NOT_IMPLEMENTED: repository.updateApplication');
}

export async function deleteApplication(_id: string): Promise<void> {
  throw new Error('CONTRACT_NOT_IMPLEMENTED: repository.deleteApplication');
}

export async function exportBackupJson(): Promise<string> {
  throw new Error('CONTRACT_NOT_IMPLEMENTED: repository.exportBackupJson');
}

export async function importBackupJson(
  _jsonText: string,
  _mode?: BackupImportMode,
): Promise<BackupImportResult> {
  throw new Error('CONTRACT_NOT_IMPLEMENTED: repository.importBackupJson');
}
