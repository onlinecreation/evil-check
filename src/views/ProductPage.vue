<template>
  <ion-page>
    <ion-header :translucent="true">
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-back-button default-href="/" />
        </ion-buttons>
        <ion-title>{{ headerTitle }}</ion-title>
        <ion-buttons slot="end">
          <ion-button :aria-label="t('common.retry')" @click="refresh">
            <ion-icon slot="icon-only" :icon="refreshOutline" />
          </ion-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>

    <ion-content :fullscreen="true">
      <ion-refresher slot="fixed" @ion-refresh="onRefresh">
        <ion-refresher-content />
      </ion-refresher>

      <!-- Loading -->
      <div v-if="state === 'loading' && !analysis" class="ion-padding skeleton">
        <ion-skeleton-text :animated="true" style="width: 70%; height: 28px" />
        <ion-skeleton-text :animated="true" style="width: 40%; height: 18px" />
        <ion-skeleton-text :animated="true" style="width: 100%; height: 110px; border-radius: 18px" />
        <ion-skeleton-text :animated="true" style="width: 100%; height: 60px" />
        <ion-skeleton-text :animated="true" style="width: 100%; height: 200px" />
        <p class="skeleton__label">{{ t('product.loading') }}</p>
      </div>

      <!-- Errors -->
      <status-screen
        v-else-if="state === 'error'"
        :image="errorKind === 'not-found' ? deathImage : undefined"
        :icon="errorIcon"
        :title="errorTitle"
        :body="errorBody"
      >
        <ion-button v-if="errorKind === 'not-found'" expand="block" :href="contributeHref" target="_blank">
          <ion-icon slot="start" :icon="addCircleOutline" aria-hidden="true" />
          {{ t('product.addProduct') }}
        </ion-button>
        <ion-button v-else expand="block" @click="refresh">{{ t('common.retry') }}</ion-button>
        <ion-button expand="block" fill="clear" router-link="/" router-direction="root">
          {{ t('common.close') }}
        </ion-button>
      </status-screen>

      <!-- Product -->
      <div v-else-if="analysis" class="product ion-padding">
        <header class="product__head">
          <img v-if="analysis.imageUrl" class="product__image" :src="analysis.imageUrl" alt="" loading="lazy" />
          <div class="product__identity">
            <h1 class="product__name">{{ analysis.name || formatBarcode(analysis.barcode) }}</h1>
            <p v-if="analysis.brand" class="product__brand">{{ analysis.brand }}</p>
            <p class="product__meta">
              <span v-if="analysis.quantity">{{ analysis.quantity }} · </span>
              <span class="product__barcode">{{ formatBarcode(analysis.barcode) }}</span>
            </p>
          </div>
        </header>

        <p v-if="cachedAt" class="product__cached">
          {{ t('product.cached', { date: formattedCachedAt }) }}
        </p>

        <verdict-card :analysis="analysis" />

        <finding-list :findings="analysis.sins" tone="sin" :title="t('product.sins')" />
        <finding-list :findings="analysis.blessings" tone="blessing" :title="t('product.blessings')" />

        <section class="scores">
          <score-badge kind="nutriscore" :grade="analysis.nutriscore" />
          <score-badge kind="ecoscore" :grade="analysis.ecoscore" />
          <figure v-if="analysis.nova" class="nova" :class="`nova--${analysis.nova}`">
            <div class="nova__value">{{ analysis.nova }}</div>
            <figcaption>{{ t(`product.nova${analysis.nova}`) }}</figcaption>
          </figure>
        </section>

        <h2 class="section-title">{{ t('product.details') }}</h2>
        <ion-list :inset="true" lines="full">
          <ion-item>
            <ion-label>{{ t('facts.organic') }}</ion-label>
            <ion-note slot="end" :color="analysis.organic ? 'success' : undefined">
              {{ analysis.organic ? t('common.yes') : t('common.no') }}
            </ion-note>
          </ion-item>

          <ion-item>
            <ion-label>{{ t('facts.fairTrade') }}</ion-label>
            <ion-note slot="end" :color="analysis.fairTrade ? 'success' : undefined">
              {{ analysis.fairTrade ? t('common.yes') : t('common.no') }}
            </ion-note>
          </ion-item>

          <ion-item>
            <ion-label>{{ t('facts.additives') }}</ion-label>
            <ion-note slot="end" :color="analysis.additives.length ? 'danger' : 'success'">
              {{ analysis.additives.length ? analysis.additives.join(', ') : t('facts.additivesNone') }}
            </ion-note>
          </ion-item>

          <ion-item>
            <ion-label>{{ t('facts.palmOil') }}</ion-label>
            <ion-note slot="end" :color="palmOilColor">{{ palmOilLabel }}</ion-note>
          </ion-item>

          <ion-item>
            <ion-label>{{ t('facts.animals') }}</ion-label>
            <ion-note slot="end" :color="animalColor">{{ animalLabel }}</ion-note>
          </ion-item>

          <ion-item v-if="analysis.origins.length">
            <ion-label>{{ t('facts.origin') }}</ion-label>
            <ion-note slot="end">{{ analysis.origins.join(', ') }}</ion-note>
          </ion-item>

          <ion-item v-if="analysis.carbonPer100g !== null">
            <ion-label>{{ t('facts.carbon') }}</ion-label>
            <ion-note slot="end">{{ t('facts.carbonValue', { value: analysis.carbonPer100g }) }}</ion-note>
          </ion-item>

          <ion-item>
            <ion-label>{{ t('facts.allergens') }}</ion-label>
            <ion-note slot="end" :color="analysis.allergens.length ? 'warning' : undefined">
              {{ allergenLabel }}
            </ion-note>
          </ion-item>

          <ion-item v-if="analysis.traces.length">
            <ion-label>{{ t('facts.tracesTitle') }}</ion-label>
            <ion-note slot="end">{{ traceLabel }}</ion-note>
          </ion-item>
        </ion-list>

        <p class="warning" role="note">
          <ion-icon :icon="warningOutline" aria-hidden="true" />
          <span>{{ t('product.allergenWarning') }}</span>
        </p>

        <h2 class="section-title">{{ t('facts.ingredients') }}</h2>
        <p class="ingredients" :class="{ 'ingredients--missing': !analysis.ingredientsText }">
          {{ analysis.ingredientsText || t('facts.ingredientsUnknown') }}
        </p>

        <footer class="source">
          <h2 class="section-title">{{ t('product.sourceTitle') }}</h2>
          <p>
            <i18n-t keypath="product.sourceBody" tag="span">
              <template #link>
                <a :href="offHref" target="_blank" rel="noopener noreferrer">Open Food Facts</a>
              </template>
            </i18n-t>
          </p>
          <p>{{ t('product.sourceContribute') }}</p>
          <p v-if="analysis.dataSources">{{ t('product.sourceDataSources', { sources: analysis.dataSources }) }}</p>
          <ion-button expand="block" fill="outline" size="small" :href="offHref" target="_blank">
            {{ t('product.openOnOff') }}
          </ion-button>
          <p class="source__credits">
            <a :href="DEVELOPER_URL" target="_blank" rel="noopener noreferrer">{{ t('product.developedBy') }}</a>
          </p>
        </footer>
      </div>
    </ion-content>
  </ion-page>
