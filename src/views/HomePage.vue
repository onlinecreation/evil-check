<template>
  <ion-page>
    <ion-header :translucent="true">
      <ion-toolbar>
        <ion-title>{{ t('common.appName') }}</ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content :fullscreen="true" class="ion-padding">
      <ion-header collapse="condense">
        <ion-toolbar>
          <ion-title size="large">{{ t('common.appName') }}</ion-title>
        </ion-toolbar>
      </ion-header>

      <section class="hero">
        <img class="hero__logo" :src="logo" alt="" />
        <p class="hero__tagline">
          <span class="hero__line">{{ t('home.tagline') }}</span>
          <i18n-t keypath="home.taglineEnd" tag="span" class="hero__line hero__line--small">
            <template #evil>
              <strong class="hero__evil">{{ t('home.taglineStrong') }}</strong>
            </template>
          </i18n-t>
        </p>
      </section>

      <ion-button class="scan-button" expand="block" size="large" @click="goToScan">
        <ion-icon slot="start" :icon="barcodeOutline" aria-hidden="true" />
        {{ t('home.scan') }}
      </ion-button>

      <form class="manual" novalidate @submit.prevent="submitManual">
        <ion-label class="manual__title">{{ t('home.manualTitle') }}</ion-label>
        <div class="manual__row">
          <ion-input
            v-model="manualBarcode"
            class="manual__input"
            type="tel"
            inputmode="numeric"
            enterkeyhint="search"
            autocomplete="off"
            fill="outline"
            :maxlength="14"
            :placeholder="t('home.manualPlaceholder')"
            :aria-label="t('home.manualTitle')"
            :class="{ 'ion-invalid': showError, 'ion-touched': showError }"
            @ion-input="manualError = false"
          />
          <ion-button type="submit" :disabled="!manualBarcode.trim()">
            <ion-icon slot="icon-only" :icon="searchOutline" :aria-label="t('common.search')" />
          </ion-button>
        </div>
        <p v-if="showError" class="manual__error" role="alert">{{ t('home.manualInvalid') }}</p>
      </form>

      <section class="history">
        <header class="history__header">
          <h2>{{ t('home.recentTitle') }}</h2>
          <ion-button v-if="history.length" fill="clear" size="small" @click="onClearHistory">
            {{ t('home.recentClear') }}
          </ion-button>
        </header>
        <p v-if="!history.length" class="history__empty">{{ t('home.recentEmpty') }}</p>
        <ion-list v-else :inset="true" lines="full">
          <ion-item v-for="entry in history" :key="entry.barcode" button :detail="true" @click="open(entry.barcode)">
            <ion-thumbnail slot="start" class="history__thumb">
              <img v-if="entry.imageUrl" :src="entry.imageUrl" alt="" loading="lazy" />
              <div v-else class="history__thumb-placeholder" aria-hidden="true">
                <ion-icon :icon="nutritionOutline" />
              </div>
            </ion-thumbnail>
            <ion-label>
              <h3>{{ entry.name || formatBarcode(entry.barcode) }}</h3>
              <p>{{ entry.brand || formatBarcode(entry.barcode) }}</p>
            </ion-label>
            <span slot="end" class="history__score" :class="`history__score--${entry.verdict}`">
              {{ entry.evilScore }}
            </span>
          </ion-item>
        </ion-list>
      </section>

      <section class="about">
        <h2>{{ t('home.aboutTitle') }}</h2>
        <p>{{ t('home.aboutBody') }}</p>
        <p class="about__credits">
          <a :href="OPEN_FOOD_FACTS_URL" target="_blank" rel="noopener noreferrer">Open Food Facts</a>
          <span aria-hidden="true"> · </span>
          <a :href="DEVELOPER_URL" target="_blank" rel="noopener noreferrer">{{ t('product.developedBy') }}</a>
          <span aria-hidden="true"> · </span>
          <span>v{{ APP_VERSION }}</span>
        </p>
      </section>
    </ion-content>
  </ion-page>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  IonButton,
  IonContent,
  IonHeader,
  IonIcon,
  IonInput,
  IonItem,
  IonLabel,
  IonList,
  IonPage,
  IonThumbnail,
  IonTitle,
  IonToolbar,
  onIonViewWillEnter,
} from '@ionic/vue';
import { barcodeOutline, nutritionOutline, searchOutline } from 'ionicons/icons';
import { useI18n } from 'vue-i18n';
import { APP_VERSION, DEVELOPER_URL, OPEN_FOOD_FACTS_URL } from '@/config';
import { formatBarcode, isValidBarcode, normaliseBarcode } from '@/services/barcode';
import { clearHistory, loadHistory, type HistoryEntry } from '@/services/history';

