import { Preferences } from '@capacitor/preferences';
import { CACHE_TTL_MS, HISTORY_LIMIT } from '@/config';
import { normaliseBarcode } from './barcode';
import type { CachedProduct, OffProduct } from './types';

const STORAGE_KEY = 'evilcheck.products.v1';

type CacheMap = Record<string, CachedProduct>;

async function readAll(): Promise<CacheMap> {
  try {
    const { value } = await Preferences.get({ key: STORAGE_KEY });
    if (!value) return {};
    const parsed: unknown = JSON.parse(value);
    return parsed && typeof parsed === 'object' ? (parsed as CacheMap) : {};
  } catch {
    return {};
  }
}

async function writeAll(map: CacheMap): Promise<void> {
  // Keep the store bounded: newest entries win.
  const trimmed = Object.values(map)
    .sort((a, b) => b.fetchedAt - a.fetchedAt)
    .slice(0, HISTORY_LIMIT)
    .reduce<CacheMap>((acc, entry) => {
      acc[entry.barcode] = entry;
      return acc;
    }, {});
  try {
    await Preferences.set({ key: STORAGE_KEY, value: JSON.stringify(trimmed) });
  } catch {
    /* Storage unavailable: the cache is an optimisation, never a requirement. */
  }
}

export async function readCachedProduct(barcode: string): Promise<CachedProduct | null> {
  const key = normaliseBarcode(barcode);
  if (!key) return null;
  const map = await readAll();
  return map[key] ?? null;
}

export function isFresh(entry: CachedProduct, now = Date.now()): boolean {
  return now - entry.fetchedAt < CACHE_TTL_MS;
}

export async function writeCachedProduct(barcode: string, product: OffProduct): Promise<void> {
  const key = normaliseBarcode(barcode);
  if (!key) return;
  const map = await readAll();
  map[key] = { barcode: key, product, fetchedAt: Date.now() };
  await writeAll(map);
}

export async function clearProductCache(): Promise<void> {
  try {
    await Preferences.remove({ key: STORAGE_KEY });
  } catch {
    /* ignore */
  }
}
