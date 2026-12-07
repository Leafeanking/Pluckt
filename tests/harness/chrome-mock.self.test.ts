import { describe, expect, it } from 'vitest';
import { STORAGE_KEYS } from '../../src/types';
import { chromeMock } from '../setup/vitest.setup';
import {
  configureBuiltInAi,
  disableBuiltInAi,
  getActiveAiSessionCount,
} from '../setup/languageModelMock';

describe('Chrome MV3 & Built-in AI Mock Harness Self-Test', () => {
  it('persists deep-cloned values in chrome.storage.local and fires onChanged', async () => {
    const events: Array<{ area: string; newValue: unknown }> = [];
    chrome.storage.onChanged.addListener((changes, areaName) => {
      events.push({
        area: areaName,
        newValue: changes[STORAGE_KEYS.SETTINGS]?.newValue,
      });
    });

    const settings = { weekStartDay: 0, weeklyGoal: 5 };
    await chrome.storage.local.set({ [STORAGE_KEYS.SETTINGS]: settings });
    settings.weeklyGoal = 99; // Mutating original object must not mutate stored copy

    const stored = await chrome.storage.local.get(STORAGE_KEYS.SETTINGS);
    expect(stored[STORAGE_KEYS.SETTINGS]).toEqual({ weekStartDay: 0, weeklyGoal: 5 });
    expect(events).toHaveLength(1);
    expect(events[0].area).toBe('local');
  });

  it('enforces MV3 Rule 2: sidePanel.setPanelBehavior rejects openPanelOnActionIconClick', async () => {
    await expect(
      chrome.sidePanel.setPanelBehavior({
        openPanelOnActionIconClick: true,
      } as unknown as chrome.sidePanel.PanelBehavior),
    ).rejects.toThrow(TypeError);

    await expect(
      chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }),
    ).resolves.toBeUndefined();
  });

  it('enforces MV3 Rule 19: chrome.windows has no .query() method', () => {
    expect((chrome.windows as unknown as Record<string, unknown>).query).toBeUndefined();
    expect(typeof chrome.windows.getCurrent).toBe('function');
  });

  it('rejects executeScript on restricted chrome:// URLs', async () => {
    chromeMock.setActiveTab({ url: 'chrome://extensions' });
    await expect(
      chrome.scripting.executeScript({
        target: { tabId: 101 },
        func: () => document.title,
      }),
    ).rejects.toThrow(/chrome:\/\//i);
  });

  it('tracks LanguageModel session creation and destroy() cleanup', async () => {
    disableBuiltInAi();
    expect(globalThis.LanguageModel).toBeUndefined();

    configureBuiltInAi({
      availability: 'available',
      responseJsonOrText: { company: 'Acme' },
    });
    const session = await globalThis.LanguageModel!.create();
    expect(getActiveAiSessionCount()).toBe(1);
    session.destroy();
    expect(getActiveAiSessionCount()).toBe(0);
  });
});
