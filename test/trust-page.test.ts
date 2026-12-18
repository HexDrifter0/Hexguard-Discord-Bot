import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const docsDirectory = fileURLToPath(new URL('../docs/', import.meta.url));
const trustPagePath = resolve(docsDirectory, 'trust.html');
const trustPage = readFileSync(trustPagePath, 'utf8');

describe('Trust & Safety page', () => {
  it('exists and documents the live Recommended permission integer', () => {
    expect(existsSync(trustPagePath)).toBe(true);
    expect(trustPage).toContain('1495454051478');
    expect(trustPage).toContain('MessageContent');
    expect(trustPage).toContain('GuildMembers');
    expect(trustPage.match(/<tr><td data-label="Permission"/g)).toHaveLength(17);
  });

  it('resolves every local link and fragment on the page', () => {
    const links = Array.from(trustPage.matchAll(/href=["']([^"']+)["']/g), (match) => match[1]);

    for (const href of links) {
      if (/^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(href)) continue;

      const targetUrl = new URL(href, 'https://hexguard.test/docs/trust.html');
      const targetName = decodeURIComponent(targetUrl.pathname.split('/').pop() || 'index.html');
      const targetPath = resolve(docsDirectory, targetName);

      expect(targetPath.startsWith(docsDirectory)).toBe(true);
      expect(existsSync(targetPath), `Missing local target for ${href}`).toBe(true);

      if (targetUrl.hash) {
        const targetContent = readFileSync(targetPath, 'utf8');
        const fragment = decodeURIComponent(targetUrl.hash.slice(1));
        expect(
          targetContent.includes(`id="${fragment}"`) ||
            targetContent.includes(`name="${fragment}"`),
          `Missing fragment #${fragment} in ${targetName}`,
        ).toBe(true);
      }
    }
  });

  it('is linked from the navigation and Trust & Safety footer on site pages', () => {
    const pages = readdirSync(docsDirectory).filter((name) => name.endsWith('.html'));

    for (const page of pages) {
      const content = readFileSync(resolve(docsDirectory, page), 'utf8');

      if (content.includes('<nav id="home-navigation"')) {
        expect(content, `${page} is missing the Trust & Safety navigation link`).toContain(
          'href="trust.html"',
        );
      }

      if (content.includes('<nav class="footer-trust"')) {
        expect(content, `${page} is missing the Trust & Safety footer link`).toContain(
          'href="trust.html"',
        );
      }
    }
  });
});
