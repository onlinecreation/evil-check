import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { contributeUrl, fetchProduct, productUrl } from '@/services/openfoodfacts';
import { LookupError } from '@/services/types';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

describe('openfoodfacts', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('builds the public product and contribution URLs', () => {
    expect(productUrl('3017620422003')).toBe('https://world.openfoodfacts.org/product/3017620422003');
    expect(contributeUrl('3017620422003')).toContain('code=3017620422003');
  });

  it('asks the v2 endpoint, restricts the fields and identifies the client', async () => {
    vi.mocked(fetch).mockResolvedValue(jsonResponse({ status: 1, product: { product_name: 'Nutella' } }));

    await fetchProduct('3017620422003');

    const [url, init] = vi.mocked(fetch).mock.calls[0];
    expect(String(url)).toContain('/api/v2/product/3017620422003.json');
    expect(String(url)).toContain('fields=');
    // The User-Agent header is dropped inside a WebView, so the app_name /
    // app_version query parameters are what actually identifies us.
    expect(String(url)).toContain('app_name=EvilCheck');
    expect(String(url)).toContain('app_version=');
    expect((init as RequestInit).headers).toMatchObject({ Accept: 'application/json' });
  });

  it('zero-pads a UPC-A before querying', async () => {
    vi.mocked(fetch).mockResolvedValue(jsonResponse({ status: 1, product: {} }));
    await fetchProduct('012345678905');
    expect(String(vi.mocked(fetch).mock.calls[0][0])).toContain('/product/0012345678905.json');
  });

  it('returns the product and backfills the code', async () => {
    vi.mocked(fetch).mockResolvedValue(jsonResponse({ status: 1, product: { product_name: 'Nutella' } }));
    const result = await fetchProduct('3017620422003');
    expect(result.product_name).toBe('Nutella');
    expect(result.code).toBe('3017620422003');
  });

  it('rejects an impossible barcode without hitting the network', async () => {
    await expect(fetchProduct('123')).rejects.toMatchObject({ kind: 'invalid-barcode' });
    expect(fetch).not.toHaveBeenCalled();
  });

  it('turns status 0 into a not-found error', async () => {
    vi.mocked(fetch).mockResolvedValue(jsonResponse({ status: 0, status_verbose: 'product not found' }));
    await expect(fetchProduct('3017620422003')).rejects.toMatchObject({ kind: 'not-found' });
  });

  it('maps HTTP 404 to not-found', async () => {
    vi.mocked(fetch).mockResolvedValue(jsonResponse({}, 404));
    await expect(fetchProduct('3017620422003')).rejects.toMatchObject({ kind: 'not-found' });
  });

  it('maps HTTP 429 to rate-limited', async () => {
    vi.mocked(fetch).mockResolvedValue(jsonResponse({}, 429));
    await expect(fetchProduct('3017620422003')).rejects.toMatchObject({ kind: 'rate-limited' });
  });

  it('maps HTTP 500 to a server error', async () => {
    vi.mocked(fetch).mockResolvedValue(jsonResponse({}, 500));
    await expect(fetchProduct('3017620422003')).rejects.toMatchObject({ kind: 'server' });
  });

  it('maps malformed JSON to a server error', async () => {
    vi.mocked(fetch).mockResolvedValue(new Response('<html>oops</html>', { status: 200 }));
    await expect(fetchProduct('3017620422003')).rejects.toMatchObject({ kind: 'server' });
  });

  it('reports being offline rather than a generic failure', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    vi.mocked(fetch).mockRejectedValue(new TypeError('Failed to fetch'));
    await expect(fetchProduct('3017620422003')).rejects.toMatchObject({ kind: 'offline' });
  });

  it('gives up instead of hanging forever', async () => {
    vi.mocked(fetch).mockImplementation(
      (_input, init) =>
        new Promise((_resolve, reject) => {
          (init as RequestInit).signal?.addEventListener('abort', () => reject(new Error('aborted')));
        }),
    );

    const failure = fetchProduct('3017620422003', { timeoutMs: 5 });
    await expect(failure).rejects.toBeInstanceOf(LookupError);
    await expect(failure).rejects.toMatchObject({ kind: 'timeout' });
  });
});
