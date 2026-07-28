import { Preferences } from '@capacitor/preferences';
import { HISTORY_LIMIT } from '@/config';
import { normaliseBarcode } from './barcode';

const STORAGE_KEY = 'evilcheck.history.v1';

export interface HistoryEntry {
  barcode: string;
  name: string;
  brand: string | null;
  imageUrl: string | null;
  /** 0–100, as produced by the analysis. */
  evilScore: number;
  verdict: string;
  scannedAt: number;
}

function isEntry(value: unknown): value is HistoryEntry {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as HistoryEntry).barcode === 'string' &&
    typeof (value as HistoryEntry).scannedAt === 'number'
  );
}

export async function loadHistory(): Promise<HistoryEntry[]> {
  try {
    const { value } = await Preferences.get({ key: STORAGE_KEY });
    if (!value) return [];
    const parsed: unknown = JSON.parse(value);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isEntry).slice(0, HISTORY_LIMIT);
  } catch {
    // A corrupted store must never keep the user out of the app.
    return [];
  }
}

async function save(entries: HistoryEntry[]): Promise<void> {
  try {
    await Preferences.set({ key: STORAGE_KEY, value: JSON.stringify(entries.slice(0, HISTORY_LIMIT)) });
  } catch {
    /* Storage full or unavailable: history is a convenience, not a feature to fail on. */
  }
}

/** Adds (or moves to the top) one entry and returns the new list. */
export async function rememberScan(entry: HistoryEntry): Promise<HistoryEntry[]> {
  const barcode = normaliseBarcode(entry.barcode);
  if (!barcode) return loadHistory();
  const existing = await loadHistory();
  const next = [{ ...entry, barcode }, ...existing.filter((e) => normaliseBarcode(e.barcode) !== barcode)].slice(
    0,
    HISTORY_LIMIT,
  );
  await save(next);
  return next;
}

export async function clearHistory(): Promise<HistoryEntry[]> {
  try {
    await Preferences.remove({ key: STORAGE_KEY });
  } catch {
    /* ignore */
  }
  return [];
}
