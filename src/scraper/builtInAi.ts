import type { ScrapeResult } from '../types';

export const JOB_EXTRACTION_SCHEMA: Record<string, unknown> = {
  type: 'object',
  properties: {
    company: { type: 'string' },
    jobTitle: { type: 'string' },
    location: { type: 'string' },
    salary: { type: 'string' },
    contactInfo: { type: 'string' },
    descriptionSummary: { type: 'string' },
  },
  additionalProperties: false,
};

export async function checkBuiltInAiAvailability(): Promise<
  'available' | 'downloadable' | 'unavailable'
> {
  throw new Error('CONTRACT_NOT_IMPLEMENTED: builtInAi.checkBuiltInAiAvailability');
}

export async function refineScrapeWithBuiltInAi(
  _tier1Result: ScrapeResult,
  _options?: {
    forceOverride?: boolean;
    onDownloadProgress?: (percent: number) => void;
  },
): Promise<ScrapeResult> {
  throw new Error('CONTRACT_NOT_IMPLEMENTED: builtInAi.refineScrapeWithBuiltInAi');
}
