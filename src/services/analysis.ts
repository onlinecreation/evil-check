import type { OffProduct } from './types';

export type Grade = 'a' | 'b' | 'c' | 'd' | 'e';
export type PalmOilStatus = 'yes' | 'maybe' | 'no' | 'unknown';
export type AnimalStatus = 'vegan' | 'vegetarian' | 'killed' | 'exploited' | 'unknown';
export type Verdict = 'angelic' | 'decent' | 'mixed' | 'evil' | 'unknown';

export interface Finding {
  /** Key under `findings.*` in the translation catalogues. */
  id: string;
  weight: number;
}

export interface Allergen {
  /** Key under `allergens.*` when it is one of the 14 EU allergens, else null. */
  id: string | null;
  /** Human-readable fallback, already prettified. */
  label: string;
}

export interface ProductAnalysis {
  barcode: string;
  name: string;
  brand: string | null;
  quantity: string | null;
  imageUrl: string | null;
  ingredientsText: string | null;
  nutriscore: Grade | null;
  ecoscore: Grade | null;
  nova: 1 | 2 | 3 | 4 | null;
  organic: boolean;
  fairTrade: boolean;
  palmOil: PalmOilStatus;
  animals: AnimalStatus;
  notTestedOnAnimals: boolean;
  additives: string[];
  allergens: Allergen[];
  traces: Allergen[];
  origins: string[];
  /** Grams of CO₂ equivalent per 100 g of product. */
  carbonPer100g: number | null;
  dataSources: string | null;
  sins: Finding[];
  blessings: Finding[];
  /** 0 (angelic) to 100 (pure evil). */
  evilScore: number;
  verdict: Verdict;
}

const GRADES: readonly string[] = ['a', 'b', 'c', 'd', 'e'];

/** The 14 allergens the EU requires to be declared, as EvilCheck message keys. */
const KNOWN_ALLERGENS = new Set([
  'gluten',
  'milk',
  'eggs',
  'nuts',
  'peanuts',
  'soybeans',
  'fish',
  'crustaceans',
  'molluscs',
  'celery',
  'mustard',
  'sesameseeds',
  'sulphurdioxideandsulphites',
  'lupin',
]);

const ORGANIC_TAGS = new Set([
  'organic',
  'eu-organic',
  'bio',
  'biologique',
  'biologico',
  'biologisch',
  'ecologico',
  'agriculture-biologique',
  'ab-agriculture-biologique',
]);

const FAIR_TRADE_MARKERS = ['fair-trade', 'fairtrade', 'commerce-equitable', 'max-havelaar'];

/** `en:fair-trade` -> `fair-trade`; `fr:ab-agriculture-biologique` -> `ab-agriculture-biologique`. */
function stripLanguagePrefix(tag: string): string {
  return tag.replace(/^[a-z]{2,3}:/i, '');
}

function tags(product: OffProduct, key: keyof OffProduct): string[] {
  const value = product[key];
  return Array.isArray(value) ? (value as string[]).map((t) => String(t).toLowerCase()) : [];
}

