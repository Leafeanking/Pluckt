import { describe, expect, it } from 'vitest';
import {
  BADGE_COLOR_GOAL_MET,
  BADGE_COLOR_IN_PROGRESS,
  OPEN_DRAWER_MENU_ID,
  refreshToolbarBadge,
  registerServiceWorkerListeners,
  WEEK_ROLLOVER_ALARM,
} from '../../src/background/service-worker';
import { DEFAULT_SETTINGS, STORAGE_KEYS } from '../../src/types';
import { formatLocalIsoDate } from '../../src/utils/week';
import { makeApplicationRecord } from '../fixtures/records';
import { chromeMock } from '../setup/vitest.setup';

describe('MV3 Background Service Worker Contract (ARCHITECTURE §2.3, SPEC §3)', () => {
  it('displays current week count and blue badge below weekly goal, green badge when goal is met', async () => {
    const today = '2026-12-09'; // week: 2026-12-06 to 2026-12-12
    chromeMock.seedStorage('local', {
      [STORAGE_KEYS.SETTINGS]: { ...DEFAULT_SETTINGS, weeklyGoal: 3 },
      [STORAGE_KEYS.APPLICATIONS]: [],
    });

    await refreshToolbarBadge(today);
    expect(chromeMock.getBadgeState()).toEqual({
      text: '0',
      backgroundColor: BADGE_COLOR_IN_PROGRESS,
    });

    // Seed 2 apps this week + 1 last week -> count should be 2 (below 3)
    chromeMock.seedStorage('local', {
      [STORAGE_KEYS.APPLICATIONS]: [
        makeApplicationRecord({ dateApplied: '2026-12-07' }),
        makeApplicationRecord({ dateApplied: '2026-12-08' }),
        makeApplicationRecord({ dateApplied: '2026-12-01' }),
      ],
    });
    await refreshToolbarBadge(today);
    expect(chromeMock.getBadgeState()).toEqual({
      text: '2',
      backgroundColor: BADGE_COLOR_IN_PROGRESS,
    });

    // Seed 3rd app this week -> goal met -> green
    chromeMock.seedStorage('local', {
      [STORAGE_KEYS.APPLICATIONS]: [
        makeApplicationRecord({ dateApplied: '2026-12-06' }),
        makeApplicationRecord({ dateApplied: '2026-12-07' }),
        makeApplicationRecord({ dateApplied: '2026-12-08' }),
        makeApplicationRecord({ dateApplied: '2026-12-01' }),
      ],
    });
    await refreshToolbarBadge(today);
    expect(chromeMock.getBadgeState()).toEqual({
      text: '3',
      backgroundColor: BADGE_COLOR_GOAL_MET,
    });
  });

  it('registers context menu, rollover alarm, and syncs badge on onInstalled & storage.onChanged', async () => {
    const todayIso = formatLocalIsoDate(new Date());
    chromeMock.seedStorage('local', {
      [STORAGE_KEYS.SETTINGS]: { ...DEFAULT_SETTINGS, weeklyGoal: 2 },
      [STORAGE_KEYS.APPLICATIONS]: [
        makeApplicationRecord({ dateApplied: todayIso }),
      ],
    });

    registerServiceWorkerListeners();
    await chromeMock.triggerOnInstalled('install');

    const menus = chromeMock.getCreatedContextMenus();
    expect(menus.some((m) => m.id === OPEN_DRAWER_MENU_ID)).toBe(true);

    const alarms = chromeMock.getCreatedAlarms();
    expect(alarms.some((a) => a.name === WEEK_ROLLOVER_ALARM)).toBe(true);

    expect(chromeMock.getBadgeState()).toEqual({
      text: '1',
      backgroundColor: BADGE_COLOR_IN_PROGRESS,
    });

    // Mutate storage.local -> badge updates automatically via storage.onChanged
    await chrome.storage.local.set({
      [STORAGE_KEYS.APPLICATIONS]: [
        makeApplicationRecord({ dateApplied: todayIso }),
        makeApplicationRecord({ dateApplied: todayIso }),
      ],
    });

    // Wait one microtask tick for async onChanged badge refresh
    await Promise.resolve();
    await Promise.resolve();
    expect(chromeMock.getBadgeState()).toEqual({
      text: '2',
      backgroundColor: BADGE_COLOR_GOAL_MET,
    });
  });

  it('refreshes badge on week-rollover alarm and opens Side Panel on context menu click', async () => {
    const todayIso = formatLocalIsoDate(new Date());
    chromeMock.seedStorage('local', {
      [STORAGE_KEYS.SETTINGS]: { ...DEFAULT_SETTINGS, weeklyGoal: 4 },
      [STORAGE_KEYS.APPLICATIONS]: [
        makeApplicationRecord({ dateApplied: todayIso }),
      ],
    });

    registerServiceWorkerListeners();
    await chromeMock.triggerAlarm(WEEK_ROLLOVER_ALARM);
    expect(chromeMock.getBadgeState().text).toBe('1');

    chromeMock.setActiveTab({ id: 55, windowId: 7 });
    await chromeMock.triggerContextMenuClick(OPEN_DRAWER_MENU_ID, {
      id: 55,
      windowId: 7,
      active: true,
      url: 'https://example.com',
    });

    expect(chromeMock.getSidePanelOpenCalls()).toContainEqual({ windowId: 7 });
  });
});
