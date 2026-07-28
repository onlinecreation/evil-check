import { describe, expect, it } from 'vitest';
import {
  analyseProduct,
  parseGrade,
  parseNova,
  readAdditives,
  readAllergens,
  readAnimalStatus,
  readCarbonPer100g,
  readEcoscore,
  readFairTrade,
  readName,
  readOrganic,
  readOrigins,
  readPalmOil,
  readTraces,
  verdictFor,
} from '@/services/analysis';
import type { OffProduct } from '@/services/types';

function product(overrides: Partial<OffProduct> = {}): OffProduct {
  return { code: '3017620422003', product_name: 'Test product', ...overrides };
}

describe('parseGrade', () => {
  it('normalises casing and whitespace', () => {
    expect(parseGrade(' B ')).toBe('b');
  });

  it('rejects everything that is not a-e', () => {
    expect(parseGrade('unknown')).toBeNull();
    expect(parseGrade('not-applicable')).toBeNull();
    expect(parseGrade(undefined)).toBeNull();
    expect(parseGrade(3)).toBeNull();
  });
});

describe('parseNova', () => {
  it('accepts numbers and numeric strings', () => {
    expect(parseNova(4)).toBe(4);
    expect(parseNova('1')).toBe(1);
  });

  it('rejects out-of-range values', () => {
    expect(parseNova(0)).toBeNull();
    expect(parseNova(5)).toBeNull();
    expect(parseNova('')).toBeNull();
  });
});

describe('readEcoscore', () => {
  it('prefers the current environmental_score field', () => {
    expect(readEcoscore(product({ environmental_score_grade: 'a', ecoscore_grade: 'd' }))).toBe('a');
  });

  it('falls back to the legacy ecoscore field', () => {
    expect(readEcoscore(product({ ecoscore_grade: 'c' }))).toBe('c');
  });

  it('returns null when neither is rated', () => {
    expect(readEcoscore(product({ ecoscore_grade: 'unknown' }))).toBeNull();
  });
});

describe('readPalmOil', () => {
  it('trusts the analysis tag', () => {
    expect(readPalmOil(product({ ingredients_analysis_tags: ['en:palm-oil'] }))).toBe('yes');
    expect(readPalmOil(product({ ingredients_analysis_tags: ['en:palm-oil-free'] }))).toBe('no');
    expect(readPalmOil(product({ ingredients_analysis_tags: ['en:may-contain-palm-oil'] }))).toBe('maybe');
  });

  it('honours a palm-oil-free label', () => {
    expect(readPalmOil(product({ labels_tags: ['en:palm-oil-free'] }))).toBe('no');
  });

  it('lets a detected ingredient override a marketing label', () => {
    const noisy = product({
      ingredients_analysis_tags: ['en:palm-oil'],
      labels_tags: ['en:palm-oil-free'],
    });
    expect(readPalmOil(noisy)).toBe('yes');
  });

  it('falls back to the legacy counters', () => {
    expect(readPalmOil(product({ ingredients_from_palm_oil_n: 1 }))).toBe('yes');
    expect(readPalmOil(product({ ingredients_from_or_that_may_be_from_palm_oil_n: 2 }))).toBe('maybe');
  });

  it('does not guess from a bare ingredient list', () => {
    expect(readPalmOil(product({ ingredients_text: 'sugar, ascorbyl palmitate' }))).toBe('unknown');
  });
});

describe('readAnimalStatus', () => {
  it.each([
    [['en:vegan', 'en:vegetarian'], 'vegan'],
    [['en:vegetarian', 'en:non-vegan'], 'vegetarian'],
    [['en:non-vegetarian', 'en:non-vegan'], 'killed'],
    [['en:non-vegan'], 'exploited'],
    [[], 'unknown'],
  ])('maps %j to %s', (tags, expected) => {
    expect(readAnimalStatus(product({ ingredients_analysis_tags: tags as string[] }))).toBe(expected);
  });
});

