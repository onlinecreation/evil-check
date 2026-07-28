import { describe, expect, it } from 'vitest';
import { resolveLocale, SUPPORTED_LOCALES, i18n } from '@/i18n';
import en from '@/i18n/locales/en';

type Messages = Record<string, unknown>;

function flatten(value: Messages, prefix = ''): string[] {
  return Object.entries(value).flatMap(([key, child]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    return child && typeof child === 'object' ? flatten(child as Messages, path) : [path];
  });
}

describe('resolveLocale', () => {
  it.each([
    ['fr', 'fr'],
    ['fr-CA', 'fr'],
    ['fr_FR', 'fr'],
    ['NL-be', 'nl'],
    ['es-419', 'es'],
  ])('narrows %s to %s', (tag, expected) => {
    expect(resolveLocale(tag)).toBe(expected);
  });

  it.each([null, undefined, '', 'zz', 'pt-BR'])('falls back to English for %s', (tag) => {
    expect(resolveLocale(tag)).toBe('en');
  });
});

describe('translation catalogues', () => {
  const referenceKeys = flatten(en as unknown as Messages).sort();

  it('ships six languages', () => {
    expect([...SUPPORTED_LOCALES]).toEqual(['en', 'fr', 'es', 'nl', 'de', 'it']);
  });

  it.each([...SUPPORTED_LOCALES])('%s has exactly the same keys as English', (locale) => {
    const messages = i18n.global.getLocaleMessage(locale) as unknown as Messages;
    expect(flatten(messages).sort()).toEqual(referenceKeys);
  });

  it.each([...SUPPORTED_LOCALES])('%s has no empty string', (locale) => {
    const messages = i18n.global.getLocaleMessage(locale) as unknown as Messages;
    const empty = flatten(messages).filter((key) => {
      const value = key.split('.').reduce<unknown>((acc, part) => (acc as Messages)?.[part], messages);
      return typeof value === 'string' && value.trim() === '';
    });
    expect(empty).toEqual([]);
  });

  it.each([...SUPPORTED_LOCALES])('%s keeps the placeholders used by the UI', (locale) => {
    const messages = i18n.global.getLocaleMessage(locale) as unknown as Messages;
    const read = (path: string) =>
      String(path.split('.').reduce<unknown>((acc, part) => (acc as Messages)?.[part], messages));

    expect(read('home.taglineEnd')).toContain('{evil}');
    expect(read('product.notFoundBody')).toContain('{barcode}');
    expect(read('product.sourceBody')).toContain('{link}');
    expect(read('product.sourceDataSources')).toContain('{sources}');
    expect(read('product.cached')).toContain('{date}');
    expect(read('facts.carbonValue')).toContain('{value}');
    expect(read('facts.traces')).toContain('{list}');
    // Plural form: zero | one | many.
    expect(read('product.verdictSummary').split('|')).toHaveLength(3);
  });
});
