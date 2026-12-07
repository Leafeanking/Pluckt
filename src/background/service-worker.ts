export const WEEK_ROLLOVER_ALARM = 'week-rollover';
export const OPEN_DRAWER_MENU_ID = 'open-pluckt-drawer';
export const BADGE_COLOR_IN_PROGRESS = '#2563EB';
export const BADGE_COLOR_GOAL_MET = '#16A34A';

export async function refreshToolbarBadge(_referenceTodayIso?: string): Promise<void> {
  throw new Error('CONTRACT_NOT_IMPLEMENTED: service-worker.refreshToolbarBadge');
}

export function registerServiceWorkerListeners(): void {
  throw new Error(
    'CONTRACT_NOT_IMPLEMENTED: service-worker.registerServiceWorkerListeners',
  );
}