</template>

<script setup lang="ts">
import { computed, watch } from 'vue';
import { useRoute } from 'vue-router';
import {
  IonBackButton,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonNote,
  IonPage,
  IonRefresher,
  IonRefresherContent,
  IonSkeletonText,
  IonTitle,
  IonToolbar,
} from '@ionic/vue';
import {
  addCircleOutline,
  alertCircleOutline,
  cloudOfflineOutline,
  hourglassOutline,
  refreshOutline,
  warningOutline,
} from 'ionicons/icons';
import { useI18n } from 'vue-i18n';
import FindingList from '@/components/FindingList.vue';
import ScoreBadge from '@/components/ScoreBadge.vue';
import StatusScreen from '@/components/StatusScreen.vue';
import VerdictCard from '@/components/VerdictCard.vue';
import { DEVELOPER_URL } from '@/config';
import { useProduct } from '@/composables/useProduct';
import { formatBarcode, normaliseBarcode } from '@/services/barcode';
import { contributeUrl, productUrl } from '@/services/openfoodfacts';

import deathImage from '@/assets/death.png';

const route = useRoute();
const { t, locale } = useI18n();
const { state, analysis, errorKind, cachedAt, load } = useProduct();

const barcode = computed(() => normaliseBarcode(String(route.params.barcode ?? '')));
const offHref = computed(() => productUrl(barcode.value));
const contributeHref = computed(() => contributeUrl(barcode.value));

// Watching the route parameter (rather than only reacting on mount) is what
// makes a second scan actually reload: Ionic reuses the page component.
watch(
  barcode,
  (value) => {
    if (value) void load(value);
  },
  { immediate: true },
);

const headerTitle = computed(() => {
  if (analysis.value?.name) return analysis.value.name;
  if (state.value === 'error') return t('product.notFoundTitle');
  return t('common.appName');
});

const formattedCachedAt = computed(() =>
  cachedAt.value ? new Date(cachedAt.value).toLocaleString(locale.value) : '',
);

const errorTitle = computed(() => {
  switch (errorKind.value) {
    case 'not-found':
      return t('product.notFoundTitle');
    case 'offline':
      return t('product.errorOfflineTitle');
    case 'rate-limited':
      return t('product.errorRateLimitTitle');
    case 'invalid-barcode':
      return t('product.errorInvalidTitle');
    default:
      return t('product.errorServerTitle');
  }
});

const errorBody = computed(() => {
  switch (errorKind.value) {
    case 'not-found':
      return t('product.notFoundBody', { barcode: formatBarcode(barcode.value) });
    case 'offline':
      return t('product.errorOfflineBody');
    case 'rate-limited':
      return t('product.errorRateLimitBody');
    case 'invalid-barcode':
      return t('product.errorInvalidBody', { barcode: barcode.value });
    default:
      return t('product.errorServerBody');
  }
});

