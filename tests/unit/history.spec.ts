import { beforeEach, describe, expect, it } from 'vitest';
import { Preferences } from '@capacitor/preferences';
import { HISTORY_LIMIT } from '@/config';
import { clearHistory, loadHistory, rememberScan, type HistoryEntry } from '@/services/history';
import { clearProductCache, isFresh, readCachedProduct, writeCachedProduct } from '@/services/cache';

function entry(barcode: string, name = `Product ${barcode}`): HistoryEntry {
  return {
    barcode,
    name,
    brand: null,
    imageUrl: null,
    evilScore: 50,
    verdict: 'mixed',
    scannedAt: Date.now(),
  };
}

describe('history', () => {
  beforeEach(async () => {
    await clearHistory();
  });

  it('starts empty', async () => {
    expect(await loadHistory()).toEqual([]);
  });

  it('puts the most recent scan first', async () => {
    await rememberScan(entry('3017620422003'));
    const list = await rememberScan(entry('12345670'));
    expect(list.map((e) => e.barcode)).toEqual(['12345670', '3017620422003']);
  });

  it('moves a rescanned product back to the top instead of duplicating it', async () => {
    await rememberScan(entry('3017620422003'));
    await rememberScan(entry('12345670'));
    const list = await rememberScan(entry('3017620422003', 'Nutella'));

    expect(list).toHaveLength(2);
    expect(list[0]).toMatchObject({ barcode: '3017620422003', name: 'Nutella' });
  });

  it('caps the list', async () => {
    for (let i = 0; i < HISTORY_LIMIT + 5; i++) {
      await rememberScan(entry(String(3017620422003 + i)));
    }
    expect(await loadHistory()).toHaveLength(HISTORY_LIMIT);
  });

  it('ignores an entry without a usable barcode', async () => {
    expect(await rememberScan(entry('not-a-barcode'))).toEqual([]);
  });

  it('recovers from a corrupted store instead of throwing', async () => {
    await Preferences.set({ key: 'evilcheck.history.v1', value: '{not json' });
    expect(await loadHistory()).toEqual([]);
  });

  it('drops entries that do not have the expected shape', async () => {
    await Preferences.set({ key: 'evilcheck.history.v1', value: JSON.stringify([{ nope: true }, entry('12345670')]) });
    const list = await loadHistory();
    expect(list).toHaveLength(1);
    expect(list[0].barcode).toBe('12345670');
  });
});

describe('product cache', () => {
  beforeEach(async () => {
    await clearProductCache();
  });

  it('round-trips a product', async () => {
    await writeCachedProduct('3017620422003', { product_name: 'Nutella' });
    const cached = await readCachedProduct('3017620422003');
    expect(cached?.product.product_name).toBe('Nutella');
    expect(isFresh(cached!)).toBe(true);
  });

  it('treats a day-old entry as stale', async () => {
    await writeCachedProduct('3017620422003', { product_name: 'Nutella' });
    const cached = await readCachedProduct('3017620422003');
    expect(isFresh(cached!, Date.now() + 48 * 60 * 60 * 1000)).toBe(false);
  });

  it('returns null for an unknown barcode', async () => {
    expect(await readCachedProduct('12345670')).toBeNull();
    expect(await readCachedProduct('')).toBeNull();
  });
});
