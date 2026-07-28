import { describe, expect, it } from 'vitest';
import type { Barcode } from '@capacitor-mlkit/barcode-scanning';
import { isPermissionGranted, pickBarcode } from '@/services/scanner';

function barcode(rawValue: string): Barcode {
  return { rawValue, displayValue: rawValue } as Barcode;
}

describe('pickBarcode', () => {
  it('returns the first product-shaped code', () => {
    expect(pickBarcode([barcode('3017620422003')])).toBe('3017620422003');
  });

  it('skips QR payloads and other non-product codes', () => {
    expect(pickBarcode([barcode('https://example.com'), barcode('3017620422003')])).toBe('3017620422003');
  });

  it('strips separators the scanner may include', () => {
    expect(pickBarcode([barcode('3017-620 422003')])).toBe('3017620422003');
  });

  it('returns null when nothing usable was seen', () => {
    expect(pickBarcode([])).toBeNull();
    expect(pickBarcode(undefined)).toBeNull();
    expect(pickBarcode([barcode('42')])).toBeNull();
  });
});

describe('isPermissionGranted', () => {
  it('accepts granted and limited', () => {
    expect(isPermissionGranted('granted')).toBe(true);
    expect(isPermissionGranted('limited')).toBe(true);
  });

  // The bug users hit before: "prompt" was treated as usable, so a refusal made
  // the scan button do nothing at all instead of explaining itself.
  it.each(['denied', 'prompt', 'prompt-with-rationale'] as const)('does not accept %s', (state) => {
    expect(isPermissionGranted(state)).toBe(false);
  });
});