const errorIcon = computed(() => {
  switch (errorKind.value) {
    case 'offline':
      return cloudOfflineOutline;
    case 'rate-limited':
      return hourglassOutline;
    default:
      return alertCircleOutline;
  }
});

const palmOilLabel = computed(() => t(`values.palmOil${capitalise(analysis.value?.palmOil ?? 'unknown')}`));

const palmOilColor = computed(() => {
  switch (analysis.value?.palmOil) {
    case 'yes':
      return 'danger';
    case 'maybe':
      return 'warning';
    case 'no':
      return 'success';
    default:
      return undefined;
  }
});

const animalLabel = computed(() => {
  const status = analysis.value?.animals ?? 'unknown';
  const base = {
    vegan: t('values.vegan'),
    vegetarian: t('values.vegetarian'),
    killed: t('values.animalKilled'),
    exploited: t('values.animalExploited'),
    unknown: t('common.unknown'),
  }[status];
  return analysis.value?.notTestedOnAnimals ? `${base} · ${t('values.notTestedOnAnimals')}` : base;
});

const animalColor = computed(() => {
  switch (analysis.value?.animals) {
    case 'vegan':
    case 'vegetarian':
      return 'success';
    case 'killed':
    case 'exploited':
      return 'danger';
    default:
      return undefined;
  }
});

const allergenLabel = computed(() => {
  const list = analysis.value?.allergens ?? [];
  if (list.length === 0) return t('facts.allergensNone');
  return list.map(translateAllergen).join(', ');
});

const traceLabel = computed(() => (analysis.value?.traces ?? []).map(translateAllergen).join(', '));

function translateAllergen(allergen: { id: string | null; label: string }): string {
  return allergen.id ? t(`allergens.${allergen.id}`) : allergen.label;
}

function capitalise(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function refresh() {
  if (barcode.value) void load(barcode.value, { forceRefresh: true });
}

async function onRefresh(event: CustomEvent) {
  if (barcode.value) await load(barcode.value, { forceRefresh: true });
  (event.target as HTMLIonRefresherElement | null)?.complete();
}
</script>

<style scoped>
.skeleton {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.skeleton__label {
  text-align: center;
  color: var(--ion-color-medium);
  margin: 4px 0 0;
}

.product__head {
  display: flex;
  gap: 14px;
  align-items: flex-start;
  margin-bottom: 18px;
}

.product__image {
  width: 88px;
  height: 88px;
  object-fit: contain;
  border-radius: 12px;
  background: var(--ec-surface);
  flex: 0 0 auto;
}

.product__identity {
  min-width: 0;
}

.product__name {
  margin: 0;
  font-size: 1.3rem;
  line-height: 1.25;
  font-weight: 700;
}

.product__brand {
  margin: 4px 0 0;
  color: var(--ion-color-medium);
  font-weight: 600;
}

.product__meta {
  margin: 4px 0 0;
  font-size: 0.82rem;
  color: var(--ion-color-medium);
}

.product__barcode {
  font-variant-numeric: tabular-nums;
}

.product__cached {
  margin: 0 0 12px;
  font-size: 0.8rem;
  color: var(--ion-color-medium);
  font-style: italic;
}

.scores {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-around;
  align-items: flex-start;
  gap: 16px;
  margin-top: 26px;
}

.nova {
  margin: 0;
  text-align: center;
}

.nova__value {
  width: 52px;
  height: 52px;
  margin: 0 auto;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 14px;
  font-size: 1.6rem;
  font-weight: 700;
  color: #fff;
  background: var(--ion-color-medium);
}

.nova--1 .nova__value {
  background: var(--ion-color-success);
}
.nova--2 .nova__value {
  background: #8ac926;
}
.nova--3 .nova__value {
  background: var(--ion-color-warning-shade);
}
.nova--4 .nova__value {
  background: var(--ion-color-danger);
}

.nova figcaption {
  margin-top: 6px;
  font-size: 0.75rem;
  letter-spacing: 0.03em;
  text-transform: uppercase;
  color: var(--ion-color-medium);
}

.section-title {
  margin: 30px 0 10px;
  font-size: 0.78rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--ion-color-medium);
}

ion-list {
  margin-inline: 0;
}

ion-item ion-note {
  max-width: 60vw;
  text-align: end;
  white-space: normal;
}

.warning {
  display: flex;
  gap: 8px;
  align-items: flex-start;
  margin: 12px 2px 0;
  font-size: 0.82rem;
  line-height: 1.45;
  color: var(--ion-color-medium);
}

.warning ion-icon {
  flex: 0 0 auto;
  font-size: 1.1rem;
  margin-top: 1px;
  color: var(--ion-color-warning-shade);
}

.ingredients {
  margin: 0;
  font-size: 0.9rem;
  line-height: 1.55;
}

.ingredients--missing {
  color: var(--ion-color-medium);
  font-style: italic;
}

.source {
  margin-top: 28px;
  font-size: 0.82rem;
  line-height: 1.55;
  color: var(--ion-color-medium);
}

.source p {
  margin: 0 0 8px;
}

.source__credits {
  margin-top: 14px;
  text-align: center;
}
</style>
