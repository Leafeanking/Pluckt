import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  DEFAULT_SETTINGS,
  STORAGE_KEYS,
  type ApplicationRecord,
  type BackupImportMode,
  type BackupImportResult,
  type CreateApplicationInput,
  type TrackerSettings,
  type UpdateApplicationPatch,
  type WeekGroup,
  type WeekProgress,
} from '../types';
import {
  getCurrentWeekProgress,
  groupApplicationsByWeek,
} from '../utils/week';
import * as repo from './repository';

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

export function useTrackerStore(referenceTodayIso?: string): UseTrackerStoreResult {
  const [applications, setApplications] = useState<ApplicationRecord[]>([]);
  const [settings, setSettings] = useState<TrackerSettings>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const [apps, nextSettings] = await Promise.all([
        repo.getApplications(),
        repo.getSettings(),
      ]);
      setApplications(apps);
      setSettings(nextSettings);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load tracker data');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();

    const handleStorageChange = (
      changes: Record<string, chrome.storage.StorageChange>,
      areaName: string,
    ) => {
      if (areaName !== 'local') return;
      if (
        STORAGE_KEYS.APPLICATIONS in changes ||
        STORAGE_KEYS.SETTINGS in changes
      ) {
        void refresh();
      }
    };

    chrome.storage.onChanged.addListener(handleStorageChange);
    return () => {
      chrome.storage.onChanged.removeListener(handleStorageChange);
    };
  }, [refresh]);

  const weekGroups = useMemo(
    () => groupApplicationsByWeek(applications, settings, referenceTodayIso),
    [applications, settings, referenceTodayIso],
  );

  const currentWeekProgress = useMemo(
    () => getCurrentWeekProgress(applications, settings, referenceTodayIso),
    [applications, settings, referenceTodayIso],
  );

  const createApplication = useCallback(async (input: CreateApplicationInput) => {
    const created = await repo.createApplication(input);
    return created;
  }, []);

  const updateApplication = useCallback(
    async (id: string, patch: UpdateApplicationPatch) => {
      const updated = await repo.updateApplication(id, patch);
      return updated;
    },
    [],
  );

  const deleteApplication = useCallback(async (id: string) => {
    await repo.deleteApplication(id);
  }, []);

  const updateSettings = useCallback(async (patch: Partial<TrackerSettings>) => {
    const next = await repo.updateSettings(patch);
    return next;
  }, []);

  const exportBackupJson = useCallback(async () => {
    return repo.exportBackupJson();
  }, []);

  const importBackupJson = useCallback(
    async (jsonText: string, mode?: BackupImportMode) => {
      return repo.importBackupJson(jsonText, mode);
    },
    [],
  );

  return {
    applications,
    settings,
    weekGroups,
    currentWeekProgress,
    loading,
    error,
    createApplication,
    updateApplication,
    deleteApplication,
    updateSettings,
    exportBackupJson,
    importBackupJson,
    refresh,
  };
}
