import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { PopupApp } from '../../src/popup/PopupApp';
import { DEFAULT_SETTINGS, STORAGE_KEYS, type ApplicationRecord } from '../../src/types';
import { GREENHOUSE_JOB_HTML, MESSY_AMBIGUOUS_PAGE_HTML } from '../fixtures/jobPages';
import { makeApplicationRecord } from '../fixtures/records';
import { configureBuiltInAi } from '../setup/languageModelMock';
import { chromeMock } from '../setup/vitest.setup';

describe('Toolbar Popup UI Contract (SPEC §4.1)', () => {
  it('renders Pluckt header, weekly goal progress, and Open Drawer button calling chrome.sidePanel.open', async () => {
    const user = userEvent.setup();
    const today = '2026-12-09';
    chromeMock.setActiveTab({
      id: 11,
      windowId: 42,
      url: 'chrome://newtab',
      title: 'New Tab',
    });
    chromeMock.seedStorage('local', {
      [STORAGE_KEYS.SETTINGS]: { ...DEFAULT_SETTINGS, weeklyGoal: 4 },
      [STORAGE_KEYS.APPLICATIONS]: [
        makeApplicationRecord({ dateApplied: '2026-12-07' }),
        makeApplicationRecord({ dateApplied: '2026-12-08' }),
      ],
    });

    render(<PopupApp referenceTodayIso={today} />);

    expect(await screen.findByText(/Pluckt/i)).toBeInTheDocument();
    expect(await screen.findByText(/2\s*\/\s*4/)).toBeInTheDocument();

    const drawerBtn = screen.getByRole('button', { name: /open drawer/i });
    await user.click(drawerBtn);
    expect(chromeMock.getSidePanelOpenCalls()).toContainEqual({ windowId: 42 });
  });

  it('State A: auto-scrapes active web tab, collapses secondary fields, and logs application in 1 click', async () => {
    const user = userEvent.setup();
    const today = '2026-12-09';
    document.head.innerHTML = GREENHOUSE_JOB_HTML.html.match(
      /<head>([\s\S]*?)<\/head>/i,
    )![1];
    document.body.innerHTML = GREENHOUSE_JOB_HTML.html.match(
      /<body>([\s\S]*?)<\/body>/i,
    )![1];
    chromeMock.setActiveTab({
      id: 101,
      windowId: 1,
      url: GREENHOUSE_JOB_HTML.url,
      title: GREENHOUSE_JOB_HTML.title,
    });

    render(<PopupApp referenceTodayIso={today} />);

    const companyInput = (await screen.findByLabelText(/company/i)) as HTMLInputElement;
    const titleInput = screen.getByLabelText(/job title/i) as HTMLInputElement;
    await waitFor(() => {
      expect(companyInput.value).toBe('Anthropic');
      expect(titleInput.value).toBe('Security Engineer');
    });

    expect(screen.getByLabelText(/location/i)).toHaveValue(
      expect.stringMatching(/New York, NY/),
    );
    expect(screen.getByLabelText(/source|method/i)).toHaveValue(
      'Online - Greenhouse',
    );
    expect(screen.getByLabelText(/date applied/i)).toHaveValue(today);

    // Secondary fields collapsed behind More Details toggle initially
    const moreToggle = screen.getByRole('button', { name: /more details/i });
    expect(moreToggle).toHaveAttribute('aria-expanded', 'false');
    await user.click(moreToggle);
    expect(moreToggle).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByLabelText(/salary/i)).toHaveValue(
      expect.stringMatching(/200,000/),
    );

    await user.click(screen.getByRole('button', { name: /log application/i }));

    await waitFor(async () => {
      const stored = chromeMock.getStorageData('local')[
        STORAGE_KEYS.APPLICATIONS
      ] as ApplicationRecord[];
      expect(stored).toHaveLength(1);
      expect(stored[0].company).toBe('Anthropic');
      expect(stored[0].jobTitle).toBe('Security Engineer');
    });

    expect(await screen.findByText(/logged|saved/i)).toBeInTheDocument();
  });

  it('State A + Edge AI: automatically refines low-confidence unstructured page via Built-in LanguageModel', async () => {
    const today = '2026-12-09';
    document.body.innerHTML = MESSY_AMBIGUOUS_PAGE_HTML.html.match(
      /<body>([\s\S]*?)<\/body>/i,
    )![1];
    document.title = MESSY_AMBIGUOUS_PAGE_HTML.title;
    chromeMock.setActiveTab({
      id: 102,
      windowId: 1,
      url: MESSY_AMBIGUOUS_PAGE_HTML.url,
      title: MESSY_AMBIGUOUS_PAGE_HTML.title,
    });
    configureBuiltInAi({
      availability: 'available',
      responseJsonOrText: {
        company: 'Stealth Robotics Co.',
        jobTitle: 'Founding Autonomy Engineer',
        location: 'Austin, TX (Hybrid)',
      },
    });

    render(<PopupApp referenceTodayIso={today} />);

    await waitFor(() => {
      expect(screen.getByLabelText(/company/i)).toHaveValue(
        'Stealth Robotics Co.',
      );
      expect(screen.getByLabelText(/job title/i)).toHaveValue(
        'Founding Autonomy Engineer',
      );
    });
  });

  it('State B: detects already-logged URL, loads existing record for update, and offers Log as New Anyway', async () => {
    const user = userEvent.setup();
    const today = '2026-12-09';
    const existing = makeApplicationRecord({
      id: 'existing-1',
      company: 'Anthropic',
      jobTitle: 'Security Engineer',
      status: 'Applied',
      dateApplied: '2026-12-07',
      url: 'https://boards.greenhouse.io/anthropic/jobs/4412980',
      normalizedUrl: 'https://boards.greenhouse.io/anthropic/jobs/4412980',
    });
    chromeMock.seedStorage('local', {
      [STORAGE_KEYS.APPLICATIONS]: [existing],
    });
    chromeMock.setActiveTab({
      id: 103,
      windowId: 1,
      url: 'https://boards.greenhouse.io/anthropic/jobs/4412980/?utm_source=linkedin#apply',
      title: 'Security Engineer at Anthropic',
    });

    render(<PopupApp referenceTodayIso={today} />);

    expect(await screen.findByText(/already logged/i)).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /update entry/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /log as new anyway/i }),
    ).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText(/status/i), 'Interviewing');
    await user.click(screen.getByRole('button', { name: /update entry/i }));

    await waitFor(() => {
      const stored = chromeMock.getStorageData('local')[
        STORAGE_KEYS.APPLICATIONS
      ] as ApplicationRecord[];
      expect(stored).toHaveLength(1);
      expect(stored[0].status).toBe('Interviewing');
    });
  });

  it('State C: skips executeScript on restricted chrome:// URLs and provides manual entry toggle', async () => {
    const user = userEvent.setup();
    const today = '2026-12-09';
    chromeMock.setActiveTab({
      id: 104,
      windowId: 1,
      url: 'chrome://extensions',
      title: 'Extensions',
    });

    render(<PopupApp referenceTodayIso={today} />);

    expect(
      await screen.findByRole('button', { name: /open.*drawer/i }),
    ).toBeInTheDocument();
    expect(chromeMock.getExecuteScriptCalls()).toHaveLength(0);

    const manualBtn = screen.getByRole('button', { name: /log manual entry/i });
    await user.click(manualBtn);
    expect(screen.getByLabelText(/company/i)).toHaveValue('');
    expect(screen.getByLabelText(/job title/i)).toHaveValue('');
  });
});
