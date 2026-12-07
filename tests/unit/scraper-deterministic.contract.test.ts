import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';
import { extractJobFromPage } from '../../src/scraper/pageExtractor';
import type { ScrapeResult } from '../../src/types';
import {
  GREENHOUSE_JOB_HTML,
  JSON_LD_JOB_POSTING_HTML,
  LEVER_JOB_HTML,
  LINKEDIN_JOB_HTML,
  MESSY_AMBIGUOUS_PAGE_HTML,
  UNSTRUCTURED_STARTUP_HTML,
  WORKDAY_JOB_HTML,
  type JobPageFixture,
} from '../fixtures/jobPages';

/**
 * Executes extractJobFromPage inside a fresh, isolated JSDOM realm using its serialized
 * `.toString()` source — matching Chrome MV3 `chrome.scripting.executeScript({ func })`.
 * Any closure capture or external module import inside `extractJobFromPage` will fail here.
 */
function runSerializedInIsolatedDom(fixture: JobPageFixture): ScrapeResult {
  const dom = new JSDOM(fixture.html, {
    url: fixture.url,
    runScripts: 'outside-only',
  });
  try {
    const fnSource = extractJobFromPage.toString();
    return dom.window.eval(`(${fnSource})()`) as ScrapeResult;
  } finally {
    dom.window.close();
  }
}

describe('Tier-1 Deterministic Page Extractor Contract (ARCHITECTURE §3)', () => {
  it('must be 100% self-contained with zero external closures when serialized for executeScript', () => {
    const result = runSerializedInIsolatedDom(JSON_LD_JOB_POSTING_HTML);
    expect(result).toBeDefined();
    expect(typeof result.company).toBe('string');
  });

  it('extracts Schema.org JobPosting JSON-LD (@graph, TELECOMMUTE, MonetaryAmount, HTML description)', () => {
    const res = runSerializedInIsolatedDom(JSON_LD_JOB_POSTING_HTML);
    expect(res.tier).toBe('json-ld');
    expect(res.confidence).toBe('high');
    expect(res.needsAiRefinement).toBe(false);
    expect(res.company).toBe('Linear');
    expect(res.jobTitle).toBe('Staff Frontend Engineer');
    expect(res.location).toMatch(/Remote/i);
    expect(res.location).toMatch(/San Francisco/i);
    expect(res.salary).toContain('145,000');
    expect(res.salary).toContain('175,000');
    expect(res.description).toContain('Build fast, keyboard-first web software.');
    expect(res.description).toContain('Own React & TypeScript architecture');
    expect(res.description).not.toContain('<ul>');
    expect(res.description).not.toContain('&amp;');
  });

  it('extracts LinkedIn job postings via site-specific DOM adapter and strips tracking params', () => {
    const res = runSerializedInIsolatedDom(LINKEDIN_JOB_HTML);
    expect(res.tier).toBe('site-adapter');
    expect(res.company).toBe('Figma');
    expect(res.jobTitle).toBe('Principal Platform Engineer');
    expect(res.location).toMatch(/San Francisco/i);
    expect(res.location).toMatch(/Hybrid/i);
    expect(res.sourceMethod).toBe('Online - LinkedIn');
    expect(res.url).not.toContain('trk=');
    expect(res.salary).toContain('190,000');
    expect(res.description).toContain('core developer infrastructure');
    expect(res.confidence).toBe('high');
  });

  it('extracts Greenhouse postings cleanly (stripping leading "at " in company-name)', () => {
    const res = runSerializedInIsolatedDom(GREENHOUSE_JOB_HTML);
    expect(res.tier).toBe('site-adapter');
    expect(res.company).toBe('Anthropic');
    expect(res.jobTitle).toBe('Security Engineer');
    expect(res.location).toContain('New York, NY');
    expect(res.sourceMethod).toBe('Online - Greenhouse');
    expect(res.description).toContain('Protect critical AI model weights');
  });

  it('extracts Lever postings cleanly and strips lever-source tracking param', () => {
    const res = runSerializedInIsolatedDom(LEVER_JOB_HTML);
    expect(res.tier).toBe('site-adapter');
    expect(res.company).toBe('Vercel');
    expect(res.jobTitle).toBe('Developer Experience Engineer');
    expect(res.location).toMatch(/Remote/i);
    expect(res.sourceMethod).toBe('Online - Lever');
    expect(res.url).not.toContain('lever-source');
    expect(res.description).toContain('Next.js developers');
  });

  it('extracts Workday postings cleanly via data-automation-id selectors', () => {
    const res = runSerializedInIsolatedDom(WORKDAY_JOB_HTML);
    expect(res.tier).toBe('site-adapter');
    expect(res.company).toBe('NVIDIA');
    expect(res.jobTitle).toBe('Senior Compiler Engineer');
    expect(res.location).toContain('Santa Clara');
    expect(res.sourceMethod).toBe('Online - Workday');
    expect(res.salary).toContain('160,000');
    expect(res.description).toContain('CUDA LLVM backend');
  });

  it('extracts unstructured career pages via heuristics, excluding nav/footer/script from rawPageExcerpt', () => {
    const res = runSerializedInIsolatedDom(UNSTRUCTURED_STARTUP_HTML);
    expect(res.company).toBe('Oxide Computer');
    expect(res.jobTitle).toBe('Staff Systems Engineer');
    expect(res.location).toMatch(/Remote/i);
    expect(res.salary).toContain('185,000');
    expect(res.contactInfo).toContain('talent@oxide.computer');
    expect(res.sourceMethod).toBe('Online - Company Website (oxide.computer)');
    expect(res.url).not.toContain('utm_source');
    expect(res.rawPageExcerpt.length).toBeLessThanOrEqual(5000);
    expect(res.rawPageExcerpt).not.toContain('Navigation Menu Noise');
    expect(res.rawPageExcerpt).not.toContain('Footer Noise');
    expect(res.rawPageExcerpt).not.toContain('tracking script noise');
  });

  it('flags messy ambiguous pages with low confidence and needsAiRefinement = true', () => {
    const res = runSerializedInIsolatedDom(MESSY_AMBIGUOUS_PAGE_HTML);
    expect(res.confidence).toBe('low');
    expect(res.needsAiRefinement).toBe(true);
    expect(res.rawPageExcerpt).toContain('Founding Autonomy Engineer');
    expect(res.rawPageExcerpt).toContain('Stealth Robotics Co.');
  });
});
