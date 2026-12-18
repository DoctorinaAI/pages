import { readFileSync } from 'fs';
import { join } from 'path';
import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';

const legalPage = (slug: string) => {
  const html = readFileSync(join(__dirname, '..', 'pages', 'legal', slug, 'index.html'), 'utf8');
  return new JSDOM(html).window.document;
};

const legalContent = (slug: string, locale: string) => {
  const html = readFileSync(join(__dirname, '..', 'public', 'legal', 'content', slug, 'latest', `${locale}.html`), 'utf8');
  return new JSDOM(html).window.document;
};

const slugs = ['consultation-terms', 'consultation-privacy', 'consultation-sharing', 'consultation-refund'];
const locales = ['en', 'es', 'ru', 'pl', 'uk', 'be'];

// Translations can reorder legal references and times. The Polish payment
// example quotes the price once, while other locales quote it in two languages.
const contentBlocks = (doc: Document) =>
  Array.from(doc.querySelectorAll('h1, h2, p, li, th, td'), block => ({
    tag: block.tagName,
    section: block.textContent.match(/^\d+\.\d+\./)?.[0],
    numbers: new Set(block.textContent.match(/\d{2}:\d{2}–\d{2}:\d{2}|\d+/g) ?? []),
    links: Array.from(block.querySelectorAll('a'), link => link.getAttribute('href')),
  }));

describe('consultation legal pages', () => {
  it.each(slugs)(
    'publishes %s with a language selector and legal content loader', (slug) => {
      const doc = legalPage(slug);
      expect(doc.querySelector('main')?.getAttribute('data-legal')).toBe(slug);
      expect(doc.querySelector('main')?.hasAttribute('data-localize-title')).toBe(true);
      expect(doc.querySelector('[data-legal-locale-selector]')).not.toBeNull();
      expect(doc.querySelector('script[src="/legal/legal.js"]')).not.toBeNull();
      expect(doc.querySelector('link[href="/legal/legal.css"]')).not.toBeNull();
    },
  );

  it.each(slugs)('%s preserves structure, numbers and links across locales', (slug) => {
    const english = contentBlocks(legalContent(slug, 'en'));
    for (const locale of locales) {
      const doc = legalContent(slug, locale);
      expect(doc.querySelector('h1')?.textContent?.trim()).toBeTruthy();
      expect(contentBlocks(doc), locale).toEqual(english);
      expect(doc.body.textContent).not.toContain('8 December 2026');
    }
  });

  it.each(slugs)('%s latest and v1 contain the same pre-release copy in every locale', (slug) => {
    for (const locale of locales) {
      const latest = readFileSync(join(__dirname, '..', 'public', 'legal', 'content', slug, 'latest', `${locale}.html`), 'utf8');
      const v1 = readFileSync(join(__dirname, '..', 'public', 'legal', 'content', slug, 'v1', `${locale}.html`), 'utf8');
      expect(v1).toBe(latest);
    }
  });

  it('states the new automatic consultation refund condition in both policies', () => {
    for (const slug of ['consultation-terms', 'consultation-refund']) {
      expect(legalContent(slug, 'en').body.textContent).toContain('within 26 hours');
    }
  });

  it.each([
    ['en', 'Spanish'],
    ['es', 'español'],
    ['ru', 'испанском'],
    ['pl', 'hiszpańskim'],
    ['uk', 'іспанською'],
    ['be', 'іспанскай'],
  ])('lists the published Spanish terms in clause 3.4 for %s', (locale, spanishName) => {
    const clause = Array.from(legalContent('consultation-terms', locale).querySelectorAll('p'))
      .find(paragraph => paragraph.textContent.trim().startsWith('3.4.'));
    expect(clause?.textContent).toContain(spanishName);
  });

  it.each(locales)('preserves refund links and the purchase table in %s', (locale) => {
    const doc = legalContent('consultation-refund', locale);
    expect(doc.querySelector('a[href="#legal/consultation-terms"]')).not.toBeNull();
    expect(doc.querySelector('a[href="mailto:refunds@doctorina.com"]')?.textContent).toBe('refunds@doctorina.com');
    expect(doc.body.innerHTML).not.toContain('/legal/dna-refunds');
    expect(doc.querySelectorAll('table tr')).toHaveLength(5);
  });
});