describe('readOrganic', () => {
  it.each([['en:organic'], ['en:eu-organic'], ['fr:ab-agriculture-biologique'], ['en:fr-bio-01'], ['de:bio']])(
    'recognises %s',
    (tag) => {
      expect(readOrganic(product({ labels_tags: [tag] }))).toBe(true);
    },
  );

  it('does not fire on unrelated labels', () => {
    expect(readOrganic(product({ labels_tags: ['en:green-dot', 'en:made-in-france'] }))).toBe(false);
  });
});

describe('readFairTrade', () => {
  // The previous version looked for this in ingredients_analysis_tags, where it
  // never appears, so fair trade was silently always false.
  it('reads the label tags, not the ingredient analysis', () => {
    expect(readFairTrade(product({ labels_tags: ['en:fairtrade-international'] }))).toBe(true);
    expect(readFairTrade(product({ labels_tags: ['fr:commerce-equitable'] }))).toBe(true);
    expect(readFairTrade(product({ ingredients_analysis_tags: ['en:fair-trade'] }))).toBe(false);
  });
});

describe('readAdditives', () => {
  it('formats, deduplicates and sorts additive codes', () => {
    const tags = ['en:e330', 'fr:e330', 'en:e471', 'en:e100i', 'en:not-an-additive'];
    expect(readAdditives(product({ additives_tags: tags }))).toEqual(['E100i', 'E330', 'E471']);
  });

  it('returns an empty list when there is nothing', () => {
    expect(readAdditives(product())).toEqual([]);
  });
});

describe('allergens', () => {
  it('maps known tags to translation keys', () => {
    const result = readAllergens(product({ allergens_tags: ['en:milk', 'en:sesame-seeds'] }));
    expect(result).toEqual([
      { id: 'milk', label: 'Milk' },
      { id: 'sesameseeds', label: 'Sesame seeds' },
    ]);
  });

  it('keeps unknown allergens as readable text', () => {
    const [allergen] = readAllergens(product({ allergens_tags: ['fr:pignon-de-pin'] }));
    expect(allergen).toEqual({ id: null, label: 'Pignon de pin' });
  });

  it('falls back to the comma-separated string field', () => {
    expect(readAllergens(product({ allergens: 'en:gluten, en:milk' }))).toEqual([
      { id: 'gluten', label: 'Gluten' },
      { id: 'milk', label: 'Milk' },
    ]);
  });

  it('deduplicates', () => {
    expect(readAllergens(product({ allergens_tags: ['en:milk', 'fr:milk'] }))).toHaveLength(1);
  });

  it('reads traces separately', () => {
    expect(readTraces(product({ traces_tags: ['en:nuts'] }))).toEqual([{ id: 'nuts', label: 'Nuts' }]);
  });
});

describe('readOrigins', () => {
  it('prefers the origins tags', () => {
    expect(readOrigins(product({ origins_tags: ['en:france', 'en:ivory-coast'] }))).toEqual([
      'France',
      'Ivory coast',
    ]);
  });

  it('falls back to per-ingredient origins', () => {
    const withIngredients = product({ ingredients: [{ origins: 'en:peru' }, { text: 'sugar' }] });
    expect(readOrigins(withIngredients)).toEqual(['Peru']);
  });

  it('returns an empty list when nothing is documented', () => {
    expect(readOrigins(product())).toEqual([]);
  });
});

describe('readCarbonPer100g', () => {
  it('converts kg CO2e per kg into grams per 100 g', () => {
    expect(readCarbonPer100g(product({ ecoscore_data: { agribalyse: { co2_total: 1.234 } } }))).toBe(123);
  });

  it('prefers the renamed field', () => {
    const both = product({
      ecoscore_data: { agribalyse: { co2_total: 9 } },
      environmental_score_data: { agribalyse: { co2_total: 2 } },
    });
    expect(readCarbonPer100g(both)).toBe(200);
  });

  it('ignores missing or absurd values', () => {
    expect(readCarbonPer100g(product())).toBeNull();
    expect(readCarbonPer100g(product({ ecoscore_data: { agribalyse: { co2_total: 0 } } }))).toBeNull();
    expect(readCarbonPer100g(product({ ecoscore_data: { agribalyse: { co2_total: NaN } } }))).toBeNull();
  });
});

