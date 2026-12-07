import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { SidePanelApp } from '../../src/sidepanel/SidePanelApp';
import {
  DEFAULT_SETTINGS,
  STORAGE_KEYS,
  type ApplicationRecord,
  type TrackerSettings,
} from '../../src/types';
import * as csvUtils from '../../src/utils/csv';
import { makeApplicationRecord } from '../fixtures/records';
import { chromeMock } from '../setup/vitest.setup';

describe('Docked Side Panel UI Contract (SPEC §4.2, §6)', () => {
  const today = '2026-12-09'; // Current week: Dec 6 – Dec 12, 2026

  function seedSampleWeeks() {
    const apps = [
      makeApplicationRecord({
        id: 'app-current-1',
        company: 'Linear',
        jobTitle: 'Staff Frontend Engineer',
        location: 'Remote',
        dateApplied: '2026-12-08',
        status: 'Applied',
        sourceMethod: 'Online - Greenhouse',
        description: 'Build fast linear workflows.',
      }),
      makeApplicationRecord({
        id: 'app-current-2',
        company: 'Oxide Computer',
        jobTitle: 'Systems Engineer',
        location: 'Remote (US)',
        dateApplied: '2026-12-07',
        status: 'Interviewing',
        sourceMethod: 'Online - Company Website (oxide.computer)',
        description: 'Rack-scale Rust firmware.',
        notes: 'Recruiter screen went well',
      }),
      makeApplicationRecord({
        id: 'app-prev-1',
        company: 'Vercel',
        jobTitle: 'DX Engineer',
        location: 'Hybrid - SF',
        dateApplied: '2026-12-02',
        status: 'Rejected',
        sourceMethod: 'Online - Lever',
        description: 'Developer tooling.',
      }),
    ];

    chromeMock.seedStorage('local', {
      [STORAGE_KEYS.SETTINGS]: { ...DEFAULT_SETTINGS, weeklyGoal: 2 },
      [STORAGE_KEYS.APPLICATIONS]: apps,
    });
    return apps;
  }

  it('groups applications by week with Current Week badge, goal indicator, and live storage sync', async () => {
    seedSampleWeeks();
    render(<SidePanelApp referenceTodayIso={today} />);

    expect(await screen.findByText(/Dec 6 – Dec 12, 2026/)).toBeInTheDocument();
    expect(screen.getByText(/Nov 29 – Dec 5, 2026/)).toBeInTheDocument();
    expect(screen.getByText(/Current Week/i)).toBeInTheDocument();
    expect(screen.getByText(/2\s*\/\s*2\s*Met/i)).toBeInTheDocument();

    // Live cross-context update via chrome.storage.local
    const existing = chromeMock.getStorageData('local')[
      STORAGE_KEYS.APPLICATIONS
    ] as ApplicationRecord[];
    await chrome.storage.local.set({
      [STORAGE_KEYS.APPLICATIONS]: [
        ...existing,
        makeApplicationRecord({
          id: 'app-live-new',
          company: 'Anthropic',
          jobTitle: 'Security Engineer',
          dateApplied: '2026-12-09',
        }),
      ],
    });

    expect(await screen.findByText('Anthropic')).toBeInTheDocument();
    expect(screen.getByText(/3\s*\/\s*2/)).toBeInTheDocument();
  });

  it('supports search filtering, status filtering, and week sort order toggling', async () => {
    const user = userEvent.setup();
    seedSampleWeeks();
    render(<SidePanelApp referenceTodayIso={today} />);

    await screen.findByText('Linear');

    // Search by notes or company
    const searchInput = screen.getByPlaceholderText(/search/i);
    await user.type(searchInput, 'Oxide');
    expect(screen.getByText('Oxide Computer')).toBeInTheDocument();
    expect(screen.queryByText('Linear')).not.toBeInTheDocument();
    expect(screen.queryByText('Vercel')).not.toBeInTheDocument();

    await user.clear(searchInput);
    expect(await screen.findByText('Linear')).toBeInTheDocument();

    // Status filter
    const statusFilter = screen.getByLabelText(/filter by status/i);
    await user.selectOptions(statusFilter, 'Rejected');
    expect(screen.getByText('Vercel')).toBeInTheDocument();
    expect(screen.queryByText('Linear')).not.toBeInTheDocument();

    await user.selectOptions(statusFilter, 'ALL');
    await screen.findByText('Linear');

    // Sort order toggle (desc -> asc)
    const sortToggle = screen.getByRole('button', {
      name: /newest week first|oldest week first/i,
    });
    await user.click(sortToggle);
    const weekHeadings = screen.getAllByRole('heading', { level: 3 });
    expect(weekHeadings[0].textContent).toContain('Nov 29 – Dec 5, 2026');
    expect(weekHeadings[1].textContent).toContain('Dec 6 – Dec 12, 2026');
  });

  it('allows expanding an entry, updating status/fields, and deleting an application', async () => {
    const user = userEvent.setup();
    seedSampleWeeks();
    render(<SidePanelApp referenceTodayIso={today} />);

    const linearHeading = await screen.findByText('Linear');
    await user.click(linearHeading);

    expect(
      await screen.findByText(/Build fast linear workflows/i),
    ).toBeInTheDocument();

    const card = linearHeading.closest('[data-testid^="application-card-"]')!;
    const statusSelect = within(card as HTMLElement).getByLabelText(/status/i);
    await user.selectOptions(statusSelect, 'Offer');

    await waitFor(() => {
      const stored = chromeMock.getStorageData('local')[
        STORAGE_KEYS.APPLICATIONS
      ] as ApplicationRecord[];
      expect(stored.find((a) => a.id === 'app-current-1')?.status).toBe('Offer');
    });

    const deleteBtn = within(card as HTMLElement).getByRole('button', {
      name: /delete/i,
    });
    await user.click(deleteBtn);

    await waitFor(() => {
      const stored = chromeMock.getStorageData('local')[
        STORAGE_KEYS.APPLICATIONS
      ] as ApplicationRecord[];
      expect(stored.find((a) => a.id === 'app-current-1')).toBeUndefined();
    });
  });

  it('triggers 1-click week CSV download and supports Export CSV modal presets & Settings modal', async () => {
    const user = userEvent.setup();
    const downloadSpy = vi
      .spyOn(csvUtils, 'triggerFileDownload')
      .mockImplementation(() => {});

    try {
      seedSampleWeeks();
      render(<SidePanelApp referenceTodayIso={today} />);

      const csvButtons = await screen.findAllByRole('button', {
        name: /^csv$/i,
      });
      await user.click(csvButtons[0]);

      expect(downloadSpy).toHaveBeenCalledTimes(1);
      expect(downloadSpy.mock.calls[0][0].startsWith('\uFEFF')).toBe(true);
      expect(downloadSpy.mock.calls[0][1]).toBe(
        'pluckt-applications_2026-12-06_to_2026-12-12.csv',
      );

      // Open Range Export Modal
      await user.click(screen.getByRole('button', { name: /export csv/i }));
      expect(await screen.findByRole('dialog')).toBeInTheDocument();
      expect(screen.getByLabelText(/date range/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/description/i)).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: /close|cancel/i }));

      // Open Settings Modal and update weeklyGoal
      await user.click(screen.getByRole('button', { name: /settings/i }));
      const settingsDialog = await screen.findByRole('dialog');
      const goalInput = within(settingsDialog).getByLabelText(/weekly goal/i);
      await user.clear(goalInput);
      await user.type(goalInput, '5');
      await user.click(
        within(settingsDialog).getByRole('button', { name: /save/i }),
      );

      await waitFor(() => {
        const storedSettings = chromeMock.getStorageData('local')[
          STORAGE_KEYS.SETTINGS
        ] as TrackerSettings;
        expect(storedSettings.weeklyGoal).toBe(5);
      });
    } finally {
      downloadSpy.mockRestore();
    }
  });
});
