import {
  BarcodeFormat,
  BarcodeScanner,
  type Barcode,
  type CameraPermissionState,
} from '@capacitor-mlkit/barcode-scanning';
import type { PluginListenerHandle } from '@capacitor/core';
import { normaliseBarcode } from './barcode';

/** Product barcodes only — QR codes and the like are not food products. */
export const PRODUCT_FORMATS: BarcodeFormat[] = [
  BarcodeFormat.Ean13,
  BarcodeFormat.Ean8,
  BarcodeFormat.UpcA,
  BarcodeFormat.UpcE,
  BarcodeFormat.Itf,
  BarcodeFormat.Code128,
];

export type PermissionState = CameraPermissionState;

/** CSS class that makes the WebView see-through so the camera preview shows. */
const SCANNER_BODY_CLASS = 'scanner-active';

export async function isScanningSupported(): Promise<boolean> {
  try {
    const { supported } = await BarcodeScanner.isSupported();
    return supported;
  } catch {
    return false;
  }
}

export async function checkCameraPermission(): Promise<PermissionState> {
  try {
    const { camera } = await BarcodeScanner.checkPermissions();
    return camera;
  } catch {
    return 'denied';
  }
}

export async function requestCameraPermission(): Promise<PermissionState> {
  try {
    const { camera } = await BarcodeScanner.requestPermissions();
    return camera;
  } catch {
    return 'denied';
  }
}

/**
 * Ensures we can use the camera, asking only when the system says asking is
 * still possible. Anything else is reported back so the UI can explain *why*
 * scanning is unavailable instead of silently doing nothing.
 */
export async function ensureCameraPermission(): Promise<PermissionState> {
  const current = await checkCameraPermission();
  if (current === 'prompt' || current === 'prompt-with-rationale') {
    return requestCameraPermission();
  }
  return current;
}

export function isPermissionGranted(state: PermissionState): boolean {
  return state === 'granted' || state === 'limited';
}

export async function openAppSettings(): Promise<void> {
  try {
    await BarcodeScanner.openSettings();
  } catch {
    /* Not available on this platform — the UI already offers manual entry. */
  }
}

export function setScannerBackgroundVisible(transparent: boolean): void {
  if (typeof document === 'undefined') return;
  document.body.classList.toggle(SCANNER_BODY_CLASS, transparent);
}

export interface LiveScanSession {
  stop(): Promise<void>;
  toggleTorch(): Promise<void>;
  isTorchAvailable(): Promise<boolean>;
}

export interface LiveScanHandlers {
  onBarcode(barcode: string): void;
  onError?(message: string): void;
}

/**
 * Starts the camera preview behind the WebView and reports the first usable
 * barcode. Always resolve with a session and always call `stop()` — leaving the
 * camera running after leaving the screen is the classic Capacitor scanner bug.
 */
export async function startLiveScan(handlers: LiveScanHandlers): Promise<LiveScanSession> {
  const listeners: PluginListenerHandle[] = [];
  let stopped = false;

  const stop = async (): Promise<void> => {
    if (stopped) return;
    stopped = true;
    for (const listener of listeners) {
      try {
        await listener.remove();
      } catch {
        /* ignore */
      }
    }
    listeners.length = 0;
    setScannerBackgroundVisible(false);
    try {
      await BarcodeScanner.stopScan();
    } catch {
      /* already stopped */
    }
  };

  listeners.push(
    await BarcodeScanner.addListener('barcodesScanned', ({ barcodes }) => {
      const value = pickBarcode(barcodes);
      if (value) handlers.onBarcode(value);
    }),
  );
  listeners.push(
    await BarcodeScanner.addListener('scanError', ({ message }) => {
      handlers.onError?.(message);
    }),
  );

  setScannerBackgroundVisible(true);
  try {
    await BarcodeScanner.startScan({ formats: PRODUCT_FORMATS });
  } catch (error) {
    await stop();
    throw error;
  }

  return {
    stop,
    async toggleTorch() {
      try {
        await BarcodeScanner.toggleTorch();
      } catch {
        /* torch unavailable */
      }
    },
    async isTorchAvailable() {
      try {
        const { available } = await BarcodeScanner.isTorchAvailable();
        return available;
      } catch {
        return false;
      }
    },
  };
}

/** Picks the first barcode whose payload looks like a product code. */
export function pickBarcode(barcodes: Barcode[] | undefined): string | null {
  for (const barcode of barcodes ?? []) {
    const digits = normaliseBarcode(barcode?.rawValue ?? barcode?.displayValue ?? '');
    if (digits.length === 8 || digits.length === 12 || digits.length === 13 || digits.length === 14) {
      return digits;
    }
  }
  return null;
}
