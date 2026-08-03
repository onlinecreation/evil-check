import { ref, shallowRef, type Ref } from 'vue';
import { analyseProduct, type ProductAnalysis } from '@/services/analysis';
import { isFresh, readCachedProduct, writeCachedProduct } from '@/services/cache';
import { fetchProduct } from '@/services/openfoodfacts';
import { rememberScan } from '@/services/history';
import { LookupError, type LookupErrorKind } from '@/services/types';

export type ProductState = 'idle' | 'loading' | 'ready' | 'error';

export interface UseProduct {
  state: Ref<ProductState>;
  analysis: Ref<ProductAnalysis | null>;
  errorKind: Ref<LookupErrorKind | null>;
  /** Set when the data on screen comes from the on-device cache. */
  cachedAt: Ref<number | null>;
  load(barcode: string, options?: { forceRefresh?: boolean }): Promise<void>;
  cancel(): void;
}

/**
 * Owns the whole lifecycle of one product lookup: cache first for instant
 * (and offline-capable) rendering, then the network, then history.
 *
 * Every exit path settles `state`, which is what the previous version got
 * wrong — a failed fetch left the spinner running forever.
 */
export function useProduct(): UseProduct {
  const state = ref<ProductState>('idle');
  const analysis = shallowRef<ProductAnalysis | null>(null);
  const errorKind = ref<LookupErrorKind | null>(null);
  const cachedAt = ref<number | null>(null);

  let controller: AbortController | null = null;
  let requestId = 0;

  const cancel = () => {
    controller?.abort();
    controller = null;
  };

  const load: UseProduct['load'] = async (barcode, options = {}) => {
    cancel();
    const currentRequest = ++requestId;
    const isStale = () => currentRequest !== requestId;

    state.value = 'loading';
    errorKind.value = null;
    cachedAt.value = null;

    // Show whatever we already have straight away; the network refresh below
    // will replace it if it succeeds.
    const cached = await readCachedProduct(barcode);
    if (cached && !isStale()) {
      analysis.value = analyseProduct(cached.product, barcode);
      cachedAt.value = cached.fetchedAt;
      state.value = 'ready';
      if (!options.forceRefresh && isFresh(cached)) return;
    } else if (!isStale()) {
      analysis.value = null;
    }

    controller = new AbortController();
    try {
      const product = await fetchProduct(barcode, { signal: controller.signal });
      if (isStale()) return;

      const result = analyseProduct(product, barcode);
      analysis.value = result;
      cachedAt.value = null;
      state.value = 'ready';

      await writeCachedProduct(barcode, product);
      await rememberScan({
        barcode: result.barcode,
        name: result.name,
        brand: result.brand,
        imageUrl: result.imageUrl,
        evilScore: result.evilScore,
        verdict: result.verdict,
        scannedAt: Date.now(),
      });
    } catch (error) {
      if (isStale()) return;
      const kind: LookupErrorKind = error instanceof LookupError ? error.kind : 'unknown';

      // A stale copy beats an error screen when the network is the problem.
      if (analysis.value && kind !== 'not-found' && kind !== 'invalid-barcode') return;

      errorKind.value = kind;
      analysis.value = null;
      state.value = 'error';
    } finally {
      controller = null;
    }
  };

  return { state, analysis, errorKind, cachedAt, load, cancel };
}