function prettify(tag: string): string {
  const words = stripLanguagePrefix(tag).replace(/-/g, ' ').trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export function parseGrade(value: unknown): Grade | null {
  if (typeof value !== 'string') return null;
  const grade = value.trim().toLowerCase();
  return GRADES.includes(grade) ? (grade as Grade) : null;
}

export function parseNova(value: unknown): 1 | 2 | 3 | 4 | null {
  const nova = typeof value === 'string' ? Number(value) : value;
  return nova === 1 || nova === 2 || nova === 3 || nova === 4 ? nova : null;
}

/**
 * The environmental score was renamed from Eco-Score to Green-Score; the API
 * exposes both field names during the transition.
 */
export function readEcoscore(product: OffProduct): Grade | null {
  return parseGrade(product.environmental_score_grade) ?? parseGrade(product.ecoscore_grade);
}

export function readPalmOil(product: OffProduct): PalmOilStatus {
  const analysis = tags(product, 'ingredients_analysis_tags');
  const labels = tags(product, 'labels_tags');

  if (analysis.includes('en:palm-oil')) return 'yes';
  if (labels.includes('en:palm-oil-free') || labels.includes('en:no-palm-oil')) return 'no';
  if (analysis.includes('en:palm-oil-free')) return 'no';
  if (analysis.includes('en:may-contain-palm-oil')) return 'maybe';

  // Older documents carry counters instead of analysis tags.
  if ((product.ingredients_from_palm_oil_n ?? 0) > 0) return 'yes';
  if ((product.ingredients_from_or_that_may_be_from_palm_oil_n ?? 0) > 0) return 'maybe';

  if (tags(product, 'ingredients_original_tags').some((t) => stripLanguagePrefix(t) === 'palm-oil')) {
    return 'yes';
  }
  return 'unknown';
}

export function readAnimalStatus(product: OffProduct): AnimalStatus {
  const analysis = tags(product, 'ingredients_analysis_tags');
  if (analysis.includes('en:vegan')) return 'vegan';
  if (analysis.includes('en:vegetarian')) return 'vegetarian';
  if (analysis.includes('en:non-vegetarian')) return 'killed';
  if (analysis.includes('en:non-vegan')) return 'exploited';
  return 'unknown';
}

export function readOrganic(product: OffProduct): boolean {
  return tags(product, 'labels_tags').some((tag) => {
    const bare = stripLanguagePrefix(tag);
    return ORGANIC_TAGS.has(bare) || /^fr-bio-\d+$/.test(bare);
  });
}

export function readFairTrade(product: OffProduct): boolean {
  return tags(product, 'labels_tags').some((tag) => {
    const bare = stripLanguagePrefix(tag);
    return FAIR_TRADE_MARKERS.some((marker) => bare.includes(marker));
  });
}

/** `en:e330` -> `E330`, deduplicated and sorted by additive number. */
export function readAdditives(product: OffProduct): string[] {
  const codes = new Set<string>();
  for (const tag of tags(product, 'additives_tags')) {
    const match = /e(\d{3,4})([a-z]*)/i.exec(stripLanguagePrefix(tag));
    if (match) codes.add(`E${match[1]}${match[2].toLowerCase()}`);
  }
  return [...codes].sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
}

function toAllergen(tag: string): Allergen {
  const bare = stripLanguagePrefix(tag.trim().toLowerCase());
  const id = bare.replace(/[^a-z0-9]/g, '');
  return { id: KNOWN_ALLERGENS.has(id) ? id : null, label: prettify(bare) };
}

function readAllergenList(tagList: string[], fallback: string | undefined): Allergen[] {
  const source = tagList.length > 0 ? tagList : (fallback ?? '').split(',').filter((s) => s.trim());
  const seen = new Set<string>();
  const result: Allergen[] = [];
  for (const entry of source) {
    const allergen = toAllergen(entry);
    const key = allergen.id ?? allergen.label;
    if (!key || seen.has(key)) continue;
    seen.add(key);
    result.push(allergen);
  }
  return result;
}

export function readAllergens(product: OffProduct): Allergen[] {
  return readAllergenList(tags(product, 'allergens_tags'), product.allergens);
}

export function readTraces(product: OffProduct): Allergen[] {
  return readAllergenList(tags(product, 'traces_tags'), product.traces);
}

export function readOrigins(product: OffProduct): string[] {
  const origins = new Set<string>();
  for (const tag of tags(product, 'origins_tags')) origins.add(prettify(tag));
  if (origins.size === 0 && product.origins) {
    for (const part of product.origins.split(',')) {
      const clean = prettify(part.trim());
      if (clean) origins.add(clean);
    }
  }
  if (origins.size === 0) {
    for (const ingredient of product.ingredients ?? []) {
      if (ingredient?.origins) origins.add(prettify(ingredient.origins));
    }
  }
  return [...origins];
}

/** Agribalyse reports kg CO₂e per kg of product; we display grams per 100 g. */
export function readCarbonPer100g(product: OffProduct): number | null {
  const total =
    product.environmental_score_data?.agribalyse?.co2_total ?? product.ecoscore_data?.agribalyse?.co2_total;
  if (typeof total !== 'number' || !Number.isFinite(total) || total <= 0) return null;
  return Math.round(total * 100);
}

export function readName(product: OffProduct): string {
  const candidates = [product.product_name, product.product_name_en, product.generic_name];
  for (const candidate of candidates) {
    if (typeof candidate === 'string' && candidate.trim()) return candidate.trim();
  }
  return '';
}

export function readImageUrl(product: OffProduct): string | null {
  return (
    product.image_front_url ?? product.image_url ?? product.image_front_small_url ?? product.image_small_url ?? null
  );
}

const SIN_WEIGHTS = {
  unknownIngredients: 10,
  animalExploitation: 12,
  additives: 8,
  ultraProcessed: 15,
  palmOil: 15,
  palmOilMaybe: 7,
  badNutriscore: 15,
  unknownNutriscore: 5,
  badEcoscore: 12,
  unknownEcoscore: 4,
} as const;

const BLESSING_WEIGHTS = {
  organic: 15,
  fairTrade: 10,
  vegan: 12,
  vegetarian: 6,
  goodNutriscore: 15,
  goodEcoscore: 12,
  noPalmOil: 8,
  noAdditives: 8,
  unprocessed: 10,
} as const;

const NEUTRAL_SCORE = 50;

export function verdictFor(evilScore: number): Exclude<Verdict, 'unknown'> {
  if (evilScore <= 25) return 'angelic';
  if (evilScore <= 45) return 'decent';
  if (evilScore <= 65) return 'mixed';
  return 'evil';
}

/**
 * Turns a raw Open Food Facts document into everything the UI needs.
 *
 * Pure and synchronous on purpose: this is where the app's opinions live, so it
 * is also where the unit tests live.
 */
export function analyseProduct(product: OffProduct, barcode?: string): ProductAnalysis {
  const nutriscore = parseGrade(product.nutriscore_grade);
  const ecoscore = readEcoscore(product);
  const nova = parseNova(product.nova_group);
  const additives = readAdditives(product);
  const palmOil = readPalmOil(product);
  const animals = readAnimalStatus(product);
  const organic = readOrganic(product);
  const fairTrade = readFairTrade(product);
  const ingredientsText = product.ingredients_text?.trim() || null;

  const sins: Finding[] = [];
  const blessings: Finding[] = [];
  const sin = (id: keyof typeof SIN_WEIGHTS) => sins.push({ id, weight: SIN_WEIGHTS[id] });
  const bless = (id: keyof typeof BLESSING_WEIGHTS) => blessings.push({ id, weight: BLESSING_WEIGHTS[id] });

  if (!ingredientsText) sin('unknownIngredients');
  if (animals === 'killed' || animals === 'exploited') sin('animalExploitation');
  if (additives.length > 0) sin('additives');
  else if (ingredientsText) bless('noAdditives');
  if (nova === 4) sin('ultraProcessed');
  else if (nova === 1) bless('unprocessed');
  if (palmOil === 'yes') sin('palmOil');
  else if (palmOil === 'maybe') sin('palmOilMaybe');
  else if (palmOil === 'no') bless('noPalmOil');

  if (nutriscore === null) sin('unknownNutriscore');
  else if (nutriscore === 'd' || nutriscore === 'e') sin('badNutriscore');
  else if (nutriscore === 'a' || nutriscore === 'b') bless('goodNutriscore');

  if (ecoscore === null) sin('unknownEcoscore');
  else if (ecoscore === 'd' || ecoscore === 'e') sin('badEcoscore');
  else if (ecoscore === 'a' || ecoscore === 'b') bless('goodEcoscore');

  if (organic) bless('organic');
  if (fairTrade) bless('fairTrade');
  if (animals === 'vegan') bless('vegan');
  else if (animals === 'vegetarian') bless('vegetarian');

  const evil = sins.reduce((sum, f) => sum + f.weight, 0);
  const good = blessings.reduce((sum, f) => sum + f.weight, 0);
  const evilScore = Math.max(0, Math.min(100, NEUTRAL_SCORE + evil - good));

  // With no score, no ingredients and no processing level there is nothing to
  // judge — saying "evil" then would just be noise dressed up as an opinion.
  const hasSubstance = Boolean(nutriscore || ecoscore || nova || ingredientsText);

  return {
    barcode: barcode ?? product.code ?? '',
    name: readName(product),
    brand: product.brands?.split(',')[0]?.trim() || null,
    quantity: product.quantity?.trim() || null,
    imageUrl: readImageUrl(product),
    ingredientsText,
    nutriscore,
    ecoscore,
    nova,
    organic,
    fairTrade,
    palmOil,
    animals,
    notTestedOnAnimals: tags(product, 'ingredients_analysis_tags').includes('en:not-tested-on-animals'),
    additives,
    allergens: readAllergens(product),
    traces: readTraces(product),
    origins: readOrigins(product),
    carbonPer100g: readCarbonPer100g(product),
    dataSources: product.data_sources?.trim() || null,
    sins,
    blessings,
    evilScore,
    verdict: hasSubstance ? verdictFor(evilScore) : 'unknown',
  };
}
