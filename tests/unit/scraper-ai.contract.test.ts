import { describe, expect, it, vi } from 'vitest';
import {
  checkBuiltInAiAvailability,
  JOB_EXTRACTION_SCHEMA,
  refineScrapeWithBuiltInAi,
} from '../../src/scraper/builtInAi';
import { makeScrapeResult } from '../fixtures/records';
import {
  configureBuiltInAi,
  disableBuiltInAi,
  getActiveAiSessionCount,
  getCreatedAiSessions,
} from '../setup/languageModelMock';

describe('Tier-2 Chrome Built-in AI (LanguageModel) Refiner Contract (ARCHITECTURE §3, MV3 Rule 10)', () => {
  it('returns "unavailable" and gracefully bypasses AI when LanguageModel is absent or unavailable', async () => {
    disableBuiltInAi();
    expect(await checkBuiltInAiAvailability()).toBe('unavailable');

    const tier1 = makeScrapeResult({
      company: '',
      jobTitle: '',
      confidence: 'low',
      needsAiRefinement: true,
      tier: 'heuristic',
    });
    const out1 = await refineScrapeWithBuiltInAi(tier1);
    expect(out1).toEqual(tier1);

    configureBuiltInAi({ availability: 'unavailable' });
    expect(await checkBuiltInAiAvailability()).toBe('unavailable');
    const out2 = await refineScrapeWithBuiltInAi(tier1);
    expect(out2).toEqual(tier1);
    expect(getCreatedAiSessions()).toHaveLength(0);
  });

  it('uses LanguageModel.create with responseConstraint schema, fills missing fields, and always destroys session', async () => {
    configureBuiltInAi({
      availability: 'available',
      responseJsonOrText: {
        company: 'Stealth Robotics Co.',
        jobTitle: 'Founding Autonomy Engineer',
        location: 'Austin, TX (Hybrid)',
        salary: '$170,000 - $200,000',
        contactInfo: 'hiring@stealth-robotics.example.com',
        descriptionSummary:
          'Founding autonomy engineer building perception and planning systems in Austin.',
      },
    });

    const tier1 = makeScrapeResult({
      company: '',
      jobTitle: '',
      location: '',
      salary: '',
      contactInfo: '',
      descriptionSummary: '',
      confidence: 'low',
      needsAiRefinement: true,
      tier: 'heuristic',
      rawPageExcerpt:
        'We are hiring a Founding Autonomy Engineer at Stealth Robotics Co. in Austin, TX (Hybrid). $170k - $200k.',
    });

    const refined = await refineScrapeWithBuiltInAi(tier1);
    expect(refined.company).toBe('Stealth Robotics Co.');
    expect(refined.jobTitle).toBe('Founding Autonomy Engineer');
    expect(refined.location).toBe('Austin, TX (Hybrid)');
    expect(refined.salary).toBe('$170,000 - $200,000');
    expect(refined.contactInfo).toBe('hiring@stealth-robotics.example.com');
    expect(refined.descriptionSummary).toContain('Founding autonomy engineer');
    expect(refined.tier).toBe('ai-refined');
    expect(refined.needsAiRefinement).toBe(false);

    const sessions = getCreatedAiSessions();
    expect(sessions).toHaveLength(1);
    expect(sessions[0].prompts[0].options?.responseConstraint).toEqual(
      JOB_EXTRACTION_SCHEMA,
    );
    expect(getActiveAiSessionCount()).toBe(0);
  });

  it('preserves populated Tier-1 company/title unless forceOverride is true', async () => {
    configureBuiltInAi({
      availability: 'available',
      responseJsonOrText: {
        company: 'AI Hallucinated Corp',
        jobTitle: 'AI Guessed Title',
        location: 'Remote',
        descriptionSummary: 'AI summary sentence.',
      },
    });

    const tier1 = makeScrapeResult({
      company: 'Stripe',
      jobTitle: 'Backend Engineer',
      location: '',
      descriptionSummary: '',
      tier: 'site-adapter',
      needsAiRefinement: false,
    });

    const conservative = await refineScrapeWithBuiltInAi(tier1);
    expect(conservative.company).toBe('Stripe');
    expect(conservative.jobTitle).toBe('Backend Engineer');
    expect(conservative.location).toBe('Remote');
    expect(conservative.descriptionSummary).toBe('AI summary sentence.');

    const forced = await refineScrapeWithBuiltInAi(tier1, {
      forceOverride: true,
    });
    expect(forced.company).toBe('AI Hallucinated Corp');
    expect(forced.jobTitle).toBe('AI Guessed Title');
    expect(getActiveAiSessionCount()).toBe(0);
  });

  it('reports download progress percentages when model status is downloadable', async () => {
    configureBuiltInAi({
      availability: 'downloadable',
      downloadProgressSteps: [
        { loaded: 25, total: 100 },
        { loaded: 100, total: 100 },
      ],
      responseJsonOrText: {
        company: 'Acme',
        jobTitle: 'Engineer',
      },
    });

    const progressUpdates: number[] = [];
    const tier1 = makeScrapeResult({
      company: '',
      jobTitle: '',
      needsAiRefinement: true,
    });

    await refineScrapeWithBuiltInAi(tier1, {
      onDownloadProgress: (pct) => progressUpdates.push(pct),
    });

    expect(progressUpdates).toEqual([25, 100]);
    expect(getActiveAiSessionCount()).toBe(0);
  });

  it('recovers cleanly from malformed AI JSON or rejected prompt without leaking sessions', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      configureBuiltInAi({
        availability: 'available',
        responseJsonOrText: 'not valid json {{{',
      });

      const tier1 = makeScrapeResult({
        company: '',
        jobTitle: 'Fallback Title',
        needsAiRefinement: true,
      });

      const badJsonOut = await refineScrapeWithBuiltInAi(tier1);
      expect(badJsonOut.jobTitle).toBe('Fallback Title');
      expect(getActiveAiSessionCount()).toBe(0);

      configureBuiltInAi({
        availability: 'available',
        shouldRejectPrompt: new Error('Device busy'),
      });

      const rejectedOut = await refineScrapeWithBuiltInAi(tier1);
      expect(rejectedOut.jobTitle).toBe('Fallback Title');
      expect(getActiveAiSessionCount()).toBe(0);
    } finally {
      warnSpy.mockRestore();
    }
  });
});
