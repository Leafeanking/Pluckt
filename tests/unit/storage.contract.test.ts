import { describe, expect, it } from 'vitest';
import {
  createApplication,
  deleteApplication,
  exportBackupJson,
  findDuplicateByUrl,
  getApplications,
  getSettings,
  importBackupJson,
  updateApplication,
  updateSettings,
} from '../../src/storage/repository';
import {
  CURRENT_SCHEMA_VERSION,
  DEFAULT_SETTINGS,
  STORAGE_KEYS,
} from '../../src/types';
import { formatLocalIsoDate } from '../../src/utils/week';
import { makeApplicationRecord } from '../fixtures/records';
import { chromeMock } from '../setup/vitest.setup';

describe('chrome.storage.local Repository & Backup Contract (ARCHITECTURE §4, SPEC §2 & §6.3)', () => {
  it('returns default settings and empty applications list when storage is empty', async () => {
    expect(await getApplications()).toEqual([]);
    expect(await getSettings()).toEqual(DEFAULT_SETTINGS);
  });

  it('creates an application with UUID v4, cleaned/normalized URL, local today date, summary, and triggers onChanged', async () => {
    let changedFired = false;
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area === 'local' && STORAGE_KEYS.APPLICATIONS in changes) {
        changedFired = true;
      }
    });

    const created = await createApplication({
      company: 'Linear',
      jobTitle: 'Staff Frontend Engineer',
      url: 'https://boards.greenhouse.io/linear/jobs/777/?gh_jid=777&utm_source=x#apply',
      description: 'Line one.\n\nLine two with   extra spaces.',
    });

    expect(created.id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );
    expect(created.status).toBe('Applied');
    expect(created.dateApplied).toBe(formatLocalIsoDate(new Date()));
    expect(created.url).not.toContain('utm_source');
    expect(created.url).not.toContain('#apply');
    expect(created.normalizedUrl).toContain('gh_jid=777');
    expect(created.descriptionSummary).not.toMatch(/[\r\n]/);
    expect(created.sourceMethod).toBe('Online - Greenhouse');
    expect(changedFired).toBe(true);

    const all = await getApplications();
    expect(all).toHaveLength(1);
    expect(all[0].id).toBe(created.id);
  });

  it('detects duplicate URLs across tracking parameters while keeping distinct job IDs separate', async () => {
    await createApplication({
      company: 'Anthropic',
      jobTitle: 'Security Engineer',
      url: 'https://boards.greenhouse.io/anthropic/jobs/441?gh_jid=441',
    });

    const dup = await findDuplicateByUrl(
      'https://boards.greenhouse.io/anthropic/jobs/441/?gh_jid=441&utm_campaign=spring#top',
    );
    expect(dup).not.toBeNull();
    expect(dup?.company).toBe('Anthropic');

    const distinct = await findDuplicateByUrl(
      'https://boards.greenhouse.io/anthropic/jobs/441?gh_jid=999',
    );
    expect(distinct).toBeNull();
  });

  it('updates and deletes applications cleanly and rejects missing IDs', async () => {
    const created = await createApplication({
      company: 'Vercel',
      jobTitle: 'DX Engineer',
      url: 'https://jobs.lever.co/vercel/123',
    });

    const updated = await updateApplication(created.id, {
      status: 'Interviewing',
      notes: 'Tech screen scheduled for Thursday',
      url: 'https://jobs.lever.co/vercel/123-updated?utm_source=email',
    });

    expect(updated.status).toBe('Interviewing');
    expect(updated.notes).toBe('Tech screen scheduled for Thursday');
    expect(updated.normalizedUrl).toBe('https://jobs.lever.co/vercel/123-updated');
    expect(updated.createdAt).toBe(created.createdAt);
    expect(updated.updatedAt).toBeGreaterThanOrEqual(created.updatedAt);

    await expect(
      updateApplication('non-existent-id', { status: 'Offer' }),
    ).rejects.toThrow();

    await deleteApplication(created.id);
    expect(await getApplications()).toEqual([]);
  });

  it('persists partial settings updates and clamps weeklyGoal to valid range 1..50', async () => {
    const s1 = await updateSettings({ weekStartDay: 1, weeklyGoal: 6 });
    expect(s1).toEqual({
      ...DEFAULT_SETTINGS,
      weekStartDay: 1,
      weeklyGoal: 6,
    });

    const sLow = await updateSettings({ weeklyGoal: 0 });
    expect(sLow.weeklyGoal).toBe(1);

    const sHigh = await updateSettings({ weeklyGoal: 999 });
    expect(sHigh.weeklyGoal).toBe(50);
  });

  it('exports valid schemaVersion 1 JSON backup and safely supports merge, replace, and invalid-JSON rejection', async () => {
    const existingOld = makeApplicationRecord({
      id: 'shared-id',
      company: 'Old Name',
      updatedAt: 1000,
    });
    const localOnly = makeApplicationRecord({
      id: 'local-only-id',
      company: 'Local Only Co',
      updatedAt: 2000,
    });
    chromeMock.seedStorage('local', {
      [STORAGE_KEYS.SCHEMA_VERSION]: CURRENT_SCHEMA_VERSION,
      [STORAGE_KEYS.APPLICATIONS]: [existingOld, localOnly],
      [STORAGE_KEYS.SETTINGS]: DEFAULT_SETTINGS,
    });

    const rawBackup = await exportBackupJson();
    const parsed = JSON.parse(rawBackup);
    expect(parsed.schemaVersion).toBe(1);
    expect(parsed.applications).toHaveLength(2);
    expect(parsed.settings).toEqual(DEFAULT_SETTINGS);

    const incomingPayload = JSON.stringify({
      schemaVersion: 1,
      exportedAt: '2026-12-07T10:00:00.000Z',
      settings: { ...DEFAULT_SETTINGS, weeklyGoal: 5 },
      applications: [
        makeApplicationRecord({
          id: 'shared-id',
          company: 'Updated Remote Name',
          updatedAt: 5000,
        }),
        makeApplicationRecord({
          id: 'imported-new-id',
          company: 'Imported Co',
          updatedAt: 3000,
        }),
      ],
    });

    const mergeResult = await importBackupJson(incomingPayload, 'merge');
    expect(mergeResult).toEqual({
      importedCount: 1,
      updatedCount: 1,
      totalCount: 3,
    });
    const mergedApps = await getApplications();
    expect(mergedApps.find((a) => a.id === 'shared-id')?.company).toBe(
      'Updated Remote Name',
    );
    expect(mergedApps.find((a) => a.id === 'local-only-id')).toBeDefined();

    // Invalid backup must reject and leave existing data intact
    await expect(importBackupJson('{ not valid json', 'replace')).rejects.toThrow();
    await expect(
      importBackupJson(JSON.stringify({ schemaVersion: 1, applications: 'bad' })),
    ).rejects.toThrow();
    expect(await getApplications()).toHaveLength(3);

    // Replace mode replaces records cleanly
    const replaceResult = await importBackupJson(incomingPayload, 'replace');
    expect(replaceResult.totalCount).toBe(2);
    expect(await getApplications()).toHaveLength(2);
    expect((await getSettings()).weeklyGoal).toBe(5);
  });
});
