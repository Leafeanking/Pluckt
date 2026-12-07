import { describe, expect, it } from 'vitest';
import {
  cleanJobUrl,
  detectSourceMethod,
  isScrapableWebUrl,
  normalizeJobUrl,
} from '../../src/utils/url';

describe('URL Normalization & Source Detection Contract (SPEC §5.1, §5.2)', () => {
  describe('isScrapableWebUrl', () => {
    it('accepts standard http and https job posting URLs', () => {
      expect(isScrapableWebUrl('https://boards.greenhouse.io/acme/jobs/123')).toBe(
        true,
      );
      expect(isScrapableWebUrl('http://localhost:3000/careers/engineer')).toBe(true);
    });

    it('rejects browser internal, extension, file, blank, and Chrome Web Store URLs', () => {
      expect(isScrapableWebUrl('chrome://extensions')).toBe(false);
      expect(isScrapableWebUrl('chrome://newtab')).toBe(false);
      expect(isScrapableWebUrl('chrome-extension://abcdef/popup.html')).toBe(false);
      expect(isScrapableWebUrl('about:blank')).toBe(false);
      expect(isScrapableWebUrl('file:///home/user/job.html')).toBe(false);
      expect(isScrapableWebUrl('javascript:alert(1)')).toBe(false);
      expect(
        isScrapableWebUrl('https://chromewebstore.google.com/detail/pluckt/abc'),
      ).toBe(false);
      expect(
        isScrapableWebUrl('https://chrome.google.com/webstore/detail/pluckt/abc'),
      ).toBe(false);
      expect(isScrapableWebUrl('')).toBe(false);
      expect(isScrapableWebUrl(null)).toBe(false);
      expect(isScrapableWebUrl(undefined)).toBe(false);
    });
  });

  describe('cleanJobUrl & normalizeJobUrl', () => {
    it('strips tracking parameters while preserving essential job-identifying query params', () => {
      const messy =
        'https://Boards.Greenhouse.io/acme/jobs/999/?gh_jid=881122&utm_source=linkedin&utm_medium=social&fbclid=xyz&gclid=123&mc_cid=abc&trk=public_jobs&refId=r1&trackingId=t1&lipi=urn1&lever-source=Indeed#apply-now';

      const cleaned = cleanJobUrl(messy);
      expect(cleaned).toContain('gh_jid=881122');
      expect(cleaned).not.toContain('utm_source');
      expect(cleaned).not.toContain('fbclid');
      expect(cleaned).not.toContain('gclid');
      expect(cleaned).not.toContain('mc_cid');
      expect(cleaned).not.toContain('trk=');
      expect(cleaned).not.toContain('refId=');
      expect(cleaned).not.toContain('trackingId=');
      expect(cleaned).not.toContain('lipi=');
      expect(cleaned).not.toContain('lever-source=');
      expect(cleaned).not.toContain('#apply-now');
    });

    it('keeps different jobs on the same base path distinct via gh_jid, jk, currentJobId, jobId, reqId, id', () => {
      const jobA = normalizeJobUrl('https://boards.greenhouse.io/acme?gh_jid=111');
      const jobB = normalizeJobUrl('https://boards.greenhouse.io/acme?gh_jid=222');
      expect(jobA).not.toBe(jobB);

      const indeedA = normalizeJobUrl('https://www.indeed.com/viewjob?jk=AbCd99');
      const indeedB = normalizeJobUrl('https://www.indeed.com/viewjob?jk=XyZw11');
      expect(indeedA).not.toBe(indeedB);
      expect(indeedA).toContain('jk=AbCd99'); // preserves case-sensitive token

      const linkedinA = normalizeJobUrl(
        'https://www.linkedin.com/jobs/search/?currentJobId=4001&trk=foo',
      );
      const linkedinB = normalizeJobUrl(
        'https://www.linkedin.com/jobs/search/?currentJobId=4002&trk=bar',
      );
      expect(linkedinA).not.toBe(linkedinB);

      for (const param of ['jobId=55', 'reqId=R-9', 'id=77']) {
        expect(normalizeJobUrl(`https://jobs.example.com/open?${param}`)).toContain(
          param,
        );
      }
    });

    it('normalizes trailing slashes, scheme/host casing, fragments, and query parameter order for duplicate matching', () => {
      const url1 = normalizeJobUrl(
        'HTTPS://Jobs.Lever.co/vercel/role-123/?utm_campaign=fall&id=42&jobId=9#section',
      );
      const url2 = normalizeJobUrl(
        'https://jobs.lever.co/vercel/role-123?jobId=9&id=42',
      );
      expect(url1).toBe(url2);
      expect(url1).toBe('https://jobs.lever.co/vercel/role-123?id=42&jobId=9');
    });
  });

  describe('detectSourceMethod (SPEC §5.2)', () => {
    it('maps all 9 major job platforms including subdomains to human-readable source labels', () => {
      const cases: Array<[string, string]> = [
        ['https://www.linkedin.com/jobs/view/123', 'Online - LinkedIn'],
        ['https://www.indeed.com/viewjob?jk=abc', 'Online - Indeed'],
        ['https://boards.greenhouse.io/stripe/jobs/1', 'Online - Greenhouse'],
        ['https://job-boards.greenhouse.io/anthropic/jobs/2', 'Online - Greenhouse'],
        ['https://jobs.lever.co/vercel/123', 'Online - Lever'],
        ['https://nvidia.wd5.myworkdayjobs.com/en-US/Site/job/1', 'Online - Workday'],
        ['https://www.workday.com/jobs/1', 'Online - Workday'],
        ['https://jobs.ashbyhq.com/linear/abc', 'Online - Ashby'],
        ['https://www.glassdoor.com/job-listing/123', 'Online - Glassdoor'],
        ['https://wellfound.com/jobs/123', 'Online - Wellfound'],
        ['https://www.ziprecruiter.com/jobs/123', 'Online - ZipRecruiter'],
      ];

      for (const [url, expected] of cases) {
        expect(detectSourceMethod(url)).toBe(expected);
      }
    });

    it('formats company website domains cleanly and strips leading www.', () => {
      expect(detectSourceMethod('https://www.stripe.com/jobs/listing/123')).toBe(
        'Online - Company Website (stripe.com)',
      );
      expect(detectSourceMethod('https://careers.oxide.computer/openings/1')).toBe(
        'Online - Company Website (careers.oxide.computer)',
      );
    });
  });
});
