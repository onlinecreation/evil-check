import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useProduct } from '@/composables/useProduct';
import { clearProductCache, writeCachedProduct } from '@/services/cache';
import { clearHistory, loadHistory } from '@/services/history';
import { LookupError, type OffProduct } from '@/services/types';
import * as api from '@/services/openfoodfacts';

const NUTELLA: OffProduct = {
  code: '3017620422003',
  product_name: 'Nutella',
  nutriscore_grade: 'e',
  nova_group: 4,
  ingredients_text: 'sugar, palm oil',
  ingredients_analysis_tags: ['en:palm-oil'],
};

describe('useProduct', () => {
  beforeEach(async () => {
    await clearProductCache();
    await clearHistory();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('settles in "ready" with an analysis on success', async () => {
    vi.spyOn(api, 'fetchProduct').mockResolvedValue(NUTELLA);
    const { state, analysis, load } = useProduct();

    await load('3017620422003');

    expect(state.value).toBe('ready');
    expect(analysis.value?.name).toBe('Nutella');
    expect(analysis.value?.verdict).toBe('evil');
  });

  it('records the scan in the history', async () => {
    vi.spyOn(api, 'fetchProduct').mockResolvedValue(NUTELLA);
    const { load } = useProduct();

    await load('3017620422003');

    const history = await loadHistory();
    expect(history[0]).toMatchObject({ barcode: '3017620422003', name: 'Nutella' });
  });

  // The old implementation set `loading = true` and never cleared it when the
  // request failed, leaving a spinner on screen forever.
  it('always leaves the loading state, even when the request fails', async () => {
    vi.spyOn(api, 'fetchProduct').mockRejectedValue(new LookupError('server', '3017620422003'));
    const { state, errorKind, load } = useProduct();

    await load('3017620422003');

    expect(state.value).toBe('error');
    expect(errorKind.value).toBe('server');
  });

  it('surfaces "not found" distinctly from a network failure', async () => {
    vi.spyOn(api, 'fetchProduct').mockRejectedValue(new LookupError('not-found', '3017620422003'));
    const { state, errorKind, analysis, load } = useProduct();

    await load('3017620422003');

    expect(state.value).toBe('error');
    expect(errorKind.value).toBe('not-found');
    expect(analysis.value).toBeNull();
  });

  it('classifies an unexpected exception as unknown rather than crashing', async () => {
    vi.spyOn(api, 'fetchProduct').mockRejectedValue(new Error('boom'));
    const { state, errorKind, load } = useProduct();

    await load('3017620422003');

    expect(state.value).toBe('error');
    expect(errorKind.value).toBe('unknown');
  });

  it('serves a fresh cached product without calling the network', async () => {
    await writeCachedProduct('3017620422003', NUTELLA);
    const fetchSpy = vi.spyOn(api, 'fetchProduct').mockResolvedValue(NUTELLA);
    const { state, analysis, cachedAt, load } = useProduct();

    await load('3017620422003');

    expect(state.value).toBe('ready');
    expect(analysis.value?.name).toBe('Nutella');
    expect(cachedAt.value).toBeTypeOf('number');
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('refetches when asked to refresh, even with a fresh cache', async () => {
    await writeCachedProduct('3017620422003', NUTELLA);
    const fetchSpy = vi.spyOn(api, 'fetchProduct').mockResolvedValue({ ...NUTELLA, product_name: 'Nutella (new)' });
    const { analysis, cachedAt, load } = useProduct();

    await load('3017620422003', { forceRefresh: true });

    expect(fetchSpy).toHaveBeenCalled();
    expect(analysis.value?.name).toBe('Nutella (new)');
    expect(cachedAt.value).toBeNull();
  });

  it('keeps showing the cached product when the network dies', async () => {
    await writeCachedProduct('3017620422003', NUTELLA);
    vi.spyOn(api, 'fetchProduct').mockRejectedValue(new LookupError('offline', '3017620422003'));
    const { state, analysis, load } = useProduct();

    await load('3017620422003', { forceRefresh: true });

    expect(state.value).toBe('ready');
    expect(analysis.value?.name).toBe('Nutella');
  });

  it('ignores a slow response once a newer lookup has started', async () => {
    const slow = new Promise<OffProduct>((resolve) => {
      setTimeout(() => resolve({ ...NUTELLA, product_name: 'Stale' }), 30);
    });
    vi.spyOn(api, 'fetchProduct')
      .mockImplementationOnce(() => slow)
      .mockResolvedValueOnce({ ...NUTELLA, code: '12345670', product_name: 'Fresh' });

    const { analysis, load } = useProduct();
    const first = load('3017620422003');
    const second = load('12345670');
    await Promise.all([first, second]);
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(analysis.value?.name).toBe('Fresh');
  });
});
