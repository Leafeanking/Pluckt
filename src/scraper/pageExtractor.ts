import type {
  ScrapeConfidence,
  ScrapeResult,
  ScrapeSourceTier,
} from '../types';

/**
 * Self-contained DOM / JSON-LD / ATS extractor executed via
 * `chrome.scripting.executeScript({ target: { tabId }, func: extractJobFromPage, args: [url] })`.
 *
 * IMPORTANT: Zero external imports or closure references may be used inside this
 * function because Chrome serializes `func.toString()` into an isolated tab realm.
 */
export function extractJobFromPage(overrideUrl?: string): ScrapeResult {
  const rawUrl =
    typeof overrideUrl === 'string' && overrideUrl.trim().length > 0
      ? overrideUrl.trim()
      : window.location.href;

  const TRACKING_EXACT = new Set([
    'fbclid',
    'gclid',
    'gclsrc',
    'dclid',
    'msclkid',
    'yclid',
    'mc_cid',
    'mc_eid',
    'trk',
    'trkinfo',
    'refid',
    'trackingid',
    'lipi',
    'lever-source',
    'gh_src',
    'ref',
    'referrer',
    'igshid',
    's_kwcid',
    '_hsenc',
    '_hsmi',
  ]);

  const PLATFORM_MAP: Array<{ domains: string[]; label: string }> = [
    { domains: ['linkedin.com'], label: 'Online - LinkedIn' },
    { domains: ['indeed.com'], label: 'Online - Indeed' },
    { domains: ['greenhouse.io'], label: 'Online - Greenhouse' },
    { domains: ['lever.co'], label: 'Online - Lever' },
    { domains: ['myworkdayjobs.com', 'workday.com'], label: 'Online - Workday' },
    { domains: ['ashbyhq.com'], label: 'Online - Ashby' },
    { domains: ['glassdoor.com'], label: 'Online - Glassdoor' },
    { domains: ['wellfound.com'], label: 'Online - Wellfound' },
    { domains: ['ziprecruiter.com'], label: 'Online - ZipRecruiter' },
  ];

  const GENERIC_HEADINGS = new Set([
    'join our team',
    'careers',
    'jobs',
    'open roles',
    'open positions',
    'work with us',
    'home',
    'welcome',
    'about us',
  ]);

  function cleanText(input: string | null | undefined): string {
    if (!input) return '';
    return input.replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
  }

  function cleanMultilineText(input: string | null | undefined): string {
    if (!input) return '';
    return input
      .replace(/\u00a0/g, ' ')
      .replace(/\r\n?/g, '\n')
      .replace(/[ \t]+\n/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .replace(/[ \t]{2,}/g, ' ')
      .trim();
  }

  function htmlToPlainText(html: string): string {
    if (!html) return '';
    const container = document.createElement('div');
    container.innerHTML = html;

    const blockTags = container.querySelectorAll(
      'p, div, li, br, h1, h2, h3, h4, h5, h6, tr',
    );
    blockTags.forEach((el) => {
      if (el.tagName === 'LI') {
        el.insertAdjacentText('afterbegin', '• ');
      }
      el.insertAdjacentText('afterend', '\n');
    });

    const raw = container.textContent ?? '';
    return cleanMultilineText(raw);
  }

  function summarize(text: string, maxLength = 240): string {
    const collapsed = cleanText(text);
    if (!collapsed) return '';
    if (collapsed.length <= maxLength) return collapsed;
    return `${collapsed.slice(0, maxLength - 1).trimEnd()}…`;
  }

  function buildCleanedAndNormalizedUrl(urlString: string): {
    url: string;
    normalizedUrl: string;
    hostname: string;
    sourceMethod: string;
  } {
    let parsed: URL;
    try {
      parsed = new URL(urlString);
    } catch {
      return {
        url: urlString,
        normalizedUrl: urlString,
        hostname: '',
        sourceMethod: 'Online - Company Website',
      };
    }

    const kept = new URLSearchParams();
    for (const [k, v] of parsed.searchParams.entries()) {
      const lower = k.toLowerCase();
      if (!lower.startsWith('utm_') && !TRACKING_EXACT.has(lower)) {
        kept.append(k, v);
      }
    }

    parsed.hash = '';
    const cleanedQuery = kept.toString();
    parsed.search = cleanedQuery ? `?${cleanedQuery}` : '';
    const cleanedUrl = parsed.toString();

    const protocol = parsed.protocol.toLowerCase();
    const hostname = parsed.hostname.toLowerCase();
    const port = parsed.port ? `:${parsed.port}` : '';
    let pathname = parsed.pathname;
    if (pathname.length > 1 && pathname.endsWith('/')) {
      pathname = pathname.slice(0, -1);
    } else if (pathname === '/') {
      pathname = '';
    }
    const sortedEntries = [...kept.entries()].sort((a, b) => {
      const keyCmp = a[0].localeCompare(b[0]);
      return keyCmp !== 0 ? keyCmp : a[1].localeCompare(b[1]);
    });
    const sortedParams = new URLSearchParams();
    for (const [k, v] of sortedEntries) {
      sortedParams.append(k, v);
    }
    const normQuery = sortedParams.toString();
    const normalizedUrl = `${protocol}//${hostname}${port}${pathname}${normQuery ? `?${normQuery}` : ''}`;

    const bareHost = hostname.replace(/^www\./, '');
    let sourceMethod = `Online - Company Website (${bareHost})`;
    for (const entry of PLATFORM_MAP) {
      if (
        entry.domains.some((d) => bareHost === d || bareHost.endsWith(`.${d}`))
      ) {
        sourceMethod = entry.label;
        break;
      }
    }

    return { url: cleanedUrl, normalizedUrl, hostname: bareHost, sourceMethod };
  }

  function extractSalaryFromText(text: string): string {
    if (!text) return '';
    const rangeMatch = text.match(
      /(\$[\d,]+(?:\.\d+)?(?:\s*[kK])?(?:\s*\/\s*(?:yr|year|hr|hour|mo|month))?\s*(?:-|–|—|to)\s*\$?[\d,]+(?:\.\d+)?(?:\s*[kK])?(?:\s*\/\s*(?:yr|year|hr|hour|mo|month))?(?:\s*(?:USD|CAD|EUR|GBP))?)/,
    );
    if (rangeMatch) {
      return cleanText(rangeMatch[1]);
    }
    const singleMatch = text.match(
      /(\$\d{2,3},\d{3}(?:\s*\/\s*(?:yr|year))?|\$\d+(?:\.\d+)?\s*\/\s*(?:hr|hour))/,
    );
    return singleMatch ? cleanText(singleMatch[1]) : '';
  }

  function extractContactFromDomAndText(text: string): string {
    const mailto = document.querySelector<HTMLAnchorElement>('a[href^="mailto:"]');
    if (mailto) {
      const href = mailto.getAttribute('href') ?? '';
      const addr = href.replace(/^mailto:/i, '').split('?')[0].trim();
      if (addr) return addr;
    }
    const emailMatch = text.match(
      /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/,
    );
    return emailMatch ? emailMatch[0] : '';
  }

  function extractLocationFromText(text: string): string {
    const lineMatch = text.match(
      /(?:^|\n)\s*Location\s*:\s*([^\n.]+)/i,
    );
    if (lineMatch) {
      return cleanText(lineMatch[1]);
    }
    const remoteMatch = text.match(
      /\b(Remote(?:\s*\([^)]+\))?|Hybrid(?:\s*[-–]\s*[^\n.]+)?)\b/i,
    );
    return remoteMatch ? cleanText(remoteMatch[1]) : '';
  }

  function buildRawExcerpt(): string {
    if (!document.body) return '';
    const clone = document.body.cloneNode(true) as HTMLElement;
    clone
      .querySelectorAll('nav, header, footer, script, style, noscript, svg, template')
      .forEach((el) => el.remove());
    const text = cleanMultilineText(clone.textContent);
    return text.slice(0, 5000);
  }

  function queryText(selectors: string[]): string {
    for (const sel of selectors) {
      const el = document.querySelector(sel);
      if (el) {
        const val = cleanText(el.textContent);
        if (val) return val;
      }
    }
    return '';
  }

  function queryMultiline(selectors: string[]): string {
    for (const sel of selectors) {
      const el = document.querySelector(sel);
      if (el) {
        const val = htmlToPlainText(el.innerHTML || el.textContent || '');
        if (val) return val;
      }
    }
    return '';
  }

  function getMetaContent(attrName: string, attrValue: string): string {
    const el = document.querySelector<HTMLMetaElement>(
      `meta[${attrName}="${attrValue}"]`,
    );
    return cleanText(el?.getAttribute('content'));
  }

  function formatNumber(n: unknown): string {
    const num = Number(n);
    if (!Number.isFinite(num) || num <= 0) return '';
    return num.toLocaleString('en-US');
  }

  function parseJsonLd(): {
    company: string;
    jobTitle: string;
    location: string;
    salary: string;
    description: string;
    found: boolean;
  } {
    const scripts = document.querySelectorAll(
      'script[type="application/ld+json"]',
    );

    const findJobPosting = (node: unknown): Record<string, unknown> | null => {
      if (!node || typeof node !== 'object') return null;
      if (Array.isArray(node)) {
        for (const item of node) {
          const hit = findJobPosting(item);
          if (hit) return hit;
        }
        return null;
      }
      const obj = node as Record<string, unknown>;
      const typeField = obj['@type'];
      const isJobPosting =
        typeField === 'JobPosting' ||
        (Array.isArray(typeField) && typeField.includes('JobPosting'));
      if (isJobPosting) return obj;
      if (Array.isArray(obj['@graph'])) {
        return findJobPosting(obj['@graph']);
      }
      return null;
    };

    for (const script of scripts) {
      const text = script.textContent?.trim();
      if (!text) continue;
      let parsed: unknown;
      try {
        parsed = JSON.parse(text);
      } catch {
        continue;
      }
      const posting = findJobPosting(parsed);
      if (!posting) continue;

      const jobTitle = cleanText(
        typeof posting.title === 'string' ? posting.title : '',
      );

      let company = '';
      if (
        posting.hiringOrganization &&
        typeof posting.hiringOrganization === 'object'
      ) {
        const org = posting.hiringOrganization as Record<string, unknown>;
        if (typeof org.name === 'string') {
          company = cleanText(org.name);
        }
      } else if (typeof posting.hiringOrganization === 'string') {
        company = cleanText(posting.hiringOrganization);
      }

      const locParts: string[] = [];
      const jobLocationType = cleanText(
        typeof posting.jobLocationType === 'string'
          ? posting.jobLocationType
          : '',
      );
      if (/TELECOMMUTE/i.test(jobLocationType)) {
        locParts.push('Remote');
      }

      const extractPlace = (place: unknown): string => {
        if (!place || typeof place !== 'object') return '';
        const p = place as Record<string, unknown>;
        const addr =
          p.address && typeof p.address === 'object'
            ? (p.address as Record<string, unknown>)
            : null;
        if (addr) {
          const city = cleanText(
            typeof addr.addressLocality === 'string'
              ? addr.addressLocality
              : '',
          );
          const region = cleanText(
            typeof addr.addressRegion === 'string' ? addr.addressRegion : '',
          );
          const country = cleanText(
            typeof addr.addressCountry === 'string' ? addr.addressCountry : '',
          );
          return [city, region || country].filter(Boolean).join(', ');
        }
        return cleanText(typeof p.name === 'string' ? p.name : '');
      };

      const rawJobLoc = posting.jobLocation;
      const geoLoc = Array.isArray(rawJobLoc)
        ? rawJobLoc.map(extractPlace).filter(Boolean).join('; ')
        : extractPlace(rawJobLoc);
      if (geoLoc) locParts.push(geoLoc);
      const location = locParts.join(' - ');

      let salary = '';
      if (posting.baseSalary && typeof posting.baseSalary === 'object') {
        const base = posting.baseSalary as Record<string, unknown>;
        const currency =
          typeof base.currency === 'string' && base.currency !== 'USD'
            ? `${base.currency} `
            : '$';
        const val =
          base.value && typeof base.value === 'object'
            ? (base.value as Record<string, unknown>)
            : base;
        const minStr = formatNumber(val.minValue ?? val.value);
        const maxStr = formatNumber(val.maxValue);
        const unitRaw =
          typeof val.unitText === 'string' ? val.unitText.toUpperCase() : '';
        const unitSuffix =
          unitRaw === 'YEAR'
            ? '/yr'
            : unitRaw === 'HOUR'
              ? '/hr'
              : unitRaw === 'MONTH'
                ? '/mo'
                : '';
        if (minStr && maxStr) {
          salary = `${currency}${minStr} - ${currency}${maxStr}${unitSuffix}`;
        } else if (minStr) {
          salary = `${currency}${minStr}${unitSuffix}`;
        }
      }

      const description =
        typeof posting.description === 'string'
          ? htmlToPlainText(posting.description)
          : '';

      return {
        company,
        jobTitle,
        location,
        salary,
        description,
        found: Boolean(company || jobTitle || description),
      };
    }

    return {
      company: '',
      jobTitle: '',
      location: '',
      salary: '',
      description: '',
      found: false,
    };
  }

  function runSiteAdapter(hostname: string): {
    matched: boolean;
    company: string;
    jobTitle: string;
    location: string;
    salary: string;
    description: string;
  } {
    const empty = {
      matched: false,
      company: '',
      jobTitle: '',
      location: '',
      salary: '',
      description: '',
    };

    // LinkedIn
    if (hostname === 'linkedin.com' || hostname.endsWith('.linkedin.com')) {
      const jobTitle = queryText([
        '.job-details-jobs-unified-top-card__job-title',
        '.top-card-layout__title',
        'h1',
      ]);
      const company = queryText([
        '.job-details-jobs-unified-top-card__company-name a',
        '.job-details-jobs-unified-top-card__company-name',
        '.topcard__org-name-link',
      ]);
      const locMain = queryText([
        '.job-details-jobs-unified-top-card__primary-description-container span',
        '.topcard__flavor--bullet',
      ]);
      const workMode = queryText([
        '.job-details-jobs-unified-top-card__content--two-pane .ui-label',
        '.ui-label',
      ]);
      const location =
        workMode && locMain && !locMain.toLowerCase().includes(workMode.toLowerCase())
          ? `${workMode} - ${locMain}`
          : locMain || workMode;
      const salaryPill = queryText([
        '.job-details-preferences-and-skills__pill',
        '.compensation__salary',
      ]);
      const description = queryMultiline([
        '#job-details',
        '.jobs-description__content',
        '.description__text',
      ]);
      const salary =
        extractSalaryFromText(salaryPill) || extractSalaryFromText(description);
      return {
        matched: true,
        company,
        jobTitle,
        location,
        salary,
        description,
      };
    }

    // Greenhouse
    if (hostname === 'greenhouse.io' || hostname.endsWith('.greenhouse.io')) {
      const jobTitle = queryText(['.app-title', 'h1.heading', 'h1']);
      const rawCompany = queryText(['.company-name']);
      const company = rawCompany.replace(/^at\s+/i, '').trim();
      const location = queryText(['.location']);
      const description = queryMultiline(['#content', '.job-post-content']);
      const salary = extractSalaryFromText(description);
      return {
        matched: true,
        company,
        jobTitle,
        location,
        salary,
        description,
      };
    }

    // Lever
    if (hostname === 'lever.co' || hostname.endsWith('.lever.co')) {
      const jobTitle = queryText(['.posting-headline h2', 'h1']);
      const ogSite = getMetaContent('property', 'og:site_name');
      let company = ogSite;
      if (!company && document.title.includes(' - ')) {
        company = cleanText(document.title.split(' - ')[0]);
      }
      const locMain = queryText(['.posting-categories .location']);
      const workType = queryText(['.posting-categories .workplaceTypes']);
      const location = locMain || workType;
      const description = queryMultiline([
        '[data-qa="job-description"]',
        '.section-wrapper .content',
      ]);
      const salary = extractSalaryFromText(description);
      return {
        matched: true,
        company,
        jobTitle,
        location,
        salary,
        description,
      };
    }

    // Workday
    if (
      hostname === 'myworkdayjobs.com' ||
      hostname.endsWith('.myworkdayjobs.com') ||
      hostname === 'workday.com' ||
      hostname.endsWith('.workday.com')
    ) {
      const jobTitle = queryText([
        '[data-automation-id="jobPostingHeader"]',
        'h2[data-automation-id="jobPostingTitle"]',
        'h1',
      ]);
      const ogSite = getMetaContent('property', 'og:site_name');
      const company =
        ogSite || cleanText(hostname.split('.')[0]?.toUpperCase());
      const location = queryText([
        '[data-automation-id="locations"] dd',
        '[data-automation-id="locations"]',
      ]);
      const description = queryMultiline([
        '[data-automation-id="jobPostingDescription"]',
      ]);
      const salary = extractSalaryFromText(description);
      return {
        matched: true,
        company,
        jobTitle,
        location,
        salary,
        description,
      };
    }

    // Indeed
    if (hostname === 'indeed.com' || hostname.endsWith('.indeed.com')) {
      const jobTitle = queryText([
        '.jobsearch-JobInfoHeader-title',
        'h1[data-testid="jobsearch-JobInfoHeader-title"]',
        'h1',
      ]);
      const company = queryText([
        '[data-testid="inlineHeader-companyName"]',
        '[data-company-name="true"]',
      ]);
      const location = queryText([
        '[data-testid="inlineHeader-companyLocation"]',
        '[data-testid="job-location"]',
      ]);
      const salaryText = queryText(['#salaryInfoAndJobType']);
      const description = queryMultiline(['#jobDescriptionText']);
      const salary =
        extractSalaryFromText(salaryText) || extractSalaryFromText(description);
      return {
        matched: true,
        company,
        jobTitle,
        location,
        salary,
        description,
      };
    }

    // Ashby
    if (hostname === 'ashbyhq.com' || hostname.endsWith('.ashbyhq.com')) {
      const jobTitle = queryText(['h1.ashby-job-posting-heading', 'h1']);
      const company = getMetaContent('property', 'og:site_name');
      const location = queryText(['[data-testid="job-location"]', '.ashby-job-posting-location']);
      const description = queryMultiline(['[data-testid="job-description"]', 'main']);
      const salary = extractSalaryFromText(description);
      return {
        matched: true,
        company,
        jobTitle,
        location,
        salary,
        description,
      };
    }

    // Glassdoor, Wellfound, SmartRecruiters
    if (
      hostname === 'glassdoor.com' ||
      hostname.endsWith('.glassdoor.com') ||
      hostname === 'wellfound.com' ||
      hostname.endsWith('.wellfound.com') ||
      hostname === 'smartrecruiters.com' ||
      hostname.endsWith('.smartrecruiters.com')
    ) {
      const jobTitle = queryText(['h1[data-test="job-title"]', 'h1.job-title', 'h1']);
      const company =
        queryText(['[data-test="employer-name"]', '.employer-name']) ||
        getMetaContent('property', 'og:site_name');
      const location = queryText(['[data-test="location"]', '.job-location']);
      const description = queryMultiline([
        '[data-test="jobDescription"]',
        '.job-sections',
        'main',
      ]);
      const salary = extractSalaryFromText(description);
      return {
        matched: true,
        company,
        jobTitle,
        location,
        salary,
        description,
      };
    }

    return empty;
  }

  function runHeuristics(): {
    company: string;
    jobTitle: string;
    location: string;
    salary: string;
    contactInfo: string;
    description: string;
  } {
    const ogSiteName = getMetaContent('property', 'og:site_name');
    const ogTitle = getMetaContent('property', 'og:title');
    const h1Text = queryText(['main h1', 'article h1', 'h1']);
    const validH1 =
      h1Text && !GENERIC_HEADINGS.has(h1Text.toLowerCase()) ? h1Text : '';

    let company = ogSiteName;
    let jobTitle = ogTitle || validH1;

    const docTitle = cleanText(document.title);
    if (docTitle && !GENERIC_HEADINGS.has(docTitle.toLowerCase())) {
      const atMatch = docTitle.match(/^(.+?)\s+at\s+([^|–—-]+)$/i);
      if (atMatch) {
        if (!jobTitle) jobTitle = cleanText(atMatch[1]);
        if (!company) company = cleanText(atMatch[2]);
      } else if (/\s+[|–—-]\s+/.test(docTitle)) {
        const parts = docTitle.split(/\s+[|–—-]\s+/).map(cleanText).filter(Boolean);
        if (parts.length >= 2) {
          if (!jobTitle) jobTitle = parts[0];
          if (!company && !GENERIC_HEADINGS.has(parts[1].toLowerCase())) {
            company = parts[1];
          }
        }
      }
    }

    const description = queryMultiline([
      'main article',
      'main',
      'article',
      '[class*="description"]',
      '[id*="description"]',
    ]);
    const rawBodyText = cleanMultilineText(document.body?.textContent);
    const searchCorpus = description || rawBodyText;

    const location = extractLocationFromText(searchCorpus);
    const salary = extractSalaryFromText(searchCorpus);
    const contactInfo = extractContactFromDomAndText(searchCorpus);

    return {
      company,
      jobTitle,
      location,
      salary,
      contactInfo,
      description,
    };
  }

  const { url, normalizedUrl, hostname, sourceMethod } =
    buildCleanedAndNormalizedUrl(rawUrl);
  const rawPageExcerpt = buildRawExcerpt();

  const jsonLd = parseJsonLd();
  const siteAdapter = runSiteAdapter(hostname);
  const heuristic = runHeuristics();

  let tier: ScrapeSourceTier = 'heuristic';
  if (jsonLd.found) {
    tier = 'json-ld';
  } else if (siteAdapter.matched) {
    tier = 'site-adapter';
  }

  const company =
    jsonLd.company || siteAdapter.company || heuristic.company || '';
  const jobTitle =
    jsonLd.jobTitle || siteAdapter.jobTitle || heuristic.jobTitle || '';
  const location =
    jsonLd.location || siteAdapter.location || heuristic.location || '';
  const description =
    jsonLd.description ||
    siteAdapter.description ||
    heuristic.description ||
    rawPageExcerpt;
  const salary =
    jsonLd.salary ||
    siteAdapter.salary ||
    heuristic.salary ||
    extractSalaryFromText(description) ||
    '';
  const contactInfo =
    heuristic.contactInfo || extractContactFromDomAndText(description) || '';
  const descriptionSummary = summarize(description);

  let confidence: ScrapeConfidence = 'low';
  if (company && jobTitle) {
    confidence =
      tier === 'json-ld' || tier === 'site-adapter' || Boolean(description)
        ? 'high'
        : 'medium';
  } else if (company || jobTitle) {
    confidence = 'medium';
  }

  const needsAiRefinement = !company || !jobTitle || confidence === 'low';

  return {
    company,
    jobTitle,
    location,
    description,
    descriptionSummary,
    salary,
    contactInfo,
    sourceMethod,
    url,
    normalizedUrl,
    confidence,
    needsAiRefinement,
    tier,
    rawPageExcerpt,
  };
}
