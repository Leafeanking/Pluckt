import type { ApplicationRecord, ScrapeResult } from '../../src/types';

let recordSeq = 0;

export function makeApplicationRecord(
  overrides: Partial<ApplicationRecord> = {},
): ApplicationRecord {
  recordSeq += 1;
  const id = overrides.id ?? `00000000-0000-4000-8000-${String(recordSeq).padStart(12, '0')}`;
  const url = overrides.url ?? `https://boards.greenhouse.io/acme/jobs/${recordSeq}`;
  return {
    id,
    company: 'Acme Corp',
    jobTitle: 'Software Engineer',
    location: 'Remote',
    dateApplied: '2026-12-07',
    sourceMethod: 'Online - Greenhouse',
    status: 'Applied',
    url,
    normalizedUrl: overrides.normalizedUrl ?? url,
    description: 'Build reliable software systems.',
    descriptionSummary: 'Build reliable software systems.',
    salary: '$140,000 - $170,000',
    contactInfo: 'recruiting@acme.example.com',
    notes: '',
    createdAt: 1_796_660_000_000 + recordSeq,
    updatedAt: 1_796_660_000_000 + recordSeq,
    ...overrides,
  };
}

export function makeScrapeResult(
  overrides: Partial<ScrapeResult> = {},
): ScrapeResult {
  const url =
    overrides.url ?? 'https://boards.greenhouse.io/acme/jobs/12345';
  return {
    company: 'Acme Corp',
    jobTitle: 'Senior Software Engineer',
    location: 'Remote - US',
    description: 'Full job description text.',
    descriptionSummary: 'Full job description text.',
    salary: '$150,000 - $180,000',
    contactInfo: '',
    sourceMethod: 'Online - Greenhouse',
    url,
    normalizedUrl: overrides.normalizedUrl ?? url,
    confidence: 'high',
    needsAiRefinement: false,
    tier: 'json-ld',
    rawPageExcerpt: 'Acme Corp Senior Software Engineer Remote - US',
    ...overrides,
  };
}
