export interface MockTab {
  id: number;
  windowId: number;
  url?: string;
  title?: string;
  active: boolean;
}

export interface StorageChangeEntry {
  oldValue?: unknown;
  newValue?: unknown;
}

export interface RecordedDownloadCall {
  url: string;
  filename: string;
}

export interface ChromeMockController {
  reset(): void;
  setActiveTab(tab: Partial<MockTab>): void;
  setSerializationIsolation(enabled: boolean): void;
  getStorageData(area?: 'local' | 'session'): Record<string, unknown>;
  seedStorage(area: 'local' | 'session', data: Record<string, unknown>): void;
  getBadgeState(): { text: string; backgroundColor: string };
  getCreatedAlarms(): Array<{ name: string; alarmInfo: chrome.alarms.AlarmCreateInfo }>;
  getCreatedContextMenus(): chrome.contextMenus.CreateProperties[];
  getSidePanelOpenCalls(): Array<{ windowId?: number; tabId?: number }>;
  getExecuteScriptCalls(): Array<{ targetTabId: number; url?: string }>;
  triggerStorageChanged(
    changes: Record<string, StorageChangeEntry>,
    area?: 'local' | 'session',
  ): void;
  triggerOnInstalled(
    reason: chrome.runtime.OnInstalledReason | 'install' | 'update',
  ): Promise<void>;
  triggerOnStartup(): Promise<void>;
  triggerAlarm(name: string): Promise<void>;
  triggerContextMenuClick(menuItemId: string, tab?: MockTab): Promise<void>;
  triggerActionClicked(tab?: MockTab): Promise<void>;
}

const RESTRICTED_URL_PATTERNS = [
  /^chrome:\/\//i,
  /^chrome-extension:\/\//i,
  /^about:/i,
  /^edge:\/\//i,
  /^view-source:/i,
  /^https:\/\/chromewebstore\.google\.com/i,
  /^https:\/\/chrome\.google\.com\/webstore/i,
];

function isRestrictedUrl(url: string | undefined): boolean {
  if (!url) return true;
  return RESTRICTED_URL_PATTERNS.some((pattern) => pattern.test(url));
}

function cloneValue<T>(value: T): T {
  if (value === undefined) return undefined as T;
  return structuredClone(value);
}

