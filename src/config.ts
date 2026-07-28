/** Injected at build time from package.json — see vite.config.ts. */
declare const __APP_VERSION__: string;

export const APP_VERSION: string = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : '0.0.0';

export const DEVELOPER_URL = 'https://onlinecreation.pro';
export const OPEN_FOOD_FACTS_URL = 'https://world.openfoodfacts.org';

/** How long a cached product stays fresh enough to show without a refetch. */
export const CACHE_TTL_MS = 24 * 60 * 60 * 1000;

/** Number of scans kept in the on-device history. */
export const HISTORY_LIMIT = 30;
