import { describe, expect, it } from 'vitest';
import {
  computeCheckDigit,
  formatBarcode,
  hasValidCheckDigit,
  isLikelyTypo,
  isValidBarcode,
  normaliseBarcode,
  toCanonicalBarcode,
} from '@/services/barcode';

describe('normaliseBarcode', () => {
  it('keeps digits only', () => {
    expect(normaliseBarcode(' 3017 620-422003 ')).toBe('3017620422003');
  });

  it('survives empty input', () => {
    expect(normaliseBarcode(null)).toBe('');
    expect(normaliseBarcode(undefined)).toBe('');
    expect(normaliseBarcode('abc')).toBe('');
  });
});

describe('computeCheckDigit', () => {
  it.each([
    ['301762042200', 3], // Nutella, EAN-13
    ['590123412345', 7], // EAN-13 sample from the GS1 documentation
    ['1234567', 0], // EAN-8
    ['01234567890', 5], // UPC-A
    ['1001234567890', 2], // GTIN-14
  ])('computes the check digit of %s', (body, expected) => {
    expect(computeCheckDigit(body)).toBe(expected);
  });
});

describe('hasValidCheckDigit', () => {
  it('accepts a real EAN-13', () => {
    expect(hasValidCheckDigit('3017620422003')).toBe(true);
  });

  it('rejects a transposed digit', () => {
    expect(hasValidCheckDigit('3017620422004')).toBe(false);
  });

  it('rejects nonsense', () => {
    expect(hasValidCheckDigit('')).toBe(false);
    expect(hasValidCheckDigit('7')).toBe(false);
  });
});

describe('isValidBarcode', () => {
  it.each(['12345670', '012345678905', '3017620422003', '10012345678902'])('accepts %s', (code) => {
    expect(isValidBarcode(code)).toBe(true);
  });

  it.each(['', '123', '1234567890', '123456789012345'])('rejects %s', (code) => {
    expect(isValidBarcode(code)).toBe(false);
  });
});

describe('isLikelyTypo', () => {
  it('flags a right-length code with a wrong check digit', () => {
    expect(isLikelyTypo('3017620422004')).toBe(true);
  });

  it('does not flag a valid code', () => {
    expect(isLikelyTypo('3017620422003')).toBe(false);
  });

  it('does not flag a code of the wrong length', () => {
    expect(isLikelyTypo('123')).toBe(false);
  });
});

describe('toCanonicalBarcode', () => {
  it('zero-pads UPC-A to the 13 digits Open Food Facts stores', () => {
    expect(toCanonicalBarcode('012345678905')).toBe('0012345678905');
  });

  it('leaves other lengths untouched', () => {
    expect(toCanonicalBarcode('3017620422003')).toBe('3017620422003');
    expect(toCanonicalBarcode('12345670')).toBe('12345670');
  });
});

describe('formatBarcode', () => {
  it('groups EAN-13 the way it is printed on the pack', () => {
    expect(formatBarcode('3017620422003')).toBe('3 017620 422003');
  });

  it('groups EAN-8 in halves', () => {
    expect(formatBarcode('12345670')).toBe('1234 5670');
  });

  it('returns other lengths unchanged', () => {
    expect(formatBarcode('12345')).toBe('12345');
  });
});
