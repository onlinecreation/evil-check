<template>
  <ion-page :class="{ 'scan-page--live': status === 'scanning' }">
    <ion-header v-if="status !== 'scanning'" :translucent="true">
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-back-button default-href="/" />
        </ion-buttons>
        <ion-title>{{ t('scan.title') }}</ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content :fullscreen="true" :scroll-y="status !== 'scanning'">
      <!-- Camera preview lives *behind* the WebView; this is the overlay on top. -->
      <div v-if="status === 'scanning'" class="viewfinder">
        <div class="viewfinder__frame" aria-hidden="true"></div>
        <p class="viewfinder__hint">{{ t('scan.hint') }}</p>

        <div class="viewfinder__actions">
          <ion-button v-if="torchAvailable" fill="solid" color="light" shape="round" @click="onToggleTorch">
            <ion-icon slot="start" :icon="flashlightOutline" aria-hidden="true" />
            {{ t('scan.torch') }}
          </ion-button>
          <ion-button fill="solid" color="light" shape="round" @click="close">
            <ion-icon slot="start" :icon="closeOutline" aria-hidden="true" />
            {{ t('common.cancel') }}
          </ion-button>
        </div>
      </div>

      <status-screen v-else-if="status === 'checking'" :title="t('common.loading')">
        <ion-spinner name="crescent" />
      </status-screen>

      <status-screen
        v-else-if="status === 'denied'"
        :icon="videocamOffOutline"
        :title="t('scan.permissionTitle')"
        :body="t('scan.permissionDeniedBody')"
      >
        <ion-button expand="block" @click="onOpenSettings">
          <ion-icon slot="start" :icon="settingsOutline" aria-hidden="true" />
          {{ t('common.openSettings') }}
        </ion-button>
        <ion-button expand="block" fill="outline" @click="retry">{{ t('common.retry') }}</ion-button>
        <ion-button expand="block" fill="clear" @click="close">{{ t('scan.permissionManual') }}</ion-button>
      </status-screen>

      <status-screen
        v-else-if="status === 'unsupported'"
        :icon="videocamOffOutline"
        :title="t('scan.unsupportedTitle')"
        :body="t('scan.unsupportedBody')"
      >
        <ion-button expand="block" @click="close">{{ t('scan.permissionManual') }}</ion-button>
      </status-screen>

      <status-screen v-else :icon="alertCircleOutline" :title="t('scan.failedTitle')" :body="t('scan.failedBody')">
        <ion-button expand="block" @click="retry">{{ t('common.retry') }}</ion-button>
        <ion-button expand="block" fill="clear" @click="close">{{ t('scan.permissionManual') }}</ion-button>
      </status-screen>
    </ion-content>
  </ion-page>
</template>

<script setup lang="ts">
import { onUnmounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  IonBackButton,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonPage,
  IonSpinner,
  IonTitle,
  IonToolbar,
  onIonViewDidEnter,
  onIonViewWillLeave,
} from '@ionic/vue';
import { alertCircleOutline, closeOutline, flashlightOutline, settingsOutline, videocamOffOutline } from 'ionicons/icons';
import { App } from '@capacitor/app';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import type { PluginListenerHandle } from '@capacitor/core';
import { useI18n } from 'vue-i18n';
import StatusScreen from '@/components/StatusScreen.vue';
import {
  ensureCameraPermission,
  isPermissionGranted,
  isScanningSupported,
  openAppSettings,
  setScannerBackgroundVisible,
  startLiveScan,
  type LiveScanSession,
} from '@/services/scanner';

type Status = 'checking' | 'scanning' | 'denied' | 'unsupported' | 'error';

const router = useRouter();
const { t } = useI18n();

const status = ref<Status>('checking');
const torchAvailable = ref(false);

let session: LiveScanSession | null = null;
let appStateListener: PluginListenerHandle | null = null;
let handled = false;

async function teardown() {
  await session?.stop();
  session = null;
  setScannerBackgroundVisible(false);
  await appStateListener?.remove();
  appStateListener = null;
}

async function start() {
  handled = false;
  status.value = 'checking';

  if (!(await isScanningSupported())) {
    status.value = 'unsupported';
    return;
  }

  const permission = await ensureCameraPermission();
  if (!isPermissionGranted(permission)) {
    status.value = 'denied';
    return;
  }

  try {
    session = await startLiveScan({
      onBarcode: onBarcode,
      onError: () => {
        status.value = 'error';
      },
    });
    status.value = 'scanning';
    torchAvailable.value = await session.isTorchAvailable();

    // Stop the camera whenever the app is backgrounded: leaving it running is
    // both a battery drain and something reviewers flag.
    appStateListener = await App.addListener('appStateChange', ({ isActive }) => {
      if (!isActive) void teardown();
    });
  } catch {
    await teardown();
    status.value = 'error';
  }
}

async function onBarcode(barcode: string) {
  if (handled) return;
  handled = true;
  try {
    await Haptics.impact({ style: ImpactStyle.Light });
  } catch {
    /* no haptics on this device */
  }
  await teardown();
  router.replace(`/product/${barcode}`);
}

async function onToggleTorch() {
  await session?.toggleTorch();
}

async function onOpenSettings() {
  await openAppSettings();
}

async function retry() {
  await teardown();
  await start();
}

async function close() {
  await teardown();
  router.replace('/');
}

onIonViewDidEnter(start);
onIonViewWillLeave(teardown);
onUnmounted(teardown);
</script>

<style scoped>
.viewfinder {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 20px;
  padding: 24px;
  padding-bottom: calc(24px + var(--ion-safe-area-bottom, 0px));
}

.viewfinder__frame {
  width: min(78vw, 320px);
  aspect-ratio: 4 / 3;
  border: 3px solid rgba(255, 255, 255, 0.9);
  border-radius: 20px;
  box-shadow: 0 0 0 100vmax rgba(0, 0, 0, 0.45);
}

.viewfinder__hint {
  margin: 0;
  color: #fff;
  text-align: center;
  text-shadow: 0 1px 3px rgba(0, 0, 0, 0.8);
  font-size: 0.95rem;
}

.viewfinder__actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 10px;
}
</style>