export function installChromeMock(): ChromeMockController {
  let localStore: Record<string, unknown> = {};
  let sessionStore: Record<string, unknown> = {};
  let activeTab: MockTab = {
    id: 101,
    windowId: 1,
    url: 'https://boards.greenhouse.io/acme/jobs/12345',
    title: 'Senior Software Engineer at Acme Corp',
    active: true,
  };
  let serializationIsolation = false;
  let badgeState = { text: '', backgroundColor: '' };
  let createdAlarms: Array<{ name: string; alarmInfo: chrome.alarms.AlarmCreateInfo }> =
    [];
  let createdMenus: chrome.contextMenus.CreateProperties[] = [];
  let sidePanelOpenCalls: Array<{ windowId?: number; tabId?: number }> = [];
  let executeScriptCalls: Array<{ targetTabId: number; url?: string }> = [];

  const storageChangedListeners = new Set<
    (changes: Record<string, chrome.storage.StorageChange>, areaName: string) => void
  >();
  const onInstalledListeners = new Set<
    (details: chrome.runtime.InstalledDetails) => void | Promise<void>
  >();
  const onStartupListeners = new Set<() => void | Promise<void>>();
  const onAlarmListeners = new Set<
    (alarm: chrome.alarms.Alarm) => void | Promise<void>
  >();
  const onContextMenuClickedListeners = new Set<
    (info: chrome.contextMenus.OnClickData, tab?: chrome.tabs.Tab) => void | Promise<void>
  >();
  const onActionClickedListeners = new Set<
    (tab: chrome.tabs.Tab) => void | Promise<void>
  >();
  const onMessageListeners = new Set<
    (
      message: unknown,
      sender: chrome.runtime.MessageSender,
      sendResponse: (response?: unknown) => void,
    ) => boolean | void
  >();

  function getStore(area: 'local' | 'session'): Record<string, unknown> {
    return area === 'local' ? localStore : sessionStore;
  }

  function dispatchStorageChanged(
    changes: Record<string, StorageChangeEntry>,
    area: 'local' | 'session',
  ): void {
    if (Object.keys(changes).length === 0) return;
    const clonedChanges: Record<string, chrome.storage.StorageChange> = {};
    for (const [k, v] of Object.entries(changes)) {
      clonedChanges[k] = {
        oldValue: cloneValue(v.oldValue),
        newValue: cloneValue(v.newValue),
      };
    }
    for (const listener of storageChangedListeners) {
      listener(clonedChanges, area);
    }
  }

  function createStorageArea(area: 'local' | 'session') {
    return {
      async get(
        keys?: string | string[] | Record<string, unknown> | null,
      ): Promise<Record<string, unknown>> {
        const store = getStore(area);
        if (keys === null || keys === undefined) {
          return cloneValue(store);
        }
        if (typeof keys === 'string') {
          return keys in store ? { [keys]: cloneValue(store[keys]) } : {};
        }
        if (Array.isArray(keys)) {
          const result: Record<string, unknown> = {};
          for (const key of keys) {
            if (key in store) {
              result[key] = cloneValue(store[key]);
            }
          }
          return result;
        }
        const result: Record<string, unknown> = {};
        for (const [key, fallback] of Object.entries(keys)) {
          result[key] = key in store ? cloneValue(store[key]) : cloneValue(fallback);
        }
        return result;
      },

      async set(items: Record<string, unknown>): Promise<void> {
        const store = getStore(area);
        const changes: Record<string, StorageChangeEntry> = {};
        for (const [key, value] of Object.entries(items)) {
          const oldValue = key in store ? cloneValue(store[key]) : undefined;
          const newValue = cloneValue(value);
          store[key] = newValue;
          changes[key] = { oldValue, newValue };
        }
        dispatchStorageChanged(changes, area);
      },

      async remove(keys: string | string[]): Promise<void> {
        const store = getStore(area);
        const keyList = Array.isArray(keys) ? keys : [keys];
        const changes: Record<string, StorageChangeEntry> = {};
        for (const key of keyList) {
          if (key in store) {
            changes[key] = { oldValue: cloneValue(store[key]), newValue: undefined };
            delete store[key];
          }
        }
        dispatchStorageChanged(changes, area);
      },

      async clear(): Promise<void> {
        const store = getStore(area);
        const changes: Record<string, StorageChangeEntry> = {};
        for (const key of Object.keys(store)) {
          changes[key] = { oldValue: cloneValue(store[key]), newValue: undefined };
        }
        if (area === 'local') {
          localStore = {};
        } else {
          sessionStore = {};
        }
        dispatchStorageChanged(changes, area);
      },
    };
  }

  const chromeObj = {
    storage: {
      local: createStorageArea('local'),
      session: createStorageArea('session'),
      onChanged: {
        addListener(
          fn: (
            changes: Record<string, chrome.storage.StorageChange>,
            areaName: string,
          ) => void,
        ) {
          storageChangedListeners.add(fn);
        },
        removeListener(
          fn: (
            changes: Record<string, chrome.storage.StorageChange>,
            areaName: string,
          ) => void,
        ) {
          storageChangedListeners.delete(fn);
        },
        hasListener(
          fn: (
            changes: Record<string, chrome.storage.StorageChange>,
            areaName: string,
          ) => void,
        ) {
          return storageChangedListeners.has(fn);
        },
      },
    },

    tabs: {
      async query(queryInfo: chrome.tabs.QueryInfo): Promise<chrome.tabs.Tab[]> {
        if (queryInfo.active && !activeTab.active) return [];
        return [{ ...activeTab } as unknown as chrome.tabs.Tab];
      },
    },

    scripting: {
      async executeScript(injection: {
        target: { tabId: number };
        func?: (...args: unknown[]) => unknown;
        args?: unknown[];
      }): Promise<Array<{ result: unknown }>> {
        executeScriptCalls.push({
          targetTabId: injection.target.tabId,
          url: activeTab.url,
        });
        if (isRestrictedUrl(activeTab.url)) {
          throw new Error(
            `Cannot access a chrome:// or restricted URL (${activeTab.url ?? 'unknown'})`,
          );
        }
        if (!injection.func) {
          return [{ result: undefined }];
        }
        const args = injection.args ?? [];
        if (serializationIsolation) {
          const fnSource = injection.func.toString();
          const isolatedFn = new Function(`return (${fnSource});`)() as (
            ...fnArgs: unknown[]
          ) => unknown;
          const result = isolatedFn(...args);
          return [{ result: cloneValue(result) }];
        }
        const result = injection.func(...args);
        return [{ result: cloneValue(result) }];
      },
    },

    sidePanel: {
      async open(options: { windowId?: number; tabId?: number }): Promise<void> {
        sidePanelOpenCalls.push({ ...options });
      },
      async setOptions(_options: chrome.sidePanel.PanelOptions): Promise<void> {},
      async setPanelBehavior(options: Record<string, unknown>): Promise<void> {
        if ('openPanelOnActionIconClick' in options) {
          throw new TypeError(
            "Error in invocation of sidePanel.setPanelBehavior(object options): Unexpected property: 'openPanelOnActionIconClick'.",
          );
        }
      },
    },

    action: {
      async setBadgeText(details: { text?: string }): Promise<void> {
        badgeState.text = details.text ?? '';
      },
      async setBadgeBackgroundColor(details: { color: string }): Promise<void> {
        badgeState.backgroundColor = details.color;
      },
      onClicked: {
        addListener(fn: (tab: chrome.tabs.Tab) => void | Promise<void>) {
          onActionClickedListeners.add(fn);
        },
        removeListener(fn: (tab: chrome.tabs.Tab) => void | Promise<void>) {
          onActionClickedListeners.delete(fn);
        },
      },
    },

    contextMenus: {
      create(
        createProperties: chrome.contextMenus.CreateProperties,
        callback?: () => void,
      ): string | number {
        createdMenus.push(cloneValue(createProperties));
        callback?.();
        return createProperties.id ?? createdMenus.length;
      },
      async removeAll(): Promise<void> {
        createdMenus = [];
      },
      onClicked: {
        addListener(
          fn: (
            info: chrome.contextMenus.OnClickData,
            tab?: chrome.tabs.Tab,
          ) => void | Promise<void>,
        ) {
          onContextMenuClickedListeners.add(fn);
        },
        removeListener(
          fn: (
            info: chrome.contextMenus.OnClickData,
            tab?: chrome.tabs.Tab,
          ) => void | Promise<void>,
        ) {
          onContextMenuClickedListeners.delete(fn);
        },
      },
    },

    alarms: {
      async create(
        name: string,
        alarmInfo: chrome.alarms.AlarmCreateInfo,
      ): Promise<void> {
        createdAlarms = createdAlarms.filter((a) => a.name !== name);
        createdAlarms.push({ name, alarmInfo: cloneValue(alarmInfo) });
      },
      async get(name?: string): Promise<chrome.alarms.Alarm | undefined> {
        const found = createdAlarms.find((a) => a.name === name);
        if (!found) return undefined;
        return {
          name: found.name,
          scheduledTime: Date.now() + 60_000,
          periodInMinutes: found.alarmInfo.periodInMinutes,
        };
      },
      async clear(name?: string): Promise<boolean> {
        const before = createdAlarms.length;
        createdAlarms = createdAlarms.filter((a) => a.name !== name);
        return createdAlarms.length < before;
      },
      onAlarm: {
        addListener(fn: (alarm: chrome.alarms.Alarm) => void | Promise<void>) {
          onAlarmListeners.add(fn);
        },
        removeListener(fn: (alarm: chrome.alarms.Alarm) => void | Promise<void>) {
          onAlarmListeners.delete(fn);
        },
      },
    },

    runtime: {
      id: 'pluckt-test-extension-id',
      getURL(path: string): string {
        return `chrome-extension://pluckt-test-extension-id/${path.replace(/^\/+/, '')}`;
      },
      onInstalled: {
        addListener(
          fn: (details: chrome.runtime.InstalledDetails) => void | Promise<void>,
        ) {
          onInstalledListeners.add(fn);
        },
        removeListener(
          fn: (details: chrome.runtime.InstalledDetails) => void | Promise<void>,
        ) {
          onInstalledListeners.delete(fn);
        },
      },
      onStartup: {
        addListener(fn: () => void | Promise<void>) {
          onStartupListeners.add(fn);
        },
        removeListener(fn: () => void | Promise<void>) {
          onStartupListeners.delete(fn);
        },
      },
      onMessage: {
        addListener(
          fn: (
            message: unknown,
            sender: chrome.runtime.MessageSender,
            sendResponse: (response?: unknown) => void,
          ) => boolean | void,
        ) {
          onMessageListeners.add(fn);
        },
        removeListener(
          fn: (
            message: unknown,
            sender: chrome.runtime.MessageSender,
            sendResponse: (response?: unknown) => void,
          ) => boolean | void,
        ) {
          onMessageListeners.delete(fn);
        },
      },
      async sendMessage(message: unknown): Promise<unknown> {
        let resolved = false;
        return new Promise((resolve) => {
          for (const listener of onMessageListeners) {
            listener(message, {}, (resp) => {
              if (!resolved) {
                resolved = true;
                resolve(resp);
              }
            });
          }
          if (!resolved) {
            setTimeout(() => {
              if (!resolved) resolve(undefined);
            }, 0);
          }
        });
      },
    },

    // MV3 Rule 19: chrome.windows intentionally has NO .query() method.
    windows: {
      async getCurrent(): Promise<chrome.windows.Window> {
        return { id: activeTab.windowId, focused: true, incognito: false, alwaysOnTop: false, type: 'normal' };
      },
      async getLastFocused(): Promise<chrome.windows.Window> {
        return { id: activeTab.windowId, focused: true, incognito: false, alwaysOnTop: false, type: 'normal' };
      },
      async getAll(): Promise<chrome.windows.Window[]> {
        return [{ id: activeTab.windowId, focused: true, incognito: false, alwaysOnTop: false, type: 'normal' }];
      },
    },
  };

  Object.defineProperty(globalThis, 'chrome', {
    value: chromeObj,
    writable: true,
    configurable: true,
  });

  return {
    reset() {
      localStore = {};
      sessionStore = {};
      activeTab = {
        id: 101,
        windowId: 1,
        url: 'https://boards.greenhouse.io/acme/jobs/12345',
        title: 'Senior Software Engineer at Acme Corp',
        active: true,
      };
      serializationIsolation = false;
      badgeState = { text: '', backgroundColor: '' };
      createdAlarms = [];
      createdMenus = [];
      sidePanelOpenCalls = [];
      executeScriptCalls = [];
      storageChangedListeners.clear();
      onInstalledListeners.clear();
      onStartupListeners.clear();
      onAlarmListeners.clear();
      onContextMenuClickedListeners.clear();
      onActionClickedListeners.clear();
      onMessageListeners.clear();
    },
    setActiveTab(tab) {
      activeTab = { ...activeTab, ...tab };
    },
    setSerializationIsolation(enabled) {
      serializationIsolation = enabled;
    },
    getStorageData(area = 'local') {
      return cloneValue(getStore(area));
    },
    seedStorage(area, data) {
      const cloned = cloneValue(data);
      if (area === 'local') {
        localStore = { ...localStore, ...cloned };
      } else {
        sessionStore = { ...sessionStore, ...cloned };
      }
    },
    getBadgeState() {
      return { ...badgeState };
    },
    getCreatedAlarms() {
      return cloneValue(createdAlarms);
    },
    getCreatedContextMenus() {
      return cloneValue(createdMenus);
    },
    getSidePanelOpenCalls() {
      return cloneValue(sidePanelOpenCalls);
    },
    getExecuteScriptCalls() {
      return cloneValue(executeScriptCalls);
    },
    triggerStorageChanged(changes, area = 'local') {
      dispatchStorageChanged(changes, area);
    },
    async triggerOnInstalled(reason) {
      for (const listener of onInstalledListeners) {
        await listener({ reason: reason as chrome.runtime.OnInstalledReason });
      }
    },
    async triggerOnStartup() {
      for (const listener of onStartupListeners) {
        await listener();
      }
    },
    async triggerAlarm(name) {
      for (const listener of onAlarmListeners) {
        await listener({ name, scheduledTime: Date.now() });
      }
    },
    async triggerContextMenuClick(menuItemId, tab = activeTab) {
      for (const listener of onContextMenuClickedListeners) {
        await listener(
          {
            menuItemId,
            editable: false,
            pageUrl: tab.url,
          } as chrome.contextMenus.OnClickData,
          tab as unknown as chrome.tabs.Tab,
        );
      }
    },
    async triggerActionClicked(tab = activeTab) {
      for (const listener of onActionClickedListeners) {
        await listener(tab as unknown as chrome.tabs.Tab);
      }
    },
  };
}
