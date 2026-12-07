import { getApplications, getSettings } from '../storage/repository';
import { STORAGE_KEYS } from '../types';
import { getCurrentWeekProgress } from '../utils/week';

export const WEEK_ROLLOVER_ALARM = 'week-rollover';
export const OPEN_DRAWER_MENU_ID = 'open-pluckt-drawer';
export const BADGE_COLOR_IN_PROGRESS = '#2563EB';
export const BADGE_COLOR_GOAL_MET = '#16A34A';

export async function refreshToolbarBadge(
  referenceTodayIso?: string,
): Promise<void> {
  try {
    const [applications, settings] = await Promise.all([
      getApplications(),
      getSettings(),
    ]);
    const progress = getCurrentWeekProgress(
      applications,
      settings,
      referenceTodayIso,
    );
    await Promise.all([
      chrome.action.setBadgeText({ text: String(progress.count) }),
      chrome.action.setBadgeBackgroundColor({
        color: progress.goalMet ? BADGE_COLOR_GOAL_MET : BADGE_COLOR_IN_PROGRESS,
      }),
    ]);
  } catch (err) {
    console.warn('Pluckt: failed to refresh toolbar badge', err);
  }
}

async function ensureContextMenuAndAlarm(): Promise<void> {
  try {
    await chrome.contextMenus.removeAll();
    chrome.contextMenus.create({
      id: OPEN_DRAWER_MENU_ID,
      title: 'Open Pluckt Drawer',
      contexts: ['action'],
    });
  } catch (err) {
    console.warn('Pluckt: failed to register context menu', err);
  }

  try {
    await chrome.alarms.create(WEEK_ROLLOVER_ALARM, {
      periodInMinutes: 60,
    });
  } catch (err) {
    console.warn('Pluckt: failed to create week-rollover alarm', err);
  }
}

async function openSidePanelFromTab(tab?: chrome.tabs.Tab): Promise<void> {
  try {
    if (tab?.windowId !== undefined) {
      await chrome.sidePanel.open({ windowId: tab.windowId });
      return;
    }
    const win = await chrome.windows.getLastFocused();
    if (win.id !== undefined) {
      await chrome.sidePanel.open({ windowId: win.id });
    }
  } catch (err) {
    console.warn('Pluckt: failed to open side panel', err);
  }
}

export function registerServiceWorkerListeners(): void {
  chrome.runtime.onInstalled.addListener(async () => {
    await ensureContextMenuAndAlarm();
    await refreshToolbarBadge();
  });

  chrome.runtime.onStartup.addListener(async () => {
    await ensureContextMenuAndAlarm();
    await refreshToolbarBadge();
  });

  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== 'local') return;
    if (
      STORAGE_KEYS.APPLICATIONS in changes ||
      STORAGE_KEYS.SETTINGS in changes
    ) {
      void refreshToolbarBadge();
    }
  });

  chrome.alarms.onAlarm.addListener(async (alarm) => {
    if (alarm.name === WEEK_ROLLOVER_ALARM) {
      await refreshToolbarBadge();
    }
  });

  chrome.contextMenus.onClicked.addListener(async (info, tab) => {
    if (info.menuItemId === OPEN_DRAWER_MENU_ID) {
      await openSidePanelFromTab(tab);
    }
  });
}

if (
  typeof chrome !== 'undefined' &&
  chrome.runtime?.onInstalled &&
  !(import.meta as unknown as { env?: { VITEST?: boolean } }).env?.VITEST
) {
  registerServiceWorkerListeners();
}
