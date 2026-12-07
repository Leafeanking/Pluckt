const RESTRICTED_PREFIXES = [
  'chrome://',
  'chrome-extension://',
  'about:',
  'edge://',
  'view-source:',
  'file://',
  'javascript:',
  'data:',
  'devtools://',
];

const TRACKING_PARAM_EXACT = new Set([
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

function isTrackingParam(paramName: string): boolean {
  const lower = paramName.toLowerCase();
  return lower.startsWith('utm_') || TRACKING_PARAM_EXACT.has(lower);
}

function parseWebUrl(rawUrl: string): URL | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function isScrapableWebUrl(rawUrl: string | undefined | null): boolean {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  const lower = trimmed.toLowerCase();
  if (RESTRICTED_PREFIXES.some((prefix) => lower.startsWith(prefix))) {
    return false;
  }
  const parsed = parseWebUrl(trimmed);
  if (!parsed) return false;
  const host = parsed.hostname.toLowerCase();
  if (host === 'chromewebstore.google.com') {
    return false;
  }
  if (
    host === 'chrome.google.com' &&
    parsed.pathname.toLowerCase().startsWith('/webstore')
  ) {
    return false;
  }
  return true;
}

export function cleanJobUrl(rawUrl: string): string {
  const parsed = parseWebUrl(rawUrl);
  if (!parsed) return rawUrl.trim();

  const kept = new URLSearchParams();
  for (const [key, value] of parsed.searchParams.entries()) {
    if (!isTrackingParam(key)) {
      kept.append(key, value);
    }
  }

  parsed.hash = '';
  const query = kept.toString();
  parsed.search = query ? `?${query}` : '';
  return parsed.toString();
}

export function normalizeJobUrl(rawUrl: string): string {
  const cleaned = cleanJobUrl(rawUrl);
  const parsed = parseWebUrl(cleaned);
  if (!parsed) return cleaned.trim();

  const protocol = parsed.protocol.toLowerCase();
  const hostname = parsed.hostname.toLowerCase();
  const port = parsed.port ? `:${parsed.port}` : '';

  let pathname = parsed.pathname;
  if (pathname.length > 1 && pathname.endsWith('/')) {
    pathname = pathname.slice(0, -1);
  } else if (pathname === '/') {
    pathname = '';
  }

  const entries = [...parsed.searchParams.entries()].sort((a, b) => {
    const keyCmp = a[0].localeCompare(b[0]);
    if (keyCmp !== 0) return keyCmp;
    return a[1].localeCompare(b[1]);
  });

  const sortedParams = new URLSearchParams();
  for (const [k, v] of entries) {
    sortedParams.append(k, v);
  }
  const query = sortedParams.toString();
  return `${protocol}//${hostname}${port}${pathname}${query ? `?${query}` : ''}`;
}

export function detectSourceMethod(rawUrl: string): string {
  const parsed = parseWebUrl(rawUrl);
  if (!parsed) return 'Online - Company Website';

  const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
  for (const entry of PLATFORM_MAP) {
    for (const domain of entry.domains) {
      if (host === domain || host.endsWith(`.${domain}`)) {
        return entry.label;
      }
    }
  }

  return `Online - Company Website (${host})`;
}