import logo from '@/assets/logo.png';

const router = useRouter();
const { t } = useI18n();

const manualBarcode = ref('');
const manualError = ref(false);
const showError = ref(false);
const history = ref<HistoryEntry[]>([]);

onIonViewWillEnter(async () => {
  history.value = await loadHistory();
});

function goToScan() {
  router.push('/scan');
}

function open(barcode: string) {
  router.push(`/product/${normaliseBarcode(barcode)}`);
}

function submitManual() {
  const barcode = normaliseBarcode(manualBarcode.value);
  if (!isValidBarcode(barcode)) {
    manualError.value = true;
    showError.value = true;
    return;
  }
  manualError.value = false;
  showError.value = false;
  open(barcode);
}

async function onClearHistory() {
  history.value = await clearHistory();
}
</script>

<style scoped>
.hero {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  padding: 8px 0 24px;
}

.hero__logo {
  width: 96px;
  height: 96px;
  object-fit: contain;
}

.hero__tagline {
  margin: 16px 0 0;
  font-family: 'RubikGlitch', var(--ion-font-family), sans-serif;
  line-height: 1.35;
}

.hero__line {
  display: block;
  font-size: 1.35rem;
}

.hero__line--small {
  font-size: 1rem;
  color: var(--ion-color-medium);
  margin-top: 6px;
}

.hero__evil {
  font-size: 1.6em;
  font-weight: 400;
  color: var(--ion-color-danger);
  letter-spacing: 0.02em;
}

.scan-button {
  margin: 0 0 28px;
  --border-radius: 14px;
}

.manual__title {
  display: block;
  margin-bottom: 8px;
  font-size: 0.78rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--ion-color-medium);
}

.manual__row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.manual__input {
  flex: 1;
}

.manual__error {
  margin: 8px 0 0;
  font-size: 0.85rem;
  color: var(--ion-color-danger);
}

.history {
  margin-top: 32px;
}

.history__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.history__header h2 {
  margin: 0;
  font-size: 0.78rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--ion-color-medium);
}

.history__empty {
  margin: 4px 0 0;
  font-size: 0.88rem;
  color: var(--ion-color-medium);
}

.history__thumb {
  --size: 44px;
  --border-radius: 10px;
  background: var(--ec-border);
}

.history__thumb img {
  object-fit: contain;
}

.history__thumb-placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
  color: var(--ion-color-medium);
  font-size: 20px;
}

.history__score {
  font-variant-numeric: tabular-nums;
  font-weight: 700;
  font-size: 0.95rem;
  padding: 3px 10px;
  border-radius: 999px;
  background: var(--ec-border);
}

.history__score--evil {
  color: var(--ion-color-danger);
  background: var(--ec-danger-soft);
}

.history__score--angelic,
.history__score--decent {
  color: var(--ion-color-success-shade);
  background: var(--ec-success-soft);
}

.about {
  margin: 32px 0 8px;
  color: var(--ion-color-medium);
  font-size: 0.88rem;
  line-height: 1.55;
}

.about h2 {
  font-size: 0.78rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  margin: 0 0 8px;
}

.about__credits {
  margin-top: 12px;
  font-size: 0.82rem;
}
</style>
