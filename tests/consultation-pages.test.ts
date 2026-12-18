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

  it.each(slugs)('%s has complete English, Spanish and Russian content', (slug) => {
    const english = legalContent(slug, 'en');
    const headings = english.querySelectorAll('h2').length;
    const paragraphs = english.querySelectorAll('p').length;
    const numbers = english.body.textContent?.match(/\d+/g);
    for (const locale of ['en', 'es', 'ru']) {
      const doc = legalContent(slug, locale);
      expect(doc.querySelector('h1')?.textContent?.trim()).toBeTruthy();
      expect(doc.querySelectorAll('h2')).toHaveLength(headings);
      expect(doc.querySelectorAll('p')).toHaveLength(paragraphs);
      expect(doc.body.textContent?.match(/\d+/g)).toEqual(numbers);
      expect(doc.body.textContent).not.toContain('8 December 2026');
    }
  });

  it.each(slugs)('%s latest and v1 contain the same pre-release copy in every locale', (slug) => {
    for (const locale of ['en', 'es', 'ru']) {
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

  it('links the refund policy to the consultation terms and preserves the purchase table', () => {
    for (const locale of ['en', 'es', 'ru']) {
      const doc = legalContent('consultation-refund', locale);
      expect(doc.querySelector('a[href="#legal/consultation-terms"]')).not.toBeNull();
      expect(doc.querySelectorAll('table tr')).toHaveLength(5);
    }
  });
});
