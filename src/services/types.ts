/** The subset of the Open Food Facts product document that EvilCheck reads. */
export interface OffProduct {
  code?: string;
  product_name?: string;
  product_name_en?: string;
  generic_name?: string;
  brands?: string;
  quantity?: string;
  image_url?: string;
  image_front_url?: string;
  image_front_small_url?: string;
  image_small_url?: string;
  image_thumb_url?: string;
  nutriscore_grade?: string;
  /** Legacy name of the environmental score. */
  ecoscore_grade?: string;
  /** Current name since the Eco-Score was renamed Green-Score. */
  environmental_score_grade?: string;
  nova_group?: number | string;
  additives_tags?: string[];
  allergens_tags?: string[];
  allergens?: string;
  traces_tags?: string[];
  traces?: string;
  labels_tags?: string[];
  categories_tags?: string[];
  ingredients?: Array<{ id?: string; text?: string; origins?: string }>;
  ingredients_text?: string;
  ingredients_analysis_tags?: string[];
  ingredients_original_tags?: string[];
  ingredients_from_or_that_may_be_from_palm_oil_n?: number;
  ingredients_from_palm_oil_n?: number;
  origins?: string;
  origins_tags?: string[];
  countries_tags?: string[];
  data_sources?: string;
  ecoscore_data?: { agribalyse?: { co2_total?: number } };
  environmental_score_data?: { agribalyse?: { co2_total?: number } };
  nutriments?: Record<string, number | string | undefined>;
}

export type LookupErrorKind =
  | 'invalid-barcode'
  | 'not-found'
  | 'offline'
  | 'timeout'
  | 'rate-limited'
  | 'server'
  | 'unknown';

export class LookupError extends Error {
  readonly kind: LookupErrorKind;
  readonly barcode: string;

  constructor(kind: LookupErrorKind, barcode: string, message?: string) {
    super(message ?? kind);
    this.name = 'LookupError';
    this.kind = kind;
    this.barcode = barcode;
  }
}

export interface CachedProduct {
  barcode: string;
  product: OffProduct;
  /** Epoch milliseconds. */
  fetchedAt: number;
}
