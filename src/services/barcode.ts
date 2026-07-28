/**
 * Barcode helpers.
 *
 * Product barcodes handled by Open Food Facts are GTINs: EAN-13 (13 digits),
 * UPC-A (12), EAN-8 (8) and GTIN-14 (14, used for cases/outers). They all carry
 * a mod-10 check digit, which lets us reject obvious typos *before* burning one
 * of the 15 requests/minute Open Food Facts allows us.
 */

export const VALID_BARCODE_LENGTHS = [8, 12, 13, 14] as const;

/** Strips everything that is not a digit. */
export function normaliseBarcode(input: string | null | undefined): string {
  if (!input) return '';
  return String(input).replace(/\D+/g, '');
}

/**
 * GTIN mod-10 check digit: weight digits 3,1,3,1… from the right (excluding the
 * check digit itself), sum, and the check digit is what brings it to a multiple
 * of ten.
 */
export function computeCheckDigit(digitsWithoutCheck: string): number {
  let sum = 0;
  for (let i = digitsWithoutCheck.length - 1, weight = 3; i >= 0; i--, weight = weight === 3 ? 1 : 3) {
    sum += Number(digitsWithoutCheck[i]) * weight;
  }
  return (10 - (sum % 10)) % 10;
}

export function hasValidCheckDigit(barcode: string): boolean {
  const digits = normaliseBarcode(barcode);
  if (digits.length < 2) return false;
  const body = digits.slice(0, -1);
  const check = Number(digits.slice(-1));
  return computeCheckDigit(body) === check;
}

/**
 * A barcode we are willing to send to the API.
 *
 * Note that we deliberately accept a valid *length* even when the check digit is
 * wrong: Open Food Facts holds a fair number of hand-typed codes whose check
 * digit does not add up, and refusing them would hide real products. The check
 * digit is exposed separately so the UI can warn without blocking.
 */
export function isValidBarcode(input: string | null | undefined): boolean {
  const digits = normaliseBarcode(input);
  return (VALID_BARCODE_LENGTHS as readonly number[]).includes(digits.length);
}

export function isLikelyTypo(input: string | null | undefined): boolean {
  const digits = normaliseBarcode(input);
  return isValidBarcode(digits) && !hasValidCheckDigit(digits);
}

/** UPC-A codes are stored zero-padded to 13 digits in Open Food Facts. */
export function toCanonicalBarcode(input: string | null | undefined): string {
  const digits = normaliseBarcode(input);
  if (digits.length === 12) return `0${digits}`;
  return digits;
}

/** `3017620422003` -> `3 017620 422003`, easier to compare with the packaging. */
export function formatBarcode(input: string | null | undefined): string {
  const digits = normaliseBarcode(input);
  if (digits.length === 13) return `${digits[0]} ${digits.slice(1, 7)} ${digits.slice(7)}`;
  if (digits.length === 8) return `${digits.slice(0, 4)} ${digits.slice(4)}`;
  return digits;
}
