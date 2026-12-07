import type { AiExtractedFields, ScrapeResult } from '../types';
import type { LanguageModelSession } from '../types/language-model';
import { summarizeDescription } from '../utils/csv';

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
  if (typeof globalThis.LanguageModel === 'undefined') {
    return 'unavailable';
  }
  try {
    const status = await globalThis.LanguageModel.availability({
      expectedInputs: [{ type: 'text', languages: ['en'] }],
      expectedOutputs: [{ type: 'text', languages: ['en'] }],
    });
    if (status === 'available') return 'available';
    if (status === 'downloadable' || status === 'downloading') {
      return 'downloadable';
    }
    return 'unavailable';
  } catch {
    return 'unavailable';
  }
}

export async function refineScrapeWithBuiltInAi(
  tier1Result: ScrapeResult,
  options?: {
    forceOverride?: boolean;
    onDownloadProgress?: (percent: number) => void;
  },
): Promise<ScrapeResult> {
  const availability = await checkBuiltInAiAvailability();
  if (availability === 'unavailable' || !globalThis.LanguageModel) {
    return tier1Result;
  }

  const excerpt = (
    tier1Result.rawPageExcerpt ||
    tier1Result.description ||
    ''
  ).slice(0, 4500);
  if (!excerpt && !tier1Result.url) {
    return tier1Result;
  }

  let session: LanguageModelSession | null = null;
  try {
    session = await globalThis.LanguageModel.create({
      expectedInputs: [{ type: 'text', languages: ['en'] }],
      expectedOutputs: [{ type: 'text', languages: ['en'] }],
      initialPrompts: [
        {
          role: 'system',
          content:
            'You extract structured job posting fields from webpage text. Return only valid JSON matching the schema. Use empty string for unknown fields.',
        },
      ],
      monitor: options?.onDownloadProgress
        ? (monitor) => {
            monitor.addEventListener('downloadprogress', (event) => {
              if (event.total > 0) {
                const pct = Math.min(
                  100,
                  Math.max(0, Math.round((event.loaded / event.total) * 100)),
                );
                options.onDownloadProgress?.(pct);
              }
            });
          }
        : undefined,
    });

    const promptText = [
      `URL: ${tier1Result.url}`,
      `Tier-1 Partial Fields: company="${tier1Result.company}", jobTitle="${tier1Result.jobTitle}", location="${tier1Result.location}"`,
      '',
      'Extract company, jobTitle, location, salary, contactInfo, and a concise 1-sentence descriptionSummary from this job page text:',
      excerpt,
    ].join('\n');

    const rawResponse = await session.prompt(promptText, {
      responseConstraint: JOB_EXTRACTION_SCHEMA,
    });

    let parsed: AiExtractedFields | null = null;
    try {
      const candidate = JSON.parse(rawResponse) as unknown;
      if (candidate && typeof candidate === 'object') {
        parsed = candidate as AiExtractedFields;
      }
    } catch {
      console.warn('Built-in LanguageModel returned invalid JSON');
      return tier1Result;
    }

    if (!parsed) return tier1Result;

    const pick = (existing: string, aiValue?: string): string => {
      const cleanAi = typeof aiValue === 'string' ? aiValue.trim() : '';
      if (options?.forceOverride) {
        return cleanAi || existing;
      }
      return existing.trim() ? existing : cleanAi;
    };

    const company = pick(tier1Result.company, parsed.company);
    const jobTitle = pick(tier1Result.jobTitle, parsed.jobTitle);
    const location = pick(tier1Result.location, parsed.location);
    const salary = pick(tier1Result.salary, parsed.salary);
    const contactInfo = pick(tier1Result.contactInfo, parsed.contactInfo);
    const descriptionSummary = pick(
      tier1Result.descriptionSummary,
      parsed.descriptionSummary
        ? summarizeDescription(parsed.descriptionSummary)
        : '',
    );

    const confidence =
      company && jobTitle ? 'high' : company || jobTitle ? 'medium' : tier1Result.confidence;

    return {
      ...tier1Result,
      company,
      jobTitle,
      location,
      salary,
      contactInfo,
      descriptionSummary,
      confidence,
      needsAiRefinement: !company || !jobTitle,
      tier: 'ai-refined',
    };
  } catch (err) {
    console.warn('Built-in LanguageModel refinement failed:', err);
    return tier1Result;
  } finally {
    if (session) {
      session.destroy();
    }
  }
}
