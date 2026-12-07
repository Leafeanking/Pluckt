import type React from 'react';
import type { BackupImportMode, BackupImportResult, TrackerSettings } from '../types';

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

export const SettingsModal: React.FC<SettingsModalProps> = () => {
  return <div data-testid="contract-unimplemented">SettingsModal</div>;
};

export default SettingsModal;
