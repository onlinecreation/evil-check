import { APP_VERSION } from '@/config';
import { isValidBarcode, normaliseBarcode, toCanonicalBarcode } from './barcode';
import { LookupError, type OffProduct } from './types';

const API_ROOT = 'https://world.openfoodfacts.org';

/**
 * Open Food Facts requires every client to identify itself. Inside a WebView the
 * `User-Agent` request header is a forbidden header name and gets dropped, so we
 * *also* pass the officially supported `app_name` / `app_version` query
 * parameters — that is the documented way for browser-based clients.
 */
const USER_AGENT = `EvilCheck/${APP_VERSION} (https://onlinecreation.pro)`;

/** Only ask for what we display: full documents are 100 kB+, this is ~5 kB. */
const FIELDS = [
  'code',
  'product_name',
  'product_name_en',
  'generic_name',
  'brands',
  'quantity',
  'image_front_url',
  'image_front_small_url',
  'image_url',
  'image_small_url',
  'nutriscore_grade',
  'ecoscore_grade',
  'environmental_score_grade',
  'nova_group',
  'additives_tags',
  'allergens_tags',
  'allergens',
  'traces_tags',
  'traces',
  'labels_tags',
  'categories_tags',
  'ingredients',
  'ingredients_text',
  'ingredients_analysis_tags',
  'ingredients_original_tags',
  'ingredients_from_or_that_may_be_from_palm_oil_n',
  'ingredients_from_palm_oil_n',
  'origins',
  'origins_tags',
  'countries_tags',
  'data_sources',
  'ecoscore_data',
  'environmental_score_data',
].join(',');

const DEFAULT_TIMEOUT_MS = 12_000;

export function productUrl(barcode: string): string {
  return `${API_ROOT}/product/${normaliseBarcode(barcode)}`;
}

export function contributeUrl(barcode: string): string {
  return `${API_ROOT}/cgi/product.pl?type=add&code=${normaliseBarcode(barcode)}`;
}

function apiUrl(barcode: string): string {
  const params = new URLSearchParams({
    fields: FIELDS,
    app_name: 'EvilCheck',
    app_version: APP_VERSION,
  });
  return `${API_ROOT}/api/v2/product/${barcode}.json?${params.toString()}`;
}

/**
 * `navigator.onLine` is only ever trustworthy when it says `false`, which is
 * exactly how we use it: to turn a fetch failure into a precise message.
 */
function isOffline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

export interface FetchProductOptions {
  signal?: AbortSignal;
  timeoutMs?: number;
}

/**
 * Looks a barcode up on Open Food Facts.
 *
 * Throws a {@link LookupError} for every failure mode — including "not found" —
 * so callers never have to inspect a half-populated response object.
 */
export async function fetchProduct(
  rawBarcode: string,
  options: FetchProductOptions = {},
): Promise<OffProduct> {
  const barcode = toCanonicalBarcode(rawBarcode);

  if (!isValidBarcode(barcode)) {
    throw new LookupError('invalid-barcode', normaliseBarcode(rawBarcode));
  }

  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const externalAbort = () => controller.abort();
  options.signal?.addEventListener('abort', externalAbort);

  let response: Response;
  try {
    response = await fetch(apiUrl(barcode), {
      method: 'GET',
      headers: { Accept: 'application/json', 'User-Agent': USER_AGENT },
      signal: controller.signal,
    });
  } catch (error) {
    if (options.signal?.aborted) throw new LookupError('unknown', barcode, 'aborted');
    if (controller.signal.aborted) throw new LookupError('timeout', barcode);
    throw new LookupError(isOffline() ? 'offline' : 'server', barcode, (error as Error)?.message);
  } finally {
    clearTimeout(timer);
    options.signal?.removeEventListener('abort', externalAbort);
  }

  if (response.status === 404) throw new LookupError('not-found', barcode);
  if (response.status === 429) throw new LookupError('rate-limited', barcode);
  if (!response.ok) throw new LookupError('server', barcode, `HTTP ${response.status}`);

  let payload: { status?: number; status_verbose?: string; product?: OffProduct };
  try {
    payload = await response.json();
  } catch {
    throw new LookupError('server', barcode, 'malformed JSON');
  }

  // v2 answers 200 with `status: 0` when the barcode is simply unknown.
  if (payload.status !== 1 || !payload.product) {
    throw new LookupError('not-found', barcode);
  }

  return { ...payload.product, code: payload.product.code ?? barcode };
}