describe('readName', () => {
  it('falls back through the name fields', () => {
    expect(readName(product({ product_name: '  Nutella ' }))).toBe('Nutella');
    expect(readName(product({ product_name: '  ', product_name_en: 'Hazelnut spread' }))).toBe('Hazelnut spread');
    expect(readName(product({ product_name: '', generic_name: 'Spread' }))).toBe('Spread');
    expect(readName(product({ product_name: '' }))).toBe('');
  });
});

describe('verdictFor', () => {
  it.each([
    [0, 'angelic'],
    [25, 'angelic'],
    [26, 'decent'],
    [45, 'decent'],
    [46, 'mixed'],
    [65, 'mixed'],
    [66, 'evil'],
    [100, 'evil'],
  ])('maps %i to %s', (score, expected) => {
    expect(verdictFor(score)).toBe(expected);
  });
});

describe('analyseProduct', () => {
  const nastyProduct = product({
    product_name: 'Ultra Snack',
    brands: 'BadCorp, Other',
    quantity: '200 g',
    nutriscore_grade: 'e',
    environmental_score_grade: 'd',
    nova_group: 4,
    additives_tags: ['en:e330'],
    ingredients_text: 'sugar, palm oil, emulsifier',
    ingredients_analysis_tags: ['en:palm-oil', 'en:non-vegetarian'],
  });

  it('collects red flags for a bad product', () => {
    const analysis = analyseProduct(nastyProduct);
    const sins = analysis.sins.map((s) => s.id);

    expect(sins).toContain('badNutriscore');
    expect(sins).toContain('badEcoscore');
    expect(sins).toContain('ultraProcessed');
    expect(sins).toContain('palmOil');
    expect(sins).toContain('additives');
    expect(sins).toContain('animalExploitation');
    expect(analysis.blessings).toHaveLength(0);
    expect(analysis.verdict).toBe('evil');
    expect(analysis.evilScore).toBeGreaterThan(65);
  });

  it('collects good points for a virtuous product', () => {
    const analysis = analyseProduct(
      product({
        product_name: 'Plain lentils',
        nutriscore_grade: 'a',
        environmental_score_grade: 'a',
        nova_group: 1,
        ingredients_text: 'lentils',
        ingredients_analysis_tags: ['en:vegan', 'en:palm-oil-free'],
        labels_tags: ['en:organic', 'en:fairtrade-international'],
      }),
    );
    const blessings = analysis.blessings.map((b) => b.id);

    expect(blessings).toEqual(
      expect.arrayContaining(['noAdditives', 'unprocessed', 'noPalmOil', 'goodNutriscore', 'goodEcoscore', 'organic', 'fairTrade', 'vegan']),
    );
    expect(analysis.sins).toHaveLength(0);
    expect(analysis.verdict).toBe('angelic');
    expect(analysis.evilScore).toBe(0);
  });

  it('keeps the score inside 0-100', () => {
    expect(analyseProduct(nastyProduct).evilScore).toBeLessThanOrEqual(100);
    expect(analyseProduct(product({ nutriscore_grade: 'a' })).evilScore).toBeGreaterThanOrEqual(0);
  });

  it('reports "unknown" instead of inventing a verdict from nothing', () => {
    const analysis = analyseProduct(product({ product_name: 'Mystery item' }));
    expect(analysis.verdict).toBe('unknown');
  });

  it('takes the first brand only and exposes the barcode', () => {
    const analysis = analyseProduct(nastyProduct, '3017620422003');
    expect(analysis.brand).toBe('BadCorp');
    expect(analysis.quantity).toBe('200 g');
    expect(analysis.barcode).toBe('3017620422003');
  });

  it('falls back to the product code when no barcode is passed', () => {
    expect(analyseProduct(product({ code: '12345670' })).barcode).toBe('12345670');
  });

  it('never throws on an empty document', () => {
    const analysis = analyseProduct({});
    expect(analysis.name).toBe('');
    expect(analysis.additives).toEqual([]);
    expect(analysis.allergens).toEqual([]);
    expect(analysis.verdict).toBe('unknown');
  });
});
