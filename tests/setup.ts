import { vi } from 'vitest';

/**
 * Capacitor's Preferences plugin has no browser implementation under jsdom, so
 * the whole suite runs against a tiny in-memory stand-in.
 */
const store = new Map<string, string>();

vi.mock('@capacitor/preferences', () => ({
  Preferences: {
    get: vi.fn(async ({ key }: { key: string }) => ({ value: store.get(key) ?? null })),
    set: vi.fn(async ({ key, value }: { key: string; value: string }) => {
      store.set(key, value);
    }),
    remove: vi.fn(async ({ key }: { key: string }) => {
      store.delete(key);
    }),
    clear: vi.fn(async () => {
      store.clear();
    }),
  },
}));

export function resetPreferences(): void {
  store.clear();
}
