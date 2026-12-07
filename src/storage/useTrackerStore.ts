import type {
  ApplicationRecord,
  BackupImportMode,
  BackupImportResult,
  CreateApplicationInput,
  TrackerSettings,
  UpdateApplicationPatch,
  WeekGroup,
  WeekProgress,
} from '../types';

export interface UseTrackerStoreResult {
  applications: ApplicationRecord[];
  settings: TrackerSettings;
  weekGroups: WeekGroup[];
  currentWeekProgress: WeekProgress;
  loading: boolean;
  error: string | null;
  createApplication: (input: CreateApplicationInput) => Promise<ApplicationRecord>;
  updateApplication: (
    id: string,
    patch: UpdateApplicationPatch,
  ) => Promise<ApplicationRecord>;
  deleteApplication: (id: string) => Promise<void>;
  updateSettings: (patch: Partial<TrackerSettings>) => Promise<TrackerSettings>;
  exportBackupJson: () => Promise<string>;
  importBackupJson: (
    jsonText: string,
    mode?: BackupImportMode,
  ) => Promise<BackupImportResult>;
  refresh: () => Promise<void>;
}

export function useTrackerStore(): UseTrackerStoreResult {
  throw new Error('CONTRACT_NOT_IMPLEMENTED: useTrackerStore');
}
