<template>
  <section class="verdict" :class="`verdict--${analysis.verdict}`">
    <img class="verdict__mascot" :src="mascot" :alt="verdictLabel" />

    <div class="verdict__text">
      <p class="verdict__label">{{ verdictLabel }}</p>
      <p class="verdict__summary">{{ summary }}</p>

      <div
        class="verdict__meter"
        role="meter"
        :aria-valuenow="analysis.evilScore"
        aria-valuemin="0"
        aria-valuemax="100"
        :aria-label="verdictLabel"
      >
        <span class="verdict__meter-fill" :style="{ width: `${analysis.evilScore}%` }"></span>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { ProductAnalysis } from '@/services/analysis';

import angel from '@/assets/angel.png';
import death from '@/assets/death.png';

const props = defineProps<{ analysis: ProductAnalysis }>();

const { t } = useI18n();

const mascot = computed(() =>
  props.analysis.verdict === 'angelic' || props.analysis.verdict === 'decent' ? angel : death,
);

const verdictLabel = computed(() => {
  const key = {
    angelic: 'product.verdictAngelic',
    decent: 'product.verdictDecent',
    mixed: 'product.verdictMixed',
    evil: 'product.verdictEvil',
    unknown: 'product.verdictUnknown',
  }[props.analysis.verdict];
  return t(key);
});

const summary = computed(() => t('product.verdictSummary', props.analysis.sins.length));
</script>

<style scoped>
.verdict {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 18px 16px;
  border-radius: 18px;
  background: var(--ec-surface);
  border: 1px solid var(--ec-border);
}

.verdict__mascot {
  width: 72px;
  height: 72px;
  flex: 0 0 auto;
  object-fit: contain;
}

.verdict__text {
  min-width: 0;
  flex: 1;
}

.verdict__label {
  margin: 0;
  font-family: 'RubikGlitch', var(--ion-font-family), sans-serif;
  font-size: 1.6rem;
  line-height: 1.1;
  color: var(--ec-verdict-color);
}

.verdict__summary {
  margin: 4px 0 10px;
  font-size: 0.9rem;
  color: var(--ion-color-medium);
}

.verdict__meter {
  height: 8px;
  border-radius: 999px;
  background: var(--ec-border);
  overflow: hidden;
}

.verdict__meter-fill {
  display: block;
  height: 100%;
  border-radius: 999px;
  background: var(--ec-verdict-color);
  transition: width 0.4s ease;
}

.verdict--angelic {
  --ec-verdict-color: var(--ion-color-success);
}
.verdict--decent {
  --ec-verdict-color: var(--ion-color-success-shade);
}
.verdict--mixed {
  --ec-verdict-color: var(--ion-color-warning-shade);
}
.verdict--evil {
  --ec-verdict-color: var(--ion-color-danger);
}
.verdict--unknown {
  --ec-verdict-color: var(--ion-color-medium);
}
</style>
