import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const REPO_ROOT = resolve(__dirname, '../..');
const PUBLIC_DIR = join(REPO_ROOT, 'public');
const MANIFEST_PATH = join(PUBLIC_DIR, 'manifest.json');
const CHROMEWEBSTORE_PATH = join(REPO_ROOT, 'CHROMEWEBSTORE.md');

interface ManifestV3Shape {
  manifest_version?: number;
  name?: string;
  version?: string;
  permissions?: string[];
  host_permissions?: string[];
  action?: {
    default_popup?: string;
    default_title?: string;
    default_icon?: Record<string, string>;
  };
  side_panel?: {
    default_path?: string;
  };
  background?: {
    service_worker?: string;
    scripts?: unknown;
  };
  icons?: Record<string, string>;
  browser_action?: unknown;
  page_action?: unknown;
}

function readPngDimensions(filePath: string): { width: number; height: number } {
  const buf = readFileSync(filePath);
  // PNG 8-byte signature: 89 50 4E 47 0D 0A 1A 0A
  const pngSig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  for (let i = 0; i < pngSig.length; i++) {
    expect(buf[i], `Invalid PNG header byte ${i} in ${filePath}`).toBe(pngSig[i]);
  }
  const chunkType = buf.toString('ascii', 12, 16);
  expect(chunkType, `Missing IHDR chunk in ${filePath}`).toBe('IHDR');
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  return { width, height };
}

describe('Manifest V3, Icon Integrity, CSP & Store Readiness Contract (DoD)', () => {
  it('declares a valid Manifest V3 public/manifest.json with all required Pluckt permissions and entrypoints', () => {
    expect(
      existsSync(MANIFEST_PATH),
      'Missing public/manifest.json',
    ).toBe(true);

    const manifest = JSON.parse(
      readFileSync(MANIFEST_PATH, 'utf8'),
    ) as ManifestV3Shape;

    expect(manifest.manifest_version).toBe(3);
    expect(manifest.name).toMatch(/Pluckt/i);
    expect(manifest.browser_action).toBeUndefined();
    expect(manifest.page_action).toBeUndefined();
    expect(manifest.background?.scripts).toBeUndefined();

    expect(manifest.permissions).toEqual(
      expect.arrayContaining([
        'storage',
        'unlimitedStorage',
        'sidePanel',
        'tabs',
        'scripting',
        'contextMenus',
        'alarms',
      ]),
    );
    expect(manifest.host_permissions).toContain('<all_urls>');
    expect(manifest.action?.default_popup).toBeTruthy();
    expect(manifest.side_panel?.default_path).toBeTruthy();
    expect(manifest.background?.service_worker).toBeTruthy();
  });

  it('includes real PNG icon files matching every declared dimension (16x16, 48x48, 128x128)', () => {
    expect(existsSync(MANIFEST_PATH)).toBe(true);
    const manifest = JSON.parse(
      readFileSync(MANIFEST_PATH, 'utf8'),
    ) as ManifestV3Shape;

    const iconSets = [manifest.icons, manifest.action?.default_icon].filter(
      Boolean,
    ) as Array<Record<string, string>>;

    expect(iconSets.length).toBeGreaterThan(0);

    for (const iconMap of iconSets) {
      for (const sizeKey of ['16', '48', '128']) {
        const relPath = iconMap[sizeKey];
        expect(relPath, `Missing icon entry for size ${sizeKey}`).toBeTruthy();
        const absPath = join(PUBLIC_DIR, relPath);
        expect(
          existsSync(absPath),
          `Referenced icon file does not exist: ${absPath}`,
        ).toBe(true);

        const dims = readPngDimensions(absPath);
        const expectedSize = Number(sizeKey);
        expect(dims).toEqual({ width: expectedSize, height: expectedSize });
      }
    }
  });

  it('has zero inline <script> blocks or inline event handlers in popup and sidepanel HTML', () => {
    const htmlPaths = [
      join(REPO_ROOT, 'src/popup/index.html'),
      join(REPO_ROOT, 'src/sidepanel/index.html'),
    ];

    for (const htmlPath of htmlPaths) {
      expect(existsSync(htmlPath), `Missing ${htmlPath}`).toBe(true);
      const html = readFileSync(htmlPath, 'utf8');
      // Any <script> tag must have a src attribute and no inline code body
      const scriptTags = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
      for (const [, attrs, body] of scriptTags) {
        expect(attrs, `Inline script without src in ${htmlPath}`).toMatch(/\bsrc=/i);
        expect(body.trim(), `Non-empty inline script body in ${htmlPath}`).toBe('');
      }
      expect(
        /\son(click|change|submit|load|input)=/i.test(html),
        `Inline event handler found in ${htmlPath}`,
      ).toBe(false);
    }
  });

  it('provides CHROMEWEBSTORE.md documenting every declared permission in plain English', () => {
    expect(
      existsSync(CHROMEWEBSTORE_PATH),
      'Missing CHROMEWEBSTORE.md at repo root',
    ).toBe(true);

    const storeDoc = readFileSync(CHROMEWEBSTORE_PATH, 'utf8');
    const manifest = JSON.parse(
      readFileSync(MANIFEST_PATH, 'utf8'),
    ) as ManifestV3Shape;

    for (const perm of manifest.permissions ?? []) {
      expect(
        storeDoc,
        `CHROMEWEBSTORE.md must justify permission "${perm}"`,
      ).toContain(perm);
    }
    expect(storeDoc).toContain('<all_urls>');
    expect(new RegExp('unem' + 'ploy', 'i').test(storeDoc)).toBe(false);
  });
});
