import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const REPO_ROOT = resolve(__dirname, '../..');
const FORBIDDEN_TERM_REGEX = new RegExp('unem' + 'ploy', 'i');

function collectFiles(dir: string, extensions: string[]): string[] {
  const results: string[] = [];
  let entries: string[];
  try {
    entries = readdirSync(dir);
  } catch {
    return results;
  }
  for (const entry of entries) {
    if (entry === 'node_modules' || entry === 'dist' || entry === '.git') {
      continue;
    }
    const fullPath = join(dir, entry);
    const stat = statSync(fullPath);
    if (stat.isDirectory()) {
      results.push(...collectFiles(fullPath, extensions));
    } else if (extensions.some((ext) => entry.endsWith(ext))) {
      results.push(fullPath);
    }
  }
  return results;
}

describe('Repository Hygiene & MV3 Static Safety Contract', () => {
  it('contains zero forbidden legacy terminology across README, docs, src, and tests', () => {
    const files = [
      join(REPO_ROOT, 'README.md'),
      join(REPO_ROOT, 'package.json'),
      ...collectFiles(join(REPO_ROOT, 'docs'), ['.md']),
      ...collectFiles(join(REPO_ROOT, 'src'), ['.ts', '.tsx', '.html', '.css']),
      ...collectFiles(join(REPO_ROOT, 'tests'), ['.ts', '.tsx']),
    ];

    for (const file of files) {
      const content = readFileSync(file, 'utf8');
      expect(
        FORBIDDEN_TERM_REGEX.test(content),
        `Forbidden terminology found in ${file}`,
      ).toBe(false);
    }
  });

  it('contains zero eval(), new Function(), or banned MV3 APIs in src/', () => {
    const srcFiles = collectFiles(join(REPO_ROOT, 'src'), ['.ts', '.tsx']);
    const bannedPatterns: Array<{ pattern: RegExp; reason: string }> = [
      { pattern: /\beval\s*\(/, reason: 'CSP forbids eval() in extension pages' },
      {
        pattern: /\bnew\s+Function\s*\(/,
        reason: 'CSP forbids new Function() in extension pages',
      },
      {
        pattern: /chrome\.windows\.query/,
        reason: 'MV3 Rule 19: chrome.windows.query does not exist',
      },
      {
        pattern: /openPanelOnActionIconClick/,
        reason: 'MV3 Rule 2: must be openPanelOnActionClick',
      },
      {
        pattern: /self\.ai\.languageModel/,
        reason: 'Deprecated Prompt API namespace; use LanguageModel directly',
      },
      {
        pattern: /aiLanguageModelOriginTrial/,
        reason: 'Expired Prompt API origin trial permission',
      },
    ];

    for (const file of srcFiles) {
      const content = readFileSync(file, 'utf8');
      for (const { pattern, reason } of bannedPatterns) {
        expect(pattern.test(content), `${reason} (in ${file})`).toBe(false);
      }
    }
  });
});
