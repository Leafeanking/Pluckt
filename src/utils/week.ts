import type {
  ApplicationRecord,
  TrackerSettings,
  WeekBounds,
  WeekGroup,
  WeekProgress,
  WeekStartDay,
} from '../types';

export function parseLocalIsoDate(_isoDate: string): Date {
  throw new Error('CONTRACT_NOT_IMPLEMENTED: week.parseLocalIsoDate');
}

export function formatLocalIsoDate(_date?: Date): string {
  throw new Error('CONTRACT_NOT_IMPLEMENTED: week.formatLocalIsoDate');
}

export function getWeekBounds(
  _isoDate: string,
  _weekStartDay: WeekStartDay,
): WeekBounds {
  throw new Error('CONTRACT_NOT_IMPLEMENTED: week.getWeekBounds');
}

export function formatWeekLabel(_weekStart: string, _weekEnd: string): string {
  throw new Error('CONTRACT_NOT_IMPLEMENTED: week.formatWeekLabel');
}

export function getCurrentWeekProgress(
  _applications: ApplicationRecord[],
  _settings: TrackerSettings,
  _referenceTodayIso?: string,
): WeekProgress {
  throw new Error('CONTRACT_NOT_IMPLEMENTED: week.getCurrentWeekProgress');
}

export function groupApplicationsByWeek(
  _applications: ApplicationRecord[],
  _settings: TrackerSettings,
  _referenceTodayIso?: string,
): WeekGroup[] {
  throw new Error('CONTRACT_NOT_IMPLEMENTED: week.groupApplicationsByWeek');
}
