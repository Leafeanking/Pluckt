import type React from 'react';
import type { ApplicationRecord, TrackerSettings } from '../types';

export interface CsvExportModalProps {
  isOpen: boolean;
  applications: ApplicationRecord[];
  settings: TrackerSettings;
  referenceTodayIso?: string;
  onClose: () => void;
}

export const CsvExportModal: React.FC<CsvExportModalProps> = () => {
  return <div data-testid="contract-unimplemented">CsvExportModal</div>;
};

export default CsvExportModal;
